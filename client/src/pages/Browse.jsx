import { useEffect, useState } from "react";
import { api, downloadSelection, exportSummary } from "../api.js";
import { Card, Cover, FavoriteButton, SelectBox } from "../components/Cards.jsx";
import LinkButton from "../components/LinkButton.jsx";
import Notice from "../components/Notice.jsx";
import SelectionBar from "../components/SelectionBar.jsx";
import { useSelection } from "../components/useSelection.js";

const KINDS = [
  { value: "album", label: "Albums" },
  { value: "artist", label: "Artists" },
  { value: "track", label: "Tracks" },
];
const BIT_DEPTHS = [
  { value: "", label: "Any" },
  { value: "16", label: "16-bit or higher" },
  { value: "24", label: "24-bit or higher" },
  { value: "32", label: "32-bit" },
];
const SAMPLE_RATES = [
  { value: "", label: "Any" },
  { value: "44.1", label: "44.1 kHz or higher" },
  { value: "48", label: "48 kHz or higher" },
  { value: "88.2", label: "88.2 kHz or higher" },
  { value: "96", label: "96 kHz or higher" },
  { value: "192", label: "192 kHz or higher" },
];
const SERVICES = [
  { value: "", label: "Any service" },
  { value: "qobuz", label: "Qobuz" },
];
const SERVICE_LABEL = { qobuz: "Qobuz", musicbrainz: "MusicBrainz", "": "Qobuz" };

