let lastRequestTime = 0;
const MIN_INTERVAL = 1100; // ← 1.1 seconds, not 1.0

const MB_BASE_URL = 'https://musicbrainz.org/ws/2'

async function rateLimitedFetch(url) {
    const now = Date.now();
    const timeSinceLast = now - lastRequestTime;
    if (timeSinceLast < MIN_INTERVAL) {
        await new Promise(resolve => setTimeout(resolve, MIN_INTERVAL - timeSinceLast));
    }
    lastRequestTime = Date.now();
    return fetch(url);
}

export async function searchArtists(query) {
    const response = await rateLimitedFetch(
        `${MB_BASE_URL}/artist?query=${encodeURIComponent(query)}&fmt=json`
    );
    if (!response.ok) {
        const text = await response.text();
        throw new Error(`MusicBrainz ${response.status}: ${text.slice(0, 200)}`);
    }
    const data = await response.json();
    return data.artists || [];
}