import { useEffect, useState } from "react";
import { api, formatKhz, mbReleaseUrl } from "../api.js";
import { Card, Cover } from "./Cards.jsx";
import LinkButton from "./LinkButton.jsx";
import Notice from "./Notice.jsx";

const pct = (s) => `${Math.round(s * 100)}%`;
const scoreClass = (s) => (s >= 0.85 ? "score-high" : s >= 0.6 ? "score-mid" : "score-low");
// Green when a track count agrees with the target, orange when it doesn't.
const trackClass = (total, target) =>
  total == null || target == null ? "" : total === target ? " match" : " mismatch";

function ScoreChip({ score }) {
  return <span className={`track-chip score-chip ${scoreClass(score)}`}>{pct(score)} match</span>;
}

// Shared add / fix flow.
//   add: search albums, pick one, compare MusicBrainz versions with Qobuz candidates,
//        pick one of each, then add the pair to the ingest queue.
//   fix: starts from an existing album and saves the chosen Qobuz match straight away.
export default function MatchFlow({ mode = "add", album = null, localTotal = null, onQueue, onSaved }) {
  const isFix = mode === "fix";
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [groups, setGroups] = useState([]);
  const [group, setGroup] = useState(null); // { id, title, artist }
  const [lookup, setLookup] = useState(null); // { musicbrainz, qobuz, pairs, errors }
  const [mbSel, setMbSel] = useState(null);
  const [qbSel, setQbSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const fail = (err) => setMessage({ ok: false, text: err.message });

  async function runLookup(g) {
    setBusy(true);
    setMessage(null);
    setLookup(null);
    setMbSel(null);
    setQbSel(null);
    setGroup(g);
    try {
      setLookup(await api.lookup({ group: g.id, title: g.title, artist: g.artist ?? "" }));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  // Fix mode starts straight away from the album being viewed.
  useEffect(() => {
    if (isFix && album) {
      runLookup({ id: album.mb_release_group_id, title: album.title, artist: album.artist });
    }
    // Runs once per album id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [album?.id]);

  async function searchGroups(e) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    setGroups([]);
    setLookup(null);
    setGroup(null);
    try {
      setGroups(await api.mbReleaseGroups(title, artist));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setGroups([]);
    setGroup(null);
    setLookup(null);
    setMbSel(null);
    setQbSel(null);
    setMessage(null);
  }

  // Fix: best MusicBrainz version for the chosen Qobuz album.
  // Add: the exact pair the user chose.
  const pair = !lookup ? null
    : isFix
      ? (qbSel ? lookup.pairs.find((p) => p.qobuz_id === qbSel.id) : null)
      : (mbSel && qbSel ? lookup.pairs.find((p) => p.mb_id === mbSel.id && p.qobuz_id === qbSel.id) : null);

  // Track counts to compare each column against.
  const mbTarget = isFix ? localTotal : qbSel?.total_tracks;
  const qbTarget = isFix ? localTotal : mbSel?.total_tracks;

  function addToQueue() {
    onQueue({
      key: `${mbSel.id}|${qbSel.id}`,
      group,
      mb: mbSel,
      qb: qbSel,
      score: pair.score,
      match_type: pair.match_type,
    });
    setMbSel(null);
    setQbSel(null);
    setMessage({ ok: true, text: "Added to the ingest queue." });
  }

  async function saveFix() {
    setBusy(true);
    setMessage(null);
    try {
      await api.match({
        entity_type: "album",
        entity_id: album.id,
        service: "qobuz",
        external_id: qbSel.id,
        external_url: qbSel.url,
        match_type: pair.match_type,
        confidence: pair.match_type === "probable" ? pair.score : null,
      });
      if (qbSel.bit_depth || qbSel.sample_rate_hz) {
        await api.quality({
          entity_type: "album",
          entity_id: album.id,
          service: "qobuz",
          bit_depth: qbSel.bit_depth,
          sample_rate_khz: qbSel.sample_rate_hz ? qbSel.sample_rate_hz / 1000 : null,
        });
      }
      onSaved?.({ ok: true, text: `Match fixed: now linked to "${qbSel.name}" on Qobuz.` });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  const mbInteractive = !isFix;

  return (
    <div className="match-flow">
      {!isFix && !group && (
        <>
          <form className="matcher-search-form" onSubmit={searchGroups}>
            <input className="matcher-search-input" placeholder="Album title"
                   value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className="matcher-search-input" placeholder="Artist (optional)"
                   value={artist} onChange={(e) => setArtist(e.target.value)} />
            <button type="submit" className="matcher-btn matcher-btn-primary"
                    disabled={busy || !title.trim()}>
              Search albums
            </button>
          </form>
          {groups.length > 0 && (
            <div className="album-grid">
              {groups.map((g) => (
                <Card key={g.id} rgId={g.id} title={g.title} subtitle={g.artist}
                      onClick={() => runLookup({ id: g.id, title: g.title, artist: g.artist })} />
              ))}
            </div>
          )}
        </>
      )}

      {group && (
        <div className="matcher-header">
          <h3>{isFix ? `Matching: ${group.title}` : `Matching: ${group.title}${group.artist ? ` · ${group.artist}` : ""}`}</h3>
          {!isFix && (
            <button type="button" className="matcher-btn matcher-btn-secondary" onClick={reset}>
              Choose a different album
            </button>
          )}
        </div>
      )}

      {busy && (
        <div className="matcher-loading"><span className="spinner" />Comparing MusicBrainz and Qobuz…</div>
      )}
      <Notice message={message} />

      {lookup && (
        <>
          {(lookup.errors.musicbrainz || lookup.errors.qobuz) && (
            <div className="auth-error">
              {lookup.errors.musicbrainz && <div>MusicBrainz: {lookup.errors.musicbrainz}</div>}
              {lookup.errors.qobuz && <div>Qobuz: {lookup.errors.qobuz}</div>}
            </div>
          )}

          <p className="matcher-subtitle">
            {isFix
              ? "Pick the Qobuz album to link. Sorted by likelihood."
              : "Pick one MusicBrainz version and one Qobuz album. Both lists are sorted by likelihood."}
          </p>

          <div className="pair-grid">
            <div className="pick-col">
              <h3>MusicBrainz versions{isFix ? " (reference)" : ""}</h3>
              {lookup.musicbrainz.length === 0 && <div className="empty-state">No versions found.</div>}
              {lookup.musicbrainz.map((r) => {
                const on = mbSel?.id === r.id;
                return (
                  <div key={r.id} className={`candidate-card${on ? " selected" : ""}`}>
                    <button type="button" className="candidate-main" aria-pressed={on}
                            disabled={!mbInteractive}
                            onClick={mbInteractive ? () => setMbSel(r) : undefined}>
                      <div className="candidate-info">
                        <div className="result-title">{r.title}</div>
                        <div className="result-meta">
                          {[r.country, r.date].filter(Boolean).join(" · ") || "No details"}
                        </div>
                        <div className="chip-row">
                          <span className={`track-chip${trackClass(r.total_tracks, mbTarget)}`}>
                            {r.total_tracks ?? "?"} total tracks
                          </span>
                          <span className="track-chip">{r.edition}</span>
                          <ScoreChip score={r.score} />
                        </div>
                      </div>
                    </button>
                    <div className="candidate-actions">
                      <LinkButton href={mbReleaseUrl(r.id)} variant="secondary">MusicBrainz ↗</LinkButton>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pick-col">
              <h3>Qobuz candidates</h3>
              {lookup.qobuz.length === 0 && <div className="empty-state">No Qobuz albums found.</div>}
              {lookup.qobuz.map((c) => {
                const on = qbSel?.id === c.id;
                return (
                  <div key={c.id} className={`candidate-card${on ? " selected" : ""}`}>
                    <button type="button" className="candidate-main" aria-pressed={on}
                            onClick={() => setQbSel(c)}>
                      {c.image
                        ? <img className="candidate-cover" src={c.image} alt="" loading="lazy" />
                        : <div className="candidate-cover cover-placeholder">♪</div>}
                      <div className="candidate-info">
                        <div className="result-title">{c.name}</div>
                        {c.artist && <div className="result-meta">{c.artist}</div>}
                        <div className="chip-row">
                          <span className={`track-chip${trackClass(c.total_tracks, qbTarget)}`}>
                            {c.total_tracks ?? "?"} total tracks
                          </span>
                          <span className="track-chip">{c.edition}</span>
                          <ScoreChip score={c.score} />
                          <span className="track-chip">
                            {c.bit_depth ? `${c.bit_depth}-bit` : "bit depth ?"} · {formatKhz(c.sample_rate_hz)}
                          </span>
                        </div>
                      </div>
                    </button>
                    {c.url && (
                      <div className="candidate-actions">
                        <LinkButton href={c.url} variant="secondary">Open on Qobuz ↗</LinkButton>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pair-bar">
            {pair ? (
              <>
                <span>
                  Pair score <strong>{pct(pair.score)}</strong> · {pair.match_type === "exact" ? "Exact" : "Probable"}
                </span>
                {isFix ? (
                  <button type="button" className="matcher-btn matcher-btn-primary" disabled={busy} onClick={saveFix}>
                    Save fix
                  </button>
                ) : (
                  <button type="button" className="matcher-btn matcher-btn-primary" disabled={busy} onClick={addToQueue}>
                    Add pair to ingest
                  </button>
                )}
              </>
            ) : (
              <span className="muted">
                {isFix ? "Select a Qobuz album to see its score." : "Select one MusicBrainz version and one Qobuz album."}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
