// Thin wrapper around the Express API. The session cookie is sent on every call.
async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json() : await res.text();
  if (!res.ok) throw new Error(data?.error || res.statusText);
  return data;
}

const qs = (params) =>
  new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  ).toString();

export const api = {
  me: () => request("/me"),
  login: (username, password) => request("/login", { method: "POST", body: { username, password } }),
  logout: () => request("/logout", { method: "POST" }),
  register: (username, password) => request("/register", { method: "POST", body: { username, password } }),

  adminUsers: () => request("/admin/users"),
  adminCreateCollaborator: (username, password) =>
    request("/admin/users", { method: "POST", body: { username, password } }),

  search: (params) => request(`/search?${qs(params)}`),
  artistAlbums: (id) => request(`/artists/${id}/albums`),
  album: (id) => request(`/albums/${id}`),
  exportUrl: (kind, service) => `/api/export?${qs({ kind, service })}`,

  mbReleaseGroups: (title, artist) => request(`/collab/mb/release-groups?${qs({ title, artist })}`),
  mbReleases: (groupId) => request(`/collab/mb/release-groups/${groupId}/releases`),
  mbRelease: (releaseId) => request(`/collab/mb/releases/${releaseId}`),
  lookup: (params) => request(`/collab/lookup?${qs(params)}`),
  ingest: (releaseMbid) => request("/collab/ingest", { method: "POST", body: { release_mbid: releaseMbid } }),
  qobuzSearch: (kind, q) => request(`/collab/qobuz/search?${qs({ kind, q })}`),
  match: (body) => request("/collab/match", { method: "POST", body }),
  quality: (body) => request("/collab/quality", { method: "POST", body }),

  favorites: () => request("/favorites"),
  addFavorite: (type, id) => request("/favorites", { method: "POST", body: { entity_type: type, entity_id: id } }),
  removeFavorite: (type, id) => request(`/favorites/${type}/${id}`, { method: "DELETE" }),
};

export const formatKhz = (hz) => (hz ? `${+(hz / 1000).toFixed(1)} kHz` : "unknown rate");

// Cover art comes straight from the Cover Art Archive (public, keyed by MusicBrainz release group).
export const coverUrl = (rgId, size = 250) =>
  rgId ? `https://coverartarchive.org/release-group/${rgId}/front-${size}` : null;
export const mbReleaseGroupUrl = (id) => `https://musicbrainz.org/release-group/${id}`;
export const mbReleaseUrl = (id) => `https://musicbrainz.org/release/${id}`;

// Saves a text response as a file. Returns how many URLs it held and how many were skipped.
async function saveTextFile(res, filename) {
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).error || msg; } catch { /* not JSON */ }
    throw new Error(msg);
  }
  const text = await res.text();
  const skipped = Number(res.headers.get("X-Export-Skipped") || 0);
  const count = text ? text.split("\n").filter(Boolean).length : 0;
  if (count) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  return { count, skipped };
}

// items: [{ entity_type, entity_id }]
export async function downloadSelection(items, service) {
  const res = await fetch("/api/export/selection", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items, service }),
  });
  return saveTextFile(res, `music-map-selected-${service}.txt`);
}

export async function downloadFavorites(service) {
  const res = await fetch(`/api/favorites/export?${qs({ service })}`, { credentials: "include" });
  return saveTextFile(res, `music-map-favorites-${service}.txt`);
}

// Notice text after an export.
export function exportSummary(r, label) {
  if (!r.count) return { ok: false, text: `Nothing to export. None of these have a ${label} match yet.` };
  let text = `Exported ${r.count} ${label} URL${r.count === 1 ? "" : "s"}.`;
  if (r.skipped) {
    text += ` ${r.skipped} item${r.skipped === 1 ? " was" : "s were"} skipped because ${r.skipped === 1 ? "it has" : "they have"} no ${label} match.`;
  }
  return { ok: true, text };
}
