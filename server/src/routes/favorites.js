import { Router } from "express";
import { db } from "../db.js";
import { requireLogin } from "../auth.js";
import { httpError } from "../errors.js";
import { exportFavoritesText } from "../exporter.js";

const router = Router();
const TABLE = { artist: "artists", album: "albums", track: "tracks" };
const validType = (t) => Object.hasOwn(TABLE, t);

router.get("/favorites", requireLogin, (req, res) => {
  const uid = req.user.id;
  const albums = db.prepare(`
    SELECT al.id, al.title, al.mb_release_group_id AS rg_id, ar.name AS artist
      FROM favorites f
      JOIN albums al ON al.id = f.entity_id
      JOIN artists ar ON ar.id = al.artist_id
     WHERE f.user_id = ? AND f.entity_type = 'album'
     ORDER BY al.title`).all(uid);
  const artists = db.prepare(`
    SELECT ar.id, ar.name,
           (SELECT al.mb_release_group_id FROM albums al WHERE al.artist_id = ar.id
             ORDER BY al.release_year, al.title LIMIT 1) AS rg_id
      FROM favorites f
      JOIN artists ar ON ar.id = f.entity_id
     WHERE f.user_id = ? AND f.entity_type = 'artist'
     ORDER BY ar.name`).all(uid);
  const tracks = db.prepare(`
    SELECT t.id, t.title, t.album_id, al.title AS album
      FROM favorites f
      JOIN tracks t ON t.id = f.entity_id
      JOIN albums al ON al.id = t.album_id
     WHERE f.user_id = ? AND f.entity_type = 'track'
     ORDER BY t.title`).all(uid);
  res.json({ albums, artists, tracks });
});

// Every favourite that is matched on the service, as a .txt of URLs.
router.get("/favorites/export", requireLogin, (req, res, next) => {
  const service = req.query.service;
  if (!service) return next(httpError(400, "service is required"));
  const { text, skipped } = exportFavoritesText(req.user.id, service);
  res.set({
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Disposition": `attachment; filename="music-map-favorites-${service}.txt"`,
    "X-Export-Skipped": String(skipped),
  }).send(text);
});

router.post("/favorites", requireLogin, (req, res, next) => {
  const type = req.body?.entity_type;
  const id = Number(req.body?.entity_id);
  if (!validType(type)) return next(httpError(400, "entity_type must be artist, album or track"));
  if (!Number.isInteger(id)) return next(httpError(400, "entity_id must be an integer"));
  if (!db.prepare(`SELECT 1 FROM ${TABLE[type]} WHERE id = ?`).get(id)) {
    return next(httpError(404, `${type} not found`));
  }
  db.prepare("INSERT OR IGNORE INTO favorites (user_id, entity_type, entity_id) VALUES (?, ?, ?)")
    .run(req.user.id, type, id);
  res.status(201).json({ ok: true });
});

router.delete("/favorites/:type/:id", requireLogin, (req, res, next) => {
  const { type } = req.params;
  if (!validType(type)) return next(httpError(400, "entity_type must be artist, album or track"));
  db.prepare("DELETE FROM favorites WHERE user_id = ? AND entity_type = ? AND entity_id = ?")
    .run(req.user.id, type, Number(req.params.id));
  res.json({ ok: true });
});

export default router;
