// src/utils/storage.js
const STORAGE_KEY = 'musicmap_matches';

export function getMatches() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
        return {};
    }
}

export function saveMatch(musicbrainzId, qobuzId, qobuzName, extra = {}) {
    if (!musicbrainzId || !qobuzId) {
        throw new Error('saveMatch: musicbrainzId and qobuzId are required');
    }
    const matches = getMatches();
    matches[musicbrainzId] = {
        qobuzId,
        qobuzName,
        savedAt: new Date().toISOString(),
        ...extra,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
    return matches[musicbrainzId];
}

export function getMatch(musicbrainzId) {
    return getMatches()[musicbrainzId] || null;
}

export function getQobuzIdForMusicbrainz(musicbrainzId) {
    return getMatch(musicbrainzId)?.qobuzId ?? null;
}

export function removeMatch(musicbrainzId) {
    const matches = getMatches();
    delete matches[musicbrainzId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
}