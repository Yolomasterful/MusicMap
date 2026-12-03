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

  search: (params) => request(`/search?${qs(params)}`),
  artistAlbums: (id) => request(`/artists/${id}/albums`),
  album: (id) => request(`/albums/${id}`),
  exportUrl: (kind, service) => `/api/export?${qs({ kind, service })}`,

  mbReleaseGroups: (title, artist) => request(`/collab/mb/release-groups?${qs({ title, artist })}`),
  mbReleases: (groupId) => request(`/collab/mb/release-groups/${groupId}/releases`),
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