export default function Browse() {
  const [kind, setKind] = useState("album");
  const [q, setQ] = useState("");
  const [bit, setBit] = useState("");
  const [rate, setRate] = useState("");
  const [service, setService] = useState("");
  const [year, setYear] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [artistAlbums, setArtistAlbums] = useState(null); 
  const [notice, setNotice] = useState(null);
  const [exporting, setExporting] = useState(false);
  const sel = useSelection();

  const qualityApplies = kind !== "artist";

  const exportService = service || "qobuz";

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setSelectedArtist(null);
    setArtistAlbums(null);
    const timer = setTimeout(() => {
      api.search({ kind, q, year, min_bit_depth: bit, min_sample_rate_khz: rate, service })
        .then((rows) => { if (!cancelled) setResults(rows); })
        .catch((e) => { if (!cancelled) setError(e.message); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [kind, q, year, bit, rate, service]);

  function changeKind(next) {
    setKind(next);
    sel.clear();
    setNotice(null);
  }

  async function selectArtist(artist) {
    setSelectedArtist(artist);
    setArtistAlbums(null);
    try {
      setArtistAlbums(await api.artistAlbums(artist.id));
    } catch (e) {
      setError(e.message);
      setArtistAlbums([]);
    }
  }

  async function exportSelected() {
    const items = [...sel.selected].map((id) => ({ entity_type: kind, entity_id: id }));
    setExporting(true);
    setNotice(null);
    try {
      const r = await downloadSelection(items, exportService);
      setNotice(exportSummary(r, SERVICE_LABEL[exportService]));
    } catch (e) {
      setNotice({ ok: false, text: e.message });
    } finally {
      setExporting(false);
    }
  }

  const pick = (id) => ({ checked: sel.has(id), onToggle: () => sel.toggle(id) });

  function renderResults() {
    if (kind === "artist") {
      return (
        <div className="artist-grid">
          {results.map((a) => (
            <Card key={a.id} variant="artist" rgId={a.rg_id} title={a.name}
                  selected={selectedArtist?.id === a.id}
                  onClick={() => selectArtist(a)}
                  select={pick(a.id)}
                  favorite={{ type: "artist", id: a.id }} />
          ))}
        </div>
      );
    }
    if (kind === "album") {
      return (
        <div className="album-grid">
          {results.map((a) => (
            <Card key={a.id} rgId={a.rg_id} title={a.name} to={`/albums/${a.id}`}
                  select={pick(a.id)}
                  favorite={{ type: "album", id: a.id }} />
          ))}
        </div>
      );
    }
    return (
      <ul className="result-list">
        {results.map((t) => (
          <li key={t.id} className="result-row">
            <SelectBox checked={sel.has(t.id)} onToggle={() => sel.toggle(t.id)} inline />
            <div className="result-main">
              <div className="result-title">{t.name}</div>
              <div className="result-meta">{[t.artist, t.album].filter(Boolean).join(" · ")}</div>
            </div>
            <div className="row-actions">
              {t.album_id && (
                <LinkButton to={`/albums/${t.album_id}`} variant="secondary">Open album</LinkButton>
              )}
              <FavoriteButton type="track" id={t.id} pill />
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <section className="hero">
        <h1>Music Map</h1>
        <p>Find an artist, album, or track, then open it on Qobuz or MusicBrainz.</p>
        <input type="search" className="search-input" placeholder="Search…"
               aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </section>

      <div className="tab-row">
        {KINDS.map((k) => (
          <button key={k.value} type="button"
                  className={`tab-btn${kind === k.value ? " active" : ""}`}
                  onClick={() => changeKind(k.value)}>
            {k.label}
          </button>
        ))}
      </div>

      <div className="filter-row">
        <label className="filter-field">
          Year
          <input className="type-filter year-input" inputMode="numeric" maxLength={4}
                 placeholder="Any" value={year}
                 onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} />
        </label>
        <label className="filter-field">
          Bit depth
          <select className="type-filter" value={bit} disabled={!qualityApplies}
                  onChange={(e) => setBit(e.target.value)}>
            {BIT_DEPTHS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="filter-field">
          Sample rate
          <select className="type-filter" value={rate} disabled={!qualityApplies}
                  onChange={(e) => setRate(e.target.value)}>
            {SAMPLE_RATES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="filter-field">
          Service
          <select className="type-filter" value={service} onChange={(e) => setService(e.target.value)}>
            {SERVICES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      </div>
      {!qualityApplies && <p className="muted">Quality filters apply to albums and tracks.</p>}

      <div className="export-row">
        {service ? (
          <button type="button" className="btn btn-secondary"
                  onClick={() => window.location.assign(api.exportUrl(kind, service))}>
            Export all {kind} URLs (CSV)
          </button>
        ) : (
          <span className="muted">Choose a service to export every {kind} as CSV.</span>
        )}
      </div>

      {error && <div className="auth-error">{error}</div>}
      {loading && <div className="matcher-loading"><span className="spinner" />Searching…</div>}
      {!loading && results.length === 0 && <div className="empty-state">No results.</div>}

      {!loading && results.length > 0 && (
        <>
          <SelectionBar
            count={sel.size}
            total={results.length}
            onSelectAll={() => sel.setAll(results.map((r) => r.id))}
            onClear={sel.clear}
            actions={
              <button type="button" className="btn btn-primary"
                      disabled={!sel.size || exporting} onClick={exportSelected}>
                Export selected ({SERVICE_LABEL[exportService]} · TXT)
              </button>
            }
          />
          <Notice message={notice} />
          {renderResults()}
        </>
      )}

      {kind === "artist" && selectedArtist && (
        <section className="discography">
          <div className="artist-hero">
            <Cover rgId={selectedArtist.rg_id} alt={selectedArtist.name} size={500} />
            <div className="artist-hero-info">
              <h2>{selectedArtist.name}</h2>
              <FavoriteButton type="artist" id={selectedArtist.id} pill />
            </div>
          </div>
          <div className="discography-header">
            <h2>Albums</h2>
          </div>
          {artistAlbums === null && (
            <div className="matcher-loading"><span className="spinner" />Loading albums…</div>
          )}
          {artistAlbums?.length === 0 && <div className="empty-state">No albums to show.</div>}
          {artistAlbums?.length > 0 && (
            <div className="album-grid">
              {artistAlbums.map((al) => (
                <Card key={al.id} rgId={al.mb_release_group_id} title={al.title}
                      subtitle={al.release_year ? String(al.release_year) : null}
                      to={`/albums/${al.id}`}
                      favorite={{ type: "album", id: al.id }} />
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
