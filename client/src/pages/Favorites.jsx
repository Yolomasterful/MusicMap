import { useEffect, useMemo, useState } from "react";
import { api, downloadFavorites, downloadSelection, exportSummary } from "../api.js";
import { Card, FavoriteButton, SelectBox } from "../components/Cards.jsx";
import LinkButton from "../components/LinkButton.jsx";
import Notice from "../components/Notice.jsx";
import SelectionBar from "../components/SelectionBar.jsx";
import { useSelection } from "../components/useSelection.js";
import { useFavorites } from "../favorites.jsx";

const keyOf = (type, id) => `${type}:${id}`;
// "album:12" -> { entity_type: "album", entity_id: 12 }
const toItems = (keys) => [...keys].map((k) => {
  const [entity_type, id] = k.split(":");
  return { entity_type, entity_id: Number(id) };
});

export default function Favorites() {
  const { keys } = useFavorites();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const sel = useSelection();

  // Reload whenever a favourite is added or removed.
  useEffect(() => {
    api.favorites().then(setData).catch((e) => setError(e.message));
  }, [keys]);

  const allKeys = useMemo(() => (data ? [
    ...data.albums.map((a) => keyOf("album", a.id)),
    ...data.artists.map((a) => keyOf("artist", a.id)),
    ...data.tracks.map((t) => keyOf("track", t.id)),
  ] : []), [data]);

  if (error) return <div className="auth-error">{error}</div>;
  if (!data) return <div className="matcher-loading"><span className="spinner" />Loading…</div>;

  const empty = allKeys.length === 0;

  async function run(action) {
    setBusy(true);
    setNotice(null);
    try {
      const r = await action();
      setNotice(exportSummary(r, "Qobuz"));
    } catch (e) {
      setNotice({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  const exportSelected = () => run(() => downloadSelection(toItems(sel.selected), "qobuz"));
  const exportAll = () => run(() => downloadFavorites("qobuz"));
  const pick = (type, id) => {
    const k = keyOf(type, id);
    return { checked: sel.has(k), onToggle: () => sel.toggle(k) };
  };

  return (
    <>
      <h1>Favorites</h1>
      <p>Albums, artists, and tracks you have saved.</p>

      {!empty && (
        <SelectionBar
          count={sel.size}
          total={allKeys.length}
          onSelectAll={() => sel.setAll(allKeys)}
          onClear={sel.clear}
          actions={
            <>
              <button type="button" className="btn btn-primary" disabled={!sel.size || busy}
                      onClick={exportSelected}>
                Export selected (Qobuz · TXT)
              </button>
              <button type="button" className="btn btn-secondary" disabled={busy}
                      onClick={exportAll}>
                Export all favorites (TXT)
              </button>
            </>
          }
        />
      )}
      <Notice message={notice} />

      {empty && <div className="empty-state">Nothing saved yet. Use ☆ on albums, artists, or tracks.</div>}

      {data.albums.length > 0 && (
        <section className="discography">
          <h2>Albums</h2>
          <div className="album-grid">
            {data.albums.map((a) => (
              <Card key={a.id} rgId={a.rg_id} title={a.title} subtitle={a.artist}
                    to={`/albums/${a.id}`}
                    select={pick("album", a.id)}
                    favorite={{ type: "album", id: a.id }} />
            ))}
          </div>
        </section>
      )}

      {data.artists.length > 0 && (
        <section className="discography">
          <h2>Artists</h2>
          <div className="artist-grid">
            {data.artists.map((a) => (
              <Card key={a.id} variant="artist" rgId={a.rg_id} title={a.name}
                    select={pick("artist", a.id)}
                    favorite={{ type: "artist", id: a.id }} />
            ))}
          </div>
        </section>
      )}

      {data.tracks.length > 0 && (
        <section className="discography">
          <h2>Tracks</h2>
          <ul className="result-list">
            {data.tracks.map((t) => (
              <li key={t.id} className="result-row">
                <SelectBox checked={sel.has(keyOf("track", t.id))}
                           onToggle={() => sel.toggle(keyOf("track", t.id))} inline />
                <div className="result-main">
                  <div className="result-title">{t.title}</div>
                  <div className="result-meta">{t.album}</div>
                </div>
                <div className="row-actions">
                  <LinkButton to={`/albums/${t.album_id}`} variant="secondary">Open album</LinkButton>
                  <FavoriteButton type="track" id={t.id} pill />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
