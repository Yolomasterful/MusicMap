// MusicBrainz client. Enforces the 1 request/second limit with a queue, and
// retries once after 1 second on server errors (5xx) or network failures.
import { httpError } from "../errors.js";

const BASE = "https://musicbrainz.org/ws/2";
const USER_AGENT = process.env.MB_USER_AGENT || "MusicMatcher/0.1 ( you@example.com )";
const RETRY_DELAY_MS = 1000;
const MAX_ATTEMPTS = 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let chain = Promise.resolve();
function enqueue(fn) {
  const result = chain.then(fn);
  chain = result.catch(() => {}).then(() => sleep(1100));
  return result;
}

// One request. Returns { data } on success, or { error, retry } on failure.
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

export async function searchReleaseGroups(title, artist) {
  let query = `releasegroup:"${lucene(title)}"`;
  if (artist) query += ` AND artist:"${lucene(artist)}"`;
  const data = await get("release-group", { query, limit: 15 });
  return data["release-groups"] ?? [];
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

// Total number of tracks across all discs of a release.
export function totalTracks(release) {
  return (release.media ?? []).reduce((n, m) => n + (m["track-count"] ?? 0), 0);
}

export function getReleaseSummary(releaseId) {
  return get(`release/${releaseId}`, { inc: "media artist-credits release-groups" });
}
