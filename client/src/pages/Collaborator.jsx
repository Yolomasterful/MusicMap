import { useState } from "react";
import { api } from "../api.js";
import LinkButton from "../components/LinkButton.jsx";
import MatchFlow from "../components/MatchFlow.jsx";
import Notice from "../components/Notice.jsx";
import { mbReleaseUrl } from "../api.js";

// Queue of approved pairs. Each item is one MusicBrainz version plus one Qobuz album.
function IngestQueue({ queue, onRemove, onRun, running, message }) {
  if (queue.length === 0 && !message) return null;
  return (
    <section className="matcher-card">
      <div className="matcher-header">
        <h2>Ingest queue ({queue.length})</h2>
        <button type="button" className="matcher-btn matcher-btn-primary"
                disabled={!queue.length || running} onClick={onRun}>
          {running ? "Ingesting…" : `Ingest ${queue.length} pair${queue.length === 1 ? "" : "s"}`}
        </button>
      </div>
      <p className="matcher-subtitle">
        Each pair ingests its MusicBrainz version and saves the Qobuz match.
      </p>
      <ul className="result-list">
        {queue.map((item) => (
          <li key={item.key} className="result-row">
            <div className="result-main">
              <div className="result-title">{item.group.title}</div>
              <div className="result-meta">
                <span>{item.mb.title}{item.mb.country ? ` (${item.mb.country})` : ""}</span>
                <span>↔ {item.qb.name}</span>
              </div>
              {item.error && <div className="auth-error">{item.error}</div>}
            </div>
            <div className="chip-row">
              <span className="track-chip">MB {item.mb.total_tracks ?? "?"}</span>
              <span className="track-chip">Qobuz {item.qb.total_tracks ?? "?"}</span>
              <span className="track-chip">{Math.round(item.score * 100)}% · {item.match_type}</span>
            </div>
            <div className="row-actions">
              <LinkButton href={mbReleaseUrl(item.mb.id)} variant="secondary">MusicBrainz ↗</LinkButton>
              <button type="button" className="matcher-btn matcher-btn-ghost"
                      disabled={running} onClick={() => onRemove(item.key)}>
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Notice message={message} />
    </section>
  );
}

export default function Collaborator() {
  const [queue, setQueue] = useState([]);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState(null);

  function addToQueue(item) {
    setQueue((q) => (q.some((x) => x.key === item.key) ? q : [...q, item]));
  }

  function removeFromQueue(key) {
    setQueue((q) => q.filter((x) => x.key !== key));
  }

  // Ingests each pair in turn. Pairs that fail stay in the queue with the error shown.
  async function runQueue() {
    setRunning(true);
    setMessage(null);
    const remaining = [];
    let done = 0;
    for (const item of queue) {
      try {
        const { album_id } = await api.ingest(item.mb.id);
        await api.match({
          entity_type: "album",
          entity_id: album_id,
          service: "qobuz",
          external_id: item.qb.id,
          external_url: item.qb.url,
          match_type: item.match_type,
          confidence: item.match_type === "probable" ? item.score : null,
        });
        if (item.qb.bit_depth || item.qb.sample_rate_hz) {
          await api.quality({
            entity_type: "album",
            entity_id: album_id,
            service: "qobuz",
            bit_depth: item.qb.bit_depth,
            sample_rate_khz: item.qb.sample_rate_hz ? item.qb.sample_rate_hz / 1000 : null,
          });
        }
        done++;
      } catch (err) {
        remaining.push({ ...item, error: err.message });
      }
    }
    setQueue(remaining);
    setRunning(false);
    setMessage(remaining.length
      ? { ok: false, text: `Ingested ${done}. ${remaining.length} failed and stayed in the queue.` }
      : { ok: true, text: `Ingested ${done} album${done === 1 ? "" : "s"}.` });
  }

  return (
    <>
      <h1>Collaborator tools</h1>

      <section className="matcher-card">
        <h2>Add an album</h2>
        <p className="matcher-subtitle">
          Search for an album. MusicBrainz versions and Qobuz albums are compared
          automatically, so you only pick the pair.
        </p>
        <MatchFlow mode="add" onQueue={addToQueue} />
      </section>

      <IngestQueue queue={queue} onRemove={removeFromQueue} onRun={runQueue}
                   running={running} message={message} />
    </>
  );
}
