import { db } from "./db.js";
import { httpError } from "./errors.js";
import { serviceUrl } from "./urls.js";

const TABLE_FOR = { artist: "artists", album: "albums", track: "tracks" };

function serviceId(code) {
  const row = db.prepare("SELECT id FROM services WHERE code = ?").get(code);
  if (!row) throw httpError(400, `unknown service ${code}`);
  return row.id;
}

function assertEntityExists(entityType, entityId) {
  const table = TABLE_FOR[entityType];
  if (!table) throw httpError(400, "entity_type must be artist, album or track");
  if (!db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(entityId)) {
    throw httpError(404, `${entityType} ${entityId} not found`);
  }
}

export function recordMatch({
  entityType, entityId, serviceCode, externalId, externalUrl = null,
  matchType, userId, confidence = null,
}) {
  assertEntityExists(entityType, entityId);
  if (!externalId) throw httpError(400, "external_id is required");
  if (!["exact", "probable"].includes(matchType)) {
    throw httpError(400, "match_type must be exact or probable");
  }
  if (matchType === "probable") {
    if (confidence == null) throw httpError(400, "probable matches need a confidence (0-1)");
    if (confidence < 0 || confidence > 1) throw httpError(400, "confidence must be between 0 and 1");
  }
  db.prepare(`
    INSERT INTO service_matches
      (entity_type, entity_id, service_id, external_id, external_url,
       match_type, confidence, matched_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (entity_type, entity_id, service_id) DO UPDATE SET
      external_id  = excluded.external_id,
      external_url = excluded.external_url,
      match_type   = excluded.match_type,
      confidence   = excluded.confidence,
      matched_by   = excluded.matched_by
  `).run(entityType, entityId, serviceId(serviceCode), externalId, serviceUrl(serviceCode, entityType, externalId),
         matchType, matchType === "exact" ? null : confidence, userId);
}

export function recordQuality({ entityType, entityId, serviceCode, bitDepth, sampleRateHz }) {
  if (!["album", "track"].includes(entityType)) {
    throw httpError(400, "quality applies to albums and tracks only");
  }
  assertEntityExists(entityType, entityId);
  db.prepare(`
    INSERT INTO audio_quality (entity_type, entity_id, service_id, bit_depth, sample_rate_hz)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (entity_type, entity_id, service_id) DO UPDATE SET
      bit_depth      = excluded.bit_depth,
      sample_rate_hz = excluded.sample_rate_hz
  `).run(entityType, entityId, serviceId(serviceCode), bitDepth ?? null, sampleRateHz ?? null);
}
