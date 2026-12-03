import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, formatKhz, mbReleaseGroupUrl, mbReleaseUrl } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Cover, FavoriteButton } from "../components/Cards.jsx";
import LinkButton from "../components/LinkButton.jsx";

const fmtDuration = (ms) => {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const SERVICE_NAMES = { qobuz: "Qobuz", musicbrainz: "MusicBrainz" };

export default function AlbumDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setData(null);
    setError("");
    api.album(id).then(setData).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="auth-error">{error}</div>;
  if (!data) return <div className="matcher-loading"><span className="spinner" />Loading…</div>;

  const { album, versions, tracks, matches, quality } = data;

  return (
    <>
      <LinkButton to="/" variant="back">← Back to browse</LinkButton>

      <div className="album-layout">
        <section>
          <div className="album-header">
            <Cover rgId={album.mb_release_group_id} alt={album.title} size={500} />
            <div>
              <h1>{album.title}</h1>
              <p>{album.artist} · {album.release_year ?? "year unknown"}</p>
              <div className="row-actions">
                <FavoriteButton type="album" id={album.id} pill />
              </div>
            </div>
          </div>

          <h2>Tracks</h2>
          <table className="track-table">
            <thead>
              <tr><th>Disc</th><th>#</th><th>Title</th><th>Length</th><th></th></tr>
            </thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.id}>
                  <td>{t.disc_number ?? ""}</td>
                  <td>{t.track_number}</td>
                  <td>{t.title}</td>
                  <td>{fmtDuration(t.duration_ms)}</td>
                  <td><FavoriteButton type="track" id={t.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>Versions collapsed into this album</h2>
          <ul className="result-list">
            {versions.map((v) => (
              <li key={v.mb_release_id} className="result-row">
                <div className="result-main">
                  <div className="result-title">{v.title}</div>
                  <div className="result-meta">
                    {[v.country, v.release_date].filter(Boolean).join(" · ") || "No details"}
                  </div>
                </div>
                <LinkButton href={mbReleaseUrl(v.mb_release_id)} variant="secondary">
                  MusicBrainz ↗
                </LinkButton>
              </li>
            ))}
          </ul>
        </section>

        <aside className="album-aside">
          <h3>Available on</h3>
          <ul className="service-list">
            <li>
              <LinkButton href={mbReleaseGroupUrl(album.mb_release_group_id)} variant="service"
                          className="service-musicbrainz">
                MusicBrainz ↗
              </LinkButton>
            </li>
            {matches.map((m) => (
              <li key={m.service}>
                <LinkButton href={m.external_url} variant="service" className={`service-${m.service}`}>
                  {SERVICE_NAMES[m.service] ?? m.service} ↗
                </LinkButton>
                <span className="result-meta">
                  {m.match_type}
                  {m.confidence != null && ` · ${Math.round(m.confidence * 100)}%`}
                </span>
              </li>
            ))}
            {matches.length === 0 && <li className="missing">Not matched to a streaming service yet</li>}
          </ul>

          <h3>Audio quality</h3>
          {quality.length === 0 ? (
            <p>No quality data recorded.</p>
          ) : (
            <div className="quality-tags">
              {quality.map((q) => (
                <span key={q.service} className="quality-tag">
                  {SERVICE_NAMES[q.service] ?? q.service}: {q.bit_depth ?? "?"}-bit / {formatKhz(q.sample_rate_hz)}
                </span>
              ))}
            </div>
          )}

          {user?.role === "collaborator" && (
            <div className="aside-actions">
              <LinkButton to="/collab" variant="secondary">Open Collaborator tools →</LinkButton>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
