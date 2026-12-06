

import { httpError } from "../errors.js";

const BASE = "https://musicbrainz.org/ws/2";
const USER_AGENT = process.env.MB_USER_AGENT || "MusicMatcher/0.1 ( you@example.com )";
const RETRY_DELAY_MS = 1000;
const MAX_ATTEMPTS = 2;
const VARIOUS_ARTISTS_ID = "89ad4ac3-39f7-470e-963a-56509c546377";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let chain = Promise.resolve();
function enqueue(fn) {
  const result = chain.then(fn);
  chain = result.catch(() => {}).then(() => sleep(1100));
  return result;
}

async function fetchJson(url) {
  let res;
  try {
    res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
  } catch (cause) {
    return { retry: true, error: httpError(502, `MusicBrainz unreachable: ${cause.message}`) };
  }
  if (res.ok) return { data: await res.json() };
  return {
    retry: res.status >= 500,
    error: httpError(res.status === 404 ? 404 : 502, `MusicBrainz responded ${res.status}`),
  };
}

function get(path, params = {}) {
  return enqueue(async () => {
    const url = new URL(`${BASE}/${path}`);
    for (const [k, v] of Object.entries({ ...params, fmt: "json" })) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    }
    let result;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      result = await fetchJson(url);
      if (result.data) return result.data;
      if (!result.retry) break;
      if (attempt < MAX_ATTEMPTS) {
        console.warn(`MusicBrainz server error on attempt ${attempt}, retrying in 1s`);
        await sleep(RETRY_DELAY_MS);
      }
    }
    throw result.error;
  });
}

const lucene = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
const yearOf = (date) => (date ?? "").slice(0, 4);

const isAlbumType = (t) => !t || t === "Album";

export function joinCredit(credit) {
  return (credit ?? [])
    .map((c) => (c.name ?? c.artist?.name ?? "") + (c.joinphrase ?? ""))
    .join("")
    .trim();
}

export function isVariousArtists(credit) {
  return (credit ?? []).some(
    (c) => c.artist?.id === VARIOUS_ARTISTS_ID
      || /^various artists$/i.test((c.name ?? c.artist?.name ?? "").trim())
  );
}

export async function searchReleaseGroupsPage({ title, artist, offset = 0, limit = 25 }) {
  let query = `releasegroup:"${lucene(title)}"`;
  if (artist) query += ` AND artist:"${lucene(artist)}"`;
  const data = await get("release-group", { query, limit, offset });
  return { raw: data["release-groups"] ?? [], count: data.count ?? 0 };
}

export function releaseGroupItems(raw, { year = null, includeVA = false, includeSingles = false } = {}) {
  return raw
    .filter((g) => !year || yearOf(g["first-release-date"]) === String(year))
    .filter((g) => includeVA || !isVariousArtists(g["artist-credit"]))
    .filter((g) => includeSingles || isAlbumType(g["primary-type"]))
    .map((g) => ({
      id: g.id,
      title: g.title,
      artist: joinCredit(g["artist-credit"]),
      first_release_date: g["first-release-date"] ?? null,
      type: g["primary-type"] ?? null,
    }));
}

export async function listReleasesForGroup(releaseGroupId) {
  const data = await get("release", {
    "release-group": releaseGroupId, inc: "media", limit: 100,
  });
  return data.releases ?? [];
}

export function getReleaseWithTracks(releaseId) {
  return get(`release/${releaseId}`, {
    inc: "recordings artist-credits media release-groups",
  });
}

export function totalTracks(release) {
  return (release.media ?? []).reduce((n, m) => n + (m["track-count"] ?? 0), 0);
}

export function getReleaseSummary(releaseId) {
  return get(`release/${releaseId}`, { inc: "media artist-credits release-groups" });
}

export function getReleaseGroupInfo(releaseGroupId) {
  return get(`release-group/${releaseGroupId}`, { inc: "artists" }).then((rg) => ({
    id: rg.id,
    title: rg.title,
    artist: joinCredit(rg["artist-credit"]),
  }));
}

export async function searchRecordingsPage({ title, artist, offset = 0, limit = 25 }) {
  let query = `recording:"${lucene(title)}"`;
  if (artist) query += ` AND artist:"${lucene(artist)}"`;
  const data = await get("recording", { query, limit, offset });
  return { raw: data.recordings ?? [], count: data.count ?? 0 };
}

export function albumsFromRecordings(recordings, { year = null, includeVA = false, includeSingles = false, seen = new Set() } = {}) {
  const out = [];
  for (const rec of recordings) {
    const trackArtist = joinCredit(rec["artist-credit"]);
    for (const rel of rec.releases ?? []) {
      const rg = rel["release-group"];
      if (!rg) continue;
      if (!includeSingles && !isAlbumType(rg["primary-type"])) continue;
      if (seen.has(rg.id)) continue;
      const date = rel.date ?? rg["first-release-date"] ?? "";
      if (year && yearOf(date) !== String(year)) continue;
      if (!includeVA && isVariousArtists(rel["artist-credit"])) continue;
      seen.add(rg.id);
      out.push({
        id: rg.id,
        title: rg.title,
        artist: joinCredit(rel["artist-credit"]) || trackArtist,
        track: rec.title,
        type: rg["primary-type"] ?? null,
        year: yearOf(date) || null,
      });
    }
  }
  return out;
}
