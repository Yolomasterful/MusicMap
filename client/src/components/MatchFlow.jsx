import { useEffect, useState } from "react";
import { api, formatKhz, mbReleaseUrl } from "../api.js";
import { Card } from "./Cards.jsx";
import LinkButton from "./LinkButton.jsx";
import Notice from "./Notice.jsx";

const pct = (s) => `${Math.round(s * 100)}%`;
const scoreClass = (s) => (s >= 0.85 ? "score-high" : s >= 0.6 ? "score-mid" : "score-low");
const trackClass = (total, target) =>
  total == null || target == null ? "" : total === target ? " match" : " mismatch";

function ScoreChip({ score }) {
  return <span className={`track-chip score-chip ${scoreClass(score)}`}>{pct(score)} match</span>;
}

function Spinner({ text }) {
  return <div className="matcher-loading"><span className="spinner" />{text}</div>;
}

const albumCard = (g) => ({
  id: g.id,
  title: g.title,
  artist: g.artist,
  subtitle: [g.type && g.type !== "Album" ? g.type : null, g.artist, g.first_release_date?.slice(0, 4)]
    .filter(Boolean).join(" · "),
});
const trackCard = (a) => ({
  id: a.id,
  title: a.title,
  artist: a.artist,
  subtitle: [a.type && a.type !== "Album" ? a.type : null, a.artist, `Track: ${a.track}`, a.year]
    .filter(Boolean).join(" · "),
});

