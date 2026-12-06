

import { qobuzUrl } from "../urls.js";

const BASE = "https://www.qobuz.com/api.json/0.2";
const BUCKET = { artist: "artists", album: "albums", track: "tracks" };

export function qobuzConfig() {
  const appId = process.env.QOBUZ_APP_ID?.trim();
  const user = process.env.QOBUZ_USER?.trim();
  const token = process.env.QOBUZ_USER_AUTH_TOKEN?.trim();
  const missing = [
    ["QOBUZ_APP_ID", appId],
    ["QOBUZ_USER", user],
    ["QOBUZ_USER_AUTH_TOKEN", token],
  ].filter(([, v]) => !v).map(([k]) => k);
  return { appId, user, token, missing };
}

export function qobuzStatus() {
  const { user, missing } = qobuzConfig();
  return missing.length
    ? `Qobuz disabled: missing ${missing.join(", ")} in .env`
    : `Qobuz configured for user ${user}`;
}

function requireConfig() {
  const cfg = qobuzConfig();
  if (cfg.missing.length) {
    const err = new Error(`Qobuz not configured: set ${cfg.missing.join(", ")} in .env`);
    err.status = 503;
    throw err;
  }
  return cfg;
}

async function getJson(url, cfg) {
  const res = await fetch(url, {
    headers: { "X-App-Id": cfg.appId, "X-User-Auth-Token": cfg.token },
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Qobuz ${res.status} for ${url.pathname}: ${body.slice(0, 300)}`);
    const err = new Error(`Qobuz responded ${res.status}`);
    err.status = 502;
    throw err;
  }
  return res.json();
}

function normalize(kind, item) {
  const khz = item.maximum_sampling_rate;
  return {
    id: String(item.id),
    name: item.title ?? item.name,
    url: qobuzUrl(kind, String(item.id)),
    bit_depth: item.maximum_bit_depth ?? null,
    sample_rate_hz: khz ? Math.round(khz * 1000) : null,
    total_tracks: kind === "album" ? item.tracks_count ?? null : null,
    artist: item.artist?.name ?? null,
    image: item.image?.small ?? item.image?.thumbnail ?? null,
  };
}

export async function searchCatalog(kind, query, limit = 10) {
  const cfg = requireConfig();
  const url = new URL(`${BASE}/catalog/search`);
  url.searchParams.set("query", query);
  url.searchParams.set("limit", String(limit));
  const data = await getJson(url, cfg);
  return (data[BUCKET[kind]]?.items ?? []).map((item) => normalize(kind, item));
}

export async function getAlbum(id) {
  const cfg = requireConfig();
  const url = new URL(`${BASE}/album/get`);
  url.searchParams.set("album_id", String(id));
  const data = await getJson(url, cfg);
  return normalize("album", data);
}
