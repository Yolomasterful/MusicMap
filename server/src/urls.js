

const QOBUZ_SEGMENT = { artist: "artist", album: "album", track: "track" };

export function qobuzUrl(kind, id) {
  return `https://play.qobuz.com/${QOBUZ_SEGMENT[kind]}/${id}`;
}

export function serviceUrl(service, kind, externalId) {
  if (service === "qobuz" && QOBUZ_SEGMENT[kind]) return qobuzUrl(kind, externalId);
  return null;
}

export function parseSourceUrl(input) {
  const text = String(input ?? "").trim();
  if (!text) return null;
  const qobuz = text.match(
    /qobuz\.com\/(?:[^?#\s]*\/)?album\/(?:[^\/?#\s]+\/)?([A-Za-z0-9]+)(?=[\/?#\s]|$)/i
  );
  if (qobuz) return { service: "qobuz", id: qobuz[1] };
  const mb = text.match(/musicbrainz\.org\/(release-group|release)\/([0-9a-f-]{36})/i);
  if (mb) return { service: "musicbrainz", kind: mb[1].toLowerCase(), mbid: mb[2].toLowerCase() };
  return null;
}
