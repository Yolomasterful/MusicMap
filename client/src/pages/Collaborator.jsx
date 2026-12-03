import { useState } from "react";
import { api, formatKhz, mbReleaseGroupUrl, mbReleaseUrl } from "../api.js";
import { Card, Cover } from "../components/Cards.jsx";
import LinkButton from "../components/LinkButton.jsx";

// Success shows the green note, errors the red box.
function Notice({ message }) {
  if (!message) return null;
  return (
    <div className={message.ok ? "previously-matched-note" : "auth-error"}>{message.text}</div>
  );
}

function Spinner({ text }) {
  return <div className="matcher-loading"><span className="spinner" />{text}</div>;
}

function IngestPanel() {
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [groups, setGroups] = useState([]);
  const [picked, setPicked] = useState(null); // { group, releases }
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const fail = (err) => setMessage({ ok: false, text: err.message });

  async function search(e) {
    e.preventDefault();
    setBusy(true); setMessage(null); setPicked(null);
    try { setGroups(await api.mbReleaseGroups(title, artist)); }
    catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  async function openGroup(group) {
    setBusy(true); setMessage(null);
    try { setPicked({ group, releases: await api.mbReleases(group.id) }); }
    catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  async function ingest(release) {
    setBusy(true); setMessage(null);
    try {
      const { album_id } = await api.ingest(release.id);
      setMessage({
        ok: true,
        text: `Ingested "${picked.group.title}" as album #${album_id}. Its versions are collapsed into one album.`,
      });
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  return (
    <section className="matcher-card">
      <h2>1. Ingest from MusicBrainz</h2>
      <p className="matcher-subtitle">Search MusicBrainz, open an album, then ingest one of its versions.</p>

      <form className="matcher-search-form" onSubmit={search}>
        <input className="matcher-search-input" placeholder="Album title"
               value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="matcher-search-input" placeholder="Artist (optional)"
               value={artist} onChange={(e) => setArtist(e.target.value)} />
        <button type="submit" className="matcher-btn matcher-btn-primary" disabled={busy || !title}>
          Search
        </button>
      </form>

      {busy && <Spinner text="Working…" />}

      {groups.length > 0 && !picked && (
        <div className="album-grid">
          {groups.map((g) => (
            <Card key={g.id} rgId={g.id} title={g.title}
                  subtitle={[g.artist, g.first_release_date].filter(Boolean).join(" · ")}
                  onClick={() => openGroup(g)} />
          ))}
        </div>
      )}

      {picked && (
        <>
          <div className="matcher-header">
            <h3>Versions of {picked.group.title}</h3>
            <div className="row-actions">
              <LinkButton href={mbReleaseGroupUrl(picked.group.id)} variant="secondary">
                Confirm on MusicBrainz ↗
              </LinkButton>
              <button type="button" className="matcher-btn matcher-btn-ghost" onClick={() => setPicked(null)}>
                ← Back
              </button>
            </div>
          </div>
          <ul className="result-list">
            {picked.releases.map((r) => (
              <li key={r.id} className="result-row">
                <div className="result-main">
                  <div className="result-title">{r.title}</div>
                  <div className="result-meta">
                    {[r.country, r.date].filter(Boolean).join(" · ") || "No details"}
                  </div>
                </div>
                <div className="row-actions">
                  <LinkButton href={mbReleaseUrl(r.id)} variant="secondary">MusicBrainz ↗</LinkButton>
                  <button type="button" className="matcher-btn matcher-btn-primary"
                          disabled={busy} onClick={() => ingest(r)}>
                    Ingest
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <Notice message={message} />
    </section>
  );
}

function MatchPanel() {
  const [q, setQ] = useState("");
  const [albums, setAlbums] = useState([]);
  const [detail, setDetail] = useState(null); // full response from /albums/:id
  const [qobuzQ, setQobuzQ] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [chosen, setChosen] = useState(null);
  const [matchType, setMatchType] = useState("exact");
  const [confidence, setConfidence] = useState("0.9");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const album = detail?.album;
  const fail = (err) => setMessage({ ok: false, text: err.message });

  async function findAlbums(e) {
    e.preventDefault();
    setMessage(null);
    try { setAlbums(await api.search({ kind: "album", q })); }
    catch (err) { fail(err); }
  }

  async function pickAlbum(a) {
    setMessage(null); setCandidates([]); setChosen(null); setBusy(true);
    try {
      setDetail(await api.album(a.id));
      setQobuzQ(a.name);
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  function changeAlbum() {
    setDetail(null); setCandidates([]); setChosen(null); setMessage(null);
  }

  async function findCandidates(e) {
    e.preventDefault();
    setMessage(null); setChosen(null); setBusy(true);
    try { setCandidates(await api.qobuzSearch("album", qobuzQ)); }
    catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  async function save() {
    setMessage(null); setBusy(true);
    try {
      await api.match({
        entity_type: "album",
        entity_id: album.id,
        service: "qobuz",
        external_id: chosen.id,
        external_url: chosen.url,
        match_type: matchType,
        confidence: matchType === "probable" ? Number(confidence) : null,
      });
      if (chosen.bit_depth || chosen.sample_rate_hz) {
        await api.quality({
          entity_type: "album",
          entity_id: album.id,
          service: "qobuz",
          bit_depth: chosen.bit_depth,
          sample_rate_khz: chosen.sample_rate_hz ? chosen.sample_rate_hz / 1000 : null,
        });
      }
      setMessage({ ok: true, text: `Saved ${matchType} match for "${album.title}" and its quality.` });
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  }

  return (
    <section className="matcher-card">
      <h2>2. Match albums to Qobuz</h2>
      <p className="matcher-subtitle">Confirm the album on MusicBrainz and check the track numbers before saving.</p>

      {!detail && (
        <>
          <form className="matcher-search-form" onSubmit={findAlbums}>
            <input className="matcher-search-input" placeholder="Find a local album"
                   value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="matcher-btn matcher-btn-primary">Find</button>
          </form>
          {albums.length > 0 && (
            <div className="album-grid">
              {albums.map((a) => (
                <Card key={a.id} rgId={a.rg_id} title={a.name} onClick={() => pickAlbum(a)} />
              ))}
            </div>
          )}
        </>
      )}

      {busy && <Spinner text="Working…" />}

      {detail && (
        <>
          <div className="album-header">
            <Cover rgId={album.mb_release_group_id} alt={album.title} size={250} />
            <div>
              <h3>{album.title}</h3>
              <p>{album.artist} · {album.release_year ?? "year unknown"}</p>
              <div className="row-actions">
                <LinkButton href={mbReleaseGroupUrl(album.mb_release_group_id)} variant="secondary">
                  Confirm on MusicBrainz ↗
                </LinkButton>
                <button type="button" className="matcher-btn matcher-btn-secondary" onClick={changeAlbum}>
                  Choose a different album
                </button>
              </div>
            </div>
          </div>

          <h3>Local tracklist</h3>
          <table className="track-table">
            <thead>
              <tr><th>Disc</th><th>Track #</th><th>Title</th></tr>
            </thead>
            <tbody>
              {detail.tracks.map((t) => (
                <tr key={t.id}>
                  <td>{t.disc_number ?? ""}</td>
                  <td>{t.track_number}</td>
                  <td>{t.title}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Qobuz candidates</h3>
          <form className="matcher-search-form" onSubmit={findCandidates}>
            <input className="matcher-search-input" value={qobuzQ}
                   onChange={(e) => setQobuzQ(e.target.value)} />
            <button type="submit" className="matcher-btn matcher-btn-primary">Search Qobuz</button>
          </form>

          {candidates.length > 0 && (
            <ul className="result-list">
              {candidates.map((c) => (
                <li key={c.id} className="result-row">
                  <label className="result-main">
                    <input type="radio" name="candidate" checked={chosen?.id === c.id}
                           onChange={() => setChosen(c)} />{" "}
                    <span className="result-title">{c.name}</span>
                    <div className="result-meta">
                      {c.bit_depth ? `${c.bit_depth}-bit` : "bit depth unknown"} · {formatKhz(c.sample_rate_hz)}
                    </div>
                  </label>
                  {c.url && (
                    <LinkButton href={c.url} variant="secondary">Open on Qobuz ↗</LinkButton>
                  )}
                </li>
              ))}
            </ul>
          )}

          {chosen && (
            <div className="matcher-search-form">
              <label className="filter-field">
                Match type
                <select className="type-filter" value={matchType} onChange={(e) => setMatchType(e.target.value)}>
                  <option value="exact">Exact</option>
                  <option value="probable">Probable</option>
                </select>
              </label>
              {matchType === "probable" && (
                <label className="filter-field">
                  Confidence (0–1)
                  <input className="matcher-search-input" type="number" min="0" max="1" step="0.05"
                         value={confidence} onChange={(e) => setConfidence(e.target.value)} />
                </label>
              )}
              <button type="button" className="matcher-btn matcher-btn-primary" disabled={busy} onClick={save}>
                Save match
              </button>
            </div>
          )}
        </>
      )}
      <Notice message={message} />
    </section>
  );
}

export default function Collaborator() {
  return (
    <>
      <h1>Collaborator tools</h1>
      <IngestPanel />
      <MatchPanel />
    </>
  );
}
