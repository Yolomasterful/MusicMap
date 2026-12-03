import { db } from "./db.js";

export const KINDS = ["artist", "album", "track"];
export const TABLES = {
  artist: ["artists", "name"],
  album: ["albums", "title"],
  track: ["tracks", "title"],
};
const QUALITY_KINDS = ["album", "track"];

// EXISTS-fragment: a service match for `entity` at SQL reference `ref`.
// Pushes its parameters onto `params` in the order they appear.
function matched(entity, ref, serviceCode, params) {
  let sql =
    "SELECT 1 FROM service_matches sm JOIN services s ON s.id = sm.service_id " +
    `WHERE sm.entity_type = ? AND sm.entity_id = ${ref}`;
  params.push(entity);
  if (serviceCode) {
    sql += " AND s.code = ?";
    params.push(serviceCode);
  }
  return `EXISTS (${sql})`;
}

/**
 * kind:               artist | album | track
 * minBitDepth:        e.g. 24  (minimum)
 * minSampleRateHz:    e.g. 96000 (minimum)
 * serviceCode:        restrict match and quality filters to one service
 * browseMatchedOnly:  normal users: only matched content (tracks/artists via their albums)
 */
export function search({
  kind, q = "", minBitDepth = null, minSampleRateHz = null,
  serviceCode = null, browseMatchedOnly = false, limit = 100,
}) {
  if (!KINDS.includes(kind)) throw new Error(`unknown kind ${kind}`);
  const [table, col] = TABLES[kind];
  const conds = [];
  const params = [];

  if (q) {
    conds.push(`e.${col} LIKE ?`);
    params.push(`%${q}%`);
  }

  if (serviceCode) {
    conds.push(matched(kind, "e.id", serviceCode, params));
  }

  if (browseMatchedOnly) {
    if (kind === "album") {
      conds.push(matched("album", "e.id", null, params));
    } else if (kind === "track") {
      conds.push(matched("album", "e.album_id", null, params));
    } else {
      const inner = matched("album", "al.id", null, params);
      conds.push(`EXISTS (SELECT 1 FROM albums al WHERE al.artist_id = e.id AND ${inner})`);
    }
  }

  if (QUALITY_KINDS.includes(kind) && (minBitDepth || minSampleRateHz)) {
    let sub =
      "SELECT 1 FROM audio_quality aq JOIN services s ON s.id = aq.service_id " +
      "WHERE aq.entity_type = ? AND aq.entity_id = e.id";
    params.push(kind);
    if (serviceCode) { sub += " AND s.code = ?"; params.push(serviceCode); }
    if (minBitDepth) { sub += " AND aq.bit_depth >= ?"; params.push(minBitDepth); }
    if (minSampleRateHz) { sub += " AND aq.sample_rate_hz >= ?"; params.push(minSampleRateHz); }
    conds.push(`EXISTS (${sub})`);
  }

  const where = conds.length ? conds.join(" AND ") : "1 = 1";
  // Extra columns per kind. rg_id is the MusicBrainz release group used for cover art.
  const extras = {
    track: ", e.album_id AS album_id",
    album: ", e.mb_release_group_id AS rg_id",
    artist: ", (SELECT al.mb_release_group_id FROM albums al WHERE al.artist_id = e.id " +
            "ORDER BY al.release_year, al.title LIMIT 1) AS rg_id",
  };
  const extra = extras[kind] ?? "";
  const sql =
    `SELECT e.id, e.${col} AS name${extra} FROM ${table} e ` +
    `WHERE ${where} ORDER BY e.${col} LIMIT ?`;
  params.push(limit);
  return db.prepare(sql).all(...params);
}
