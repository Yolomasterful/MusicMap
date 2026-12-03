// Canonical public URLs for matched entities, built from IDs. This keeps links
// correct even when a service returns a localized or slug URL.
const QOBUZ_SEGMENT = { artist: "artist", album: "album", track: "track" };

export function qobuzUrl(kind, id) {
  return `https://play.qobuz.com/${QOBUZ_SEGMENT[kind]}/${id}`;
}

export function serviceUrl(service, kind, externalId) {
  if (service === "qobuz" && QOBUZ_SEGMENT[kind]) return qobuzUrl(kind, externalId);
  return null;
}
