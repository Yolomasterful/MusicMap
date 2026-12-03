import { Router } from "express";
import { db } from "../db.js";
import { search, KINDS } from "../search.js";
import { httpError } from "../errors.js";
import { serviceUrl } from "../urls.js";
import { isCurator } from "../auth.js";

const router = Router();
const num = (v) => (v === undefined || v === "" ? null : Number(v));

// Collaborators see everything. Anyone else, including anonymous visitors,
// sees only matched content.
const seesAll = (req) => isCurator(req.user);

router.get("/search", (req, res, next) => {
  const kind = req.query.kind;
  if (!KINDS.includes(kind)) return next(httpError(400, `kind must be one of ${KINDS.join(", ")}`));
  const khz = num(req.query.min_sample_rate_khz);
  res.json(search({
    kind,
    q: req.query.q ?? "",
    minBitDepth: num(req.query.min_bit_depth),
    minSampleRateHz: khz ? Math.round(khz * 1000) : null,
    serviceCode: req.query.service || null,
    browseMatchedOnly: !seesAll(req),
  }));
});

router.get("/artists/:id/albums", (req, res) => {
  let sql = "SELECT id, title, release_year, mb_release_group_id FROM albums WHERE artist_id = ?";
  if (!seesAll(req)) {
    sql += " AND EXISTS (SELECT 1 FROM service_matches sm " +
           "WHERE sm.entity_type = 'album' AND sm.entity_id = albums.id)";
  }
  sql += " ORDER BY release_year, title";
  res.json(db.prepare(sql).all(Number(req.params.id)));
});

router.get("/albums/:id", (req, res, next) => {
  const id = Number(req.params.id);
  const album = db.prepare(`
    SELECT al.id, al.title, al.release_year, al.mb_release_group_id, ar.id AS artist_id, ar.name AS artist
      FROM albums al JOIN artists ar ON ar.id = al.artist_id
     WHERE al.id = ?`).get(id);
  if (!album) return next(httpError(404, "album not found"));

  const matches = db.prepare(`
    SELECT s.code AS service, sm.external_id, sm.match_type, sm.confidence
      FROM service_matches sm JOIN services s ON s.id = sm.service_id
     WHERE sm.entity_type = 'album' AND sm.entity_id = ?`).all(id)
    .map((m) => ({ ...m, external_url: serviceUrl(m.service, "album", m.external_id) }));
  if (!seesAll(req) && matches.length === 0) {
    return next(httpError(404, "album not found"));
  }

  res.json({
    album,
    versions: db.prepare(
      "SELECT mb_release_id, title, country, release_date FROM album_versions WHERE album_id = ?"
    ).all(id),
    tracks: db.prepare(`
      SELECT id, title, disc_number, track_number, duration_ms
        FROM tracks WHERE album_id = ? ORDER BY disc_number, track_number`).all(id),
    matches,
    quality: db.prepare(`
      SELECT s.code AS service, aq.bit_depth, aq.sample_rate_hz
        FROM audio_quality aq JOIN services s ON s.id = aq.service_id
       WHERE aq.entity_type = 'album' AND aq.entity_id = ?`).all(id),
  });
});

export default router;
