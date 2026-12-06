import { Router } from "express";
import { requireRoles, CURATOR_ROLES } from "../auth.js";
import * as mb from "../services/musicbrainz.js";
import * as qobuz from "../services/qobuz.js";
import { ingestRelease } from "../ingest.js";
import { recordMatch, recordQuality } from "../matching.js";
import { httpError } from "../errors.js";
import { cleanQuery, parseOffset, parseYear } from "../validate.js";
import { collectPages } from "../paging.js";
import { scoreLookup } from "../matchScore.js";
import { parseSourceUrl } from "../urls.js";
import { KINDS } from "../search.js";

const router = Router();
const collab = requireRoles(...CURATOR_ROLES);

router.get("/collab/mb/release-groups", collab, async (req, res, next) => {
  try {
    const title = cleanQuery(req.query.title);
    if (!title) throw httpError(400, "title is required");
    const artist = cleanQuery(req.query.artist);
    const year = parseYear(req.query.year);
    const includeVA = req.query.include_va === "1";
    const includeSingles = req.query.include_singles === "1";
    const offset = parseOffset(req.query.offset);
    res.json(await collectPages({
      offset,
      fetchPage: (start, limit) => mb.searchReleaseGroupsPage({ title, artist, offset: start, limit }),
      toItems: (raw) => mb.releaseGroupItems(raw, { year, includeVA, includeSingles }),
    }));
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

router.get("/collab/lookup", collab, async (req, res, next) => {
  try {
    const title = String(req.query.title ?? "").trim();
    const artist = String(req.query.artist ?? "").trim();
    const group = String(req.query.group ?? "").trim();
    const seedId = String(req.query.qobuz_id ?? "").trim();
    if (!group) throw httpError(400, "group (MusicBrainz release group id) is required");

    const [mbRes, qbRes, seedRes] = await Promise.allSettled([
      mb.listReleasesForGroup(group),
      qobuz.searchCatalog("album", `${artist} ${title}`.trim(), 10),
      seedId ? qobuz.getAlbum(seedId) : Promise.resolve(null),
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

    let qobuzCandidates = qbRes.status === "fulfilled" ? qbRes.value : [];
    if (seedRes.status === "fulfilled" && seedRes.value
        && !qobuzCandidates.some((c) => c.id === seedRes.value.id)) {
      qobuzCandidates = [seedRes.value, ...qobuzCandidates];
    }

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
        qobuz: qbRes.status === "rejected"
          ? qbRes.reason.message
          : seedRes.status === "rejected" ? seedRes.reason.message : null,
      },
    });
  } catch (err) { next(err); }
});

router.get("/collab/resolve", collab, async (req, res, next) => {
  try {
    const src = parseSourceUrl(req.query.url);
    if (!src) {
      throw httpError(400, "Paste a Qobuz album URL, or a MusicBrainz release or release-group URL");
    }
    if (src.service === "qobuz") {
      return res.json({ source: "qobuz", qobuz: await qobuz.getAlbum(src.id) });
    }
    if (src.kind === "release-group") {
      return res.json({ source: "musicbrainz-group", group: await mb.getReleaseGroupInfo(src.mbid) });
    }
    const r = await mb.getReleaseSummary(src.mbid);
    res.json({
      source: "musicbrainz-release",
      release_id: r.id,
      group: {
        id: r["release-group"]?.id,
        title: r["release-group"]?.title,
        artist: r["artist-credit"]?.[0]?.name ?? "",
      },
    });
  } catch (err) { next(err); }
});

router.get("/collab/mb/recordings", collab, async (req, res, next) => {
  try {
    const title = cleanQuery(req.query.title);
    if (!title) throw httpError(400, "title is required");
    const artist = cleanQuery(req.query.artist);
    const year = parseYear(req.query.year);
    const includeVA = req.query.include_va === "1";
    const includeSingles = req.query.include_singles === "1";
    const offset = parseOffset(req.query.offset);
    const seen = new Set();
    res.json(await collectPages({
      offset,
      fetchPage: (start, limit) => mb.searchRecordingsPage({ title, artist, offset: start, limit }),
      toItems: (raw) => mb.albumsFromRecordings(raw, { year, includeVA, includeSingles, seen }),
    }));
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
