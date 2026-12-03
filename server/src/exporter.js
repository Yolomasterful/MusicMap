import { db } from "./db.js";
import { KINDS, TABLES } from "./search.js";
import { httpError } from "./errors.js";
import { serviceUrl } from "./urls.js";

const csvCell = (v) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// One CSV row per matched entity on the chosen service: its URL.
export function exportUrlsCsv(kind, serviceCode) {
  if (!KINDS.includes(kind)) throw httpError(400, `kind must be one of ${KINDS.join(", ")}`);
  const [table, col] = TABLES[kind];
  const rows = db.prepare(
    `SELECT e.${col} AS name, sm.external_id, sm.external_url, sm.match_type
       FROM service_matches sm
       JOIN services s ON s.id = sm.service_id
       JOIN ${table} e ON e.id = sm.entity_id
      WHERE sm.entity_type = ? AND s.code = ?
      ORDER BY e.${col}`
  ).all(kind, serviceCode);

  const header = ["entity_type", "name", "service", "external_id", "url", "match_type"];
  const lines = [header, ...rows.map((r) =>
    [kind, r.name, serviceCode, r.external_id, serviceUrl(serviceCode, kind, r.external_id), r.match_type])];
  return lines.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// Plain-text export of chosen items: one URL per line.
// items: [{ entity_type, entity_id }]. Items with no match on the service are skipped.
export function exportSelectionText(items, serviceCode) {
  const seen = new Set();
  const wanted = [];
  for (const it of items) {
    if (!KINDS.includes(it?.entity_type)) throw httpError(400, "entity_type must be artist, album or track");
    const id = Number(it.entity_id);
    if (!Number.isInteger(id)) throw httpError(400, "entity_id must be an integer");
    const key = `${it.entity_type}:${id}`;
    if (!seen.has(key)) { seen.add(key); wanted.push([it.entity_type, id]); }
  }

  const find = db.prepare(
    `SELECT sm.external_id FROM service_matches sm
       JOIN services s ON s.id = sm.service_id
      WHERE sm.entity_type = ? AND sm.entity_id = ? AND s.code = ?`
  );
  const lines = [];
  let skipped = 0;
  for (const [type, id] of wanted) {
    const row = find.get(type, id, serviceCode);
    const url = row ? serviceUrl(serviceCode, type, row.external_id) : null;
    if (url) lines.push(url); else skipped++;
  }
  return { text: lines.length ? lines.join("\n") + "\n" : "", skipped };
}

// Plain-text export of every favourite a user has that is matched on the service.
export function exportFavoritesText(userId, serviceCode) {
  const total = db.prepare("SELECT COUNT(*) AS n FROM favorites WHERE user_id = ?").get(userId).n;
  const rows = db.prepare(
    `SELECT f.entity_type, sm.external_id
       FROM favorites f
       JOIN service_matches sm ON sm.entity_type = f.entity_type AND sm.entity_id = f.entity_id
       JOIN services s ON s.id = sm.service_id AND s.code = ?
      WHERE f.user_id = ?
      ORDER BY f.entity_type, f.created_at`
  ).all(serviceCode, userId);
  const lines = rows
    .map((r) => serviceUrl(serviceCode, r.entity_type, r.external_id))
    .filter(Boolean);
  return {
    text: lines.length ? lines.join("\n") + "\n" : "",
    skipped: total - lines.length,
  };
}
