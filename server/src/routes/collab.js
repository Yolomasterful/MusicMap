import { Router } from "express";
import { requireRole } from "../auth.js";
import * as mb from "../services/musicbrainz.js";
import * as qobuz from "../services/qobuz.js";
import { ingestRelease } from "../ingest.js";
import { recordMatch, recordQuality } from "../matching.js";
import { httpError } from "../errors.js";
import { KINDS } from "../search.js";

const router = Router();
const collab = requireRole("collaborator");

router.get("/collab/mb/release-groups", collab, async (req, res, next) => {
  try {
    const groups = await mb.searchReleaseGroups(req.query.title ?? "", req.query.artist);
    res.json(groups.map((g) => ({
      id: g.id,
      title: g.title,
      artist: g["artist-credit"]?.[0]?.name ?? null,
      first_release_date: g["first-release-date"] ?? null,
    })));
  } catch (err) { next(err); }
});

router.get("/collab/mb/release-groups/:mbid/releases", collab, async (req, res, next) => {
  try {
    const releases = await mb.listReleasesForGroup(req.params.mbid);
    res.json(releases.map((r) => ({
      id: r.id, title: r.title, country: r.country ?? null, date: r.date ?? null,
    })));
  } catch (err) { next(err); }
});

router.post("/collab/ingest", collab, async (req, res, next) => {
  try {
    const releaseMbid = req.body?.release_mbid;
    if (!releaseMbid) throw httpError(400, "release_mbid is required");
    const albumId = await ingestRelease(releaseMbid);
    res.json({ album_id: albumId });
  } catch (err) { next(err); }
});

router.get("/collab/qobuz/search", collab, async (req, res, next) => {
  try {
    const kind = req.query.kind;
    if (!KINDS.includes(kind)) throw httpError(400, "kind must be artist, album or track");
    res.json(await qobuz.searchCatalog(kind, req.query.q ?? ""));
  } catch (err) { next(err); }
});

router.post("/collab/match", collab, (req, res, next) => {
  try {
    const d = req.body ?? {};
    recordMatch({
      entityType: d.entity_type,
      entityId: Number(d.entity_id),
      serviceCode: d.service,
      externalId: d.external_id == null ? "" : String(d.external_id),
      externalUrl: d.external_url ?? null,
      matchType: d.match_type,
      userId: req.user.id,
      confidence: d.confidence == null ? null : Number(d.confidence),
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post("/collab/quality", collab, (req, res, next) => {
  try {
    const d = req.body ?? {};
    recordQuality({
      entityType: d.entity_type,
      entityId: Number(d.entity_id),
      serviceCode: d.service,
      bitDepth: d.bit_depth == null ? null : Number(d.bit_depth),
      sampleRateHz: d.sample_rate_khz == null ? null : Math.round(Number(d.sample_rate_khz) * 1000),
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