export default function MatchFlow({ mode = "add", album = null, localTotal = null, onQueue, onSaved }) {
  const isFix = mode === "fix";
  const [searchMode, setSearchMode] = useState("album");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [year, setYear] = useState("");
  const [includeVA, setIncludeVA] = useState(false);
  const [includeSingles, setIncludeSingles] = useState(false);
  const [url, setUrl] = useState("");

  const [search, setSearch] = useState(null);
  const [groups, setGroups] = useState([]);
  const [seed, setSeed] = useState(null);
  const [group, setGroup] = useState(null);
  const [lookup, setLookup] = useState(null);
  const [mbSel, setMbSel] = useState(null);
  const [qbSel, setQbSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [message, setMessage] = useState(null);

  const fail = (err) => setMessage({ ok: false, text: err.message });

  function fetchPage(s, offset) {
    const params = {
      title: s.title,
      artist: s.artist,
      year: s.year,
      include_va: s.includeVA ? 1 : undefined,
      include_singles: s.includeSingles ? 1 : undefined,
      offset,
    };
    return s.kind === "track" ? api.mbRecordings(params) : api.mbReleaseGroups(params);
  }

  const cardFor = (s) => (s.kind === "track" ? trackCard : albumCard);

  async function runSearch(s) {
    setBusy(true);
    setBusyText("Searching…");
    setMessage(null);
    setGroups([]);
    setLookup(null);
    setGroup(null);
    try {
      const page = await fetchPage(s, 0);
      setGroups(page.items.map(cardFor(s)));
      setSearch({ ...s, nextOffset: page.next_offset, hasMore: page.has_more });
    } catch (err) {
      fail(err);
      setSearch(null);
    } finally {
      setBusy(false);
    }
  }

  async function loadMore() {
    if (!search?.hasMore) return;
    setLoadingMore(true);
    setMessage(null);
    try {
      const page = await fetchPage(search, search.nextOffset);
      const more = page.items.map(cardFor(search));
      setGroups((prev) => {
        const ids = new Set(prev.map((g) => g.id));
        return [...prev, ...more.filter((g) => !ids.has(g.id))];
      });
      setSearch({ ...search, nextOffset: page.next_offset, hasMore: page.has_more });
    } catch (err) {
      fail(err);
    } finally {
      setLoadingMore(false);
    }
  }

  function searchGroups(e) {
    e.preventDefault();
    runSearch({ kind: searchMode, title: title.trim(), artist: artist.trim(), year, includeVA, includeSingles });
  }

  function toggleVA(value) {
    setIncludeVA(value);
    if (search) runSearch({ ...search, includeVA: value });
  }

  function toggleSingles(value) {
    setIncludeSingles(value);
    if (search) runSearch({ ...search, includeSingles: value });
  }

  function switchSearchMode(next) {
    setSearchMode(next);
    setSearch(null);
    setGroups([]);
    setMessage(null);
  }

  async function runLookup(g, pre = {}) {
    setBusy(true);
    setBusyText("Comparing MusicBrainz and Qobuz…");
    setMessage(null);
    setLookup(null);
    setMbSel(null);
    setQbSel(null);
    setGroup(g);
    try {
      const res = await api.lookup({
        group: g.id,
        title: g.title,
        artist: g.artist ?? "",
        qobuz_id: pre.qb,
      });
      setLookup(res);
      if (pre.mb) setMbSel(res.musicbrainz.find((r) => r.id === pre.mb) ?? null);
      if (pre.qb) setQbSel(res.qobuz.find((c) => c.id === pre.qb) ?? null);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (isFix && album) {
      runLookup({ id: album.mb_release_group_id, title: album.title, artist: album.artist });
    }

  }, [album?.id]);

  function reset() {
    setSearch(null);
    setGroups([]);
    setSeed(null);
    setGroup(null);
    setLookup(null);
    setMbSel(null);
    setQbSel(null);
    setMessage(null);
    setUrl("");
  }

  async function addFromUrl(e) {
    e.preventDefault();
    setGroups([]);
    setLookup(null);
    setGroup(null);
    setSearch(null);
    setSeed(null);
    setMessage(null);
    setBusy(true);
    setBusyText("Looking up the link…");
    try {
      const src = await api.resolve(url.trim());
      if (src.source === "qobuz") {
        setSeed(src.qobuz);
        setBusy(false);
        await runSearch({
          kind: "album",
          title: src.qobuz.name,
          artist: src.qobuz.artist ?? "",
          year: "",
          includeVA: false,
          includeSingles: false,
        });
        return;
      }
      if (src.source === "musicbrainz-group") {
        await runLookup(src.group);
      } else {
        await runLookup(src.group, { mb: src.release_id });
      }
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  const pair = !lookup ? null
    : isFix
      ? (qbSel ? lookup.pairs.find((p) => p.qobuz_id === qbSel.id) : null)
      : (mbSel && qbSel ? lookup.pairs.find((p) => p.mb_id === mbSel.id && p.qobuz_id === qbSel.id) : null);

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
    setBusyText("Saving…");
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
          <div className="tab-row">
            <button type="button" className={`tab-btn${searchMode === "album" ? " active" : ""}`}
                    onClick={() => switchSearchMode("album")}>By album</button>
            <button type="button" className={`tab-btn${searchMode === "track" ? " active" : ""}`}
                    onClick={() => switchSearchMode("track")}>By track</button>
          </div>

          <form className="matcher-search-form" onSubmit={searchGroups}>
            <input className="matcher-search-input"
                   placeholder={searchMode === "track" ? "Track title" : "Album title"}
                   value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className="matcher-search-input" placeholder="Artist (optional)"
                   value={artist} onChange={(e) => setArtist(e.target.value)} />
            <input className="matcher-search-input year-input" inputMode="numeric" maxLength={4}
                   placeholder="Year (optional)" value={year}
                   onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} />
            <button type="submit" className="matcher-btn matcher-btn-primary"
                    disabled={busy || !title.trim()}>
              {searchMode === "track" ? "Search tracks" : "Search albums"}
            </button>
          </form>

          <label className="inline-check">
            <input type="checkbox" checked={includeVA} onChange={(e) => toggleVA(e.target.checked)} />
            Include Various Artists compilations
          </label>

          <label className="inline-check">
            <input type="checkbox" checked={includeSingles} onChange={(e) => toggleSingles(e.target.checked)} />
            Include singles &amp; EPs
          </label>

          <form className="matcher-search-form" onSubmit={addFromUrl}>
            <input className="matcher-search-input"
                   placeholder="Or paste a Qobuz album, MusicBrainz release, or release-group URL"
                   value={url} onChange={(e) => setUrl(e.target.value)} />
            <button type="submit" className="matcher-btn matcher-btn-secondary"
                    disabled={busy || !url.trim()}>
              Add from URL
            </button>
          </form>

          {seed && (
            <div className="previously-matched-note">
              From Qobuz: <strong>{seed.name}</strong>
              {seed.artist ? ` · ${seed.artist}` : ""} · {seed.total_tracks ?? "?"} tracks.
              Pick the matching album below.
            </div>
          )}

          {groups.length > 0 && (
            <>
              <div className="album-grid">
                {groups.map((g) => (
                  <Card key={g.id} rgId={g.id} title={g.title} subtitle={g.subtitle}
                        onClick={() => runLookup({ id: g.id, title: g.title, artist: g.artist }, { qb: seed?.id })} />
                ))}
              </div>
              <div className="load-more-row">
                <span className="muted">Showing {groups.length}</span>
                {search?.hasMore && (
                  <button type="button" className="matcher-btn matcher-btn-secondary"
                          disabled={loadingMore || busy} onClick={loadMore}>
                    {loadingMore ? "Loading…" : "Load more"}
                  </button>
                )}
              </div>
            </>
          )}

          {search && !busy && groups.length === 0 && (
            <div className="empty-state">
              No {search.kind === "track" ? "tracks" : "albums"} found.
              {" Try including singles & EPs or Various Artists compilations, or change the year."}
            </div>
          )}
        </>
      )}

      {group && (
        <div className="matcher-header">
          <h3>{`Matching: ${group.title}${group.artist ? ` · ${group.artist}` : ""}`}</h3>
          {!isFix && (
            <button type="button" className="matcher-btn matcher-btn-secondary" onClick={reset}>
              Choose a different album
            </button>
          )}
        </div>
      )}

      {busy && <Spinner text={busyText} />}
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
