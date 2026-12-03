import { Router } from "express";
import { requireRoles, CURATOR_ROLES } from "../auth.js";
import * as mb from "../services/musicbrainz.js";
import * as qobuz from "../services/qobuz.js";
import { ingestRelease } from "../ingest.js";
import { recordMatch, recordQuality } from "../matching.js";
import { httpError } from "../errors.js";
import { scoreLookup } from "../matchScore.js";
import { KINDS } from "../search.js";

const router = Router();
const collab = requireRoles(...CURATOR_ROLES);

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
      total_tracks: mb.totalTracks(r),
    })));
  } catch (err) { next(err); }
});

// Summary of one release, used when a MusicBrainz URL is pasted.
router.get("/collab/mb/releases/:mbid", collab, async (req, res, next) => {
  try {
    const r = await mb.getReleaseSummary(req.params.mbid);
    res.json({
      id: r.id,
      title: r.title,
      artist: r["artist-credit"]?.[0]?.name ?? null,
      country: r.country ?? null,
      date: r.date ?? null,
      total_tracks: mb.totalTracks(r),
      group_id: r["release-group"]?.id ?? null,
      group_title: r["release-group"]?.title ?? null,
    });
  } catch (err) { next(err); }
});

// One call for the whole add / fix flow: MusicBrainz versions and Qobuz candidates
// are fetched together and scored against each other.
router.get("/collab/lookup", collab, async (req, res, next) => {
  try {
    const title = String(req.query.title ?? "").trim();
    const artist = String(req.query.artist ?? "").trim();
    const group = String(req.query.group ?? "").trim();
    if (!group) throw httpError(400, "group (MusicBrainz release group id) is required");

    const [mbRes, qbRes] = await Promise.allSettled([
      mb.listReleasesForGroup(group),
      qobuz.searchCatalog("album", `${artist} ${title}`.trim(), 10),
    ]);

    const releases = mbRes.status === "fulfilled"
      ? mbRes.value.map((r) => ({
          id: r.id,
          title: r.title,
          country: r.country ?? null,
          date: r.date ?? null,
          total_tracks: mb.totalTracks(r),
        }))
      : [];
    const qobuzCandidates = qbRes.status === "fulfilled" ? qbRes.value : [];

    const scored = scoreLookup({
      groupTitle: title,
      groupArtist: artist,
      releases,
      qobuzCandidates,
    });

    res.json({
      group: { id: group, title, artist },
      ...scored,
      errors: {
        musicbrainz: mbRes.status === "rejected" ? mbRes.reason.message : null,
        qobuz: qbRes.status === "rejected" ? qbRes.reason.message : null,
      },
    });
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
