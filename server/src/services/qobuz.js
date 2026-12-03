// Qobuz catalogue client. Reads its three settings from the root .env:
//   QOBUZ_APP_ID              sent as the X-App-Id header
//   QOBUZ_USER                the Qobuz account name (checked at startup, not sent per request)
//   QOBUZ_USER_AUTH_TOKEN     sent as the X-User-Auth-Token header
// Qobuz restricts API access; verify endpoints against your approved docs.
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

export async function searchCatalog(kind, query, limit = 10) {
  const { appId, token, missing } = qobuzConfig();
  if (missing.length) {
    const err = new Error(`Qobuz not configured: set ${missing.join(", ")} in .env`);
    err.status = 503;
    throw err;
  }

  const url = new URL(`${BASE}/catalog/search`);
  url.searchParams.set("query", query);
  url.searchParams.set("limit", String(limit));
  const res = await fetch(url, {
    headers: { "X-App-Id": appId, "X-User-Auth-Token": token },
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Qobuz ${res.status} for "${query}": ${body.slice(0, 300)}`);
    const err = new Error(`Qobuz responded ${res.status}`);
    err.status = 502;
    throw err;
  }

  const data = await res.json();
  const items = data[BUCKET[kind]]?.items ?? [];
  return items.map((item) => {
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
  });
}
