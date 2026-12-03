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
