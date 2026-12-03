import { useEffect, useState } from "react";
import { api } from "../api.js";
import { Card, FavoriteButton } from "../components/Cards.jsx";
import LinkButton from "../components/LinkButton.jsx";
import { useFavorites } from "../favorites.jsx";

export default function Favorites() {
  const { keys } = useFavorites();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  // Reload whenever a favourite is added or removed.
  useEffect(() => {
    api.favorites().then(setData).catch((e) => setError(e.message));
  }, [keys]);

  if (error) return <div className="auth-error">{error}</div>;
  if (!data) return <div className="matcher-loading"><span className="spinner" />Loading…</div>;

  const empty = !data.albums.length && !data.artists.length && !data.tracks.length;

  return (
    <>
      <h1>Favorites</h1>
      <p>Albums, artists, and tracks you have saved.</p>
      {empty && <div className="empty-state">Nothing saved yet. Use ☆ on albums, artists, or tracks.</div>}

      {data.albums.length > 0 && (
        <section className="discography">
          <h2>Albums</h2>
          <div className="album-grid">
            {data.albums.map((a) => (
              <Card key={a.id} rgId={a.rg_id} title={a.title} subtitle={a.artist}
                    to={`/albums/${a.id}`} favorite={{ type: "album", id: a.id }} />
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
