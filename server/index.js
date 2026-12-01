// server/index.js
import 'dotenv/config';          // loads .env from project root
import express from 'express';
import fetch from 'node-fetch';  // remove this line if using Node 18+ native fetch

const app = express();
const PORT = process.env.PORT || 3001;

// ---------- In-memory Qobuz auth state ----------
let qobuzUserToken = null;
let qobuzLoginStatus = 'not-attempted';   // 'ok' | 'failed' | 'skipped' | 'not-attempted'

// ---------- Boot-time Qobuz login ----------
async function loginToQobuz() {
    const appId     = process.env.QOBUZ_APP_ID;
    const appSecret = process.env.QOBUZ_APP_SECRET;
    const email     = process.env.QOBUZ_EMAIL;
    const password  = process.env.QOBUZ_PASSWORD;

    if (!appId || !email || !password) {
        qobuzLoginStatus = 'skipped';
        console.log('[Qobuz] login skipped — missing QOBUZ_APP_ID, QOBUZ_EMAIL, or QOBUZ_PASSWORD');
        return;
    }

    const url = 'https://www.qobuz.com/api.json/0.2/user/login?' + new URLSearchParams({
        email,
        password,
        app_id: appId,
        ...(appSecret ? { app_secret: appSecret } : {}),
    }).toString();

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.user_auth_token) {
            qobuzUserToken = data.user_auth_token;
            qobuzLoginStatus = 'ok';
            console.log('[Qobuz] logged in, token acquired');
        } else {
            qobuzLoginStatus = 'failed';
            console.error('[Qobuz] login rejected:', data.message || data);
        }
    } catch (err) {
        qobuzLoginStatus = 'failed';
        console.error('[Qobuz] login threw:', err.message);
    }
}

// ---------- Routes ----------

// Health / status — useful for the demo
app.get('/status', (_req, res) => {
    res.json({
        qobuzLoginStatus,
        hasToken: Boolean(qobuzUserToken),
        demoMode: !qobuzUserToken,
    });
});

// Artist search
app.get('/artist-search', async (req, res) => {
    const { query } = req.query;
    if (!query) return res.status(400).json({ error: 'query is required' });

    // Demo fallback — used when we have no token (login skipped or failed)
    if (!qobuzUserToken) {
        console.log('[Qobuz] no token — serving demo data for:', query);
        return res.json({
            artists: {
                items: [
                    { id: 'demo-1', name: `${query} (demo)`,        albums_count: 12 },
                    { id: 'demo-2', name: `${query} — Tribute`,     albums_count: 3  },
                    { id: 'demo-3', name: `${query} — Live`,        albums_count: 5  },
                ],
            },
            _demo: true,
        });
    }

    // Real Qobuz call with app_id + user_auth_token
    const url = 'https://www.qobuz.com/api.json/0.2/artist/search?' + new URLSearchParams({
        query,
        app_id: process.env.QOBUZ_APP_ID,
        user_auth_token: qobuzUserToken,
    }).toString();

    console.log('[Qobuz] → search:', query);

    try {
        const response = await fetch(url);
        const data = await response.json();
        res.status(response.status).json(data);
    } catch (err) {
        console.error('[Qobuz] fetch failed:', err.message);
        res.status(500).json({ error: 'Qobuz fetch failed' });
    }
});

app.post('/api/artists/save', async (req, res) => {
    const { id, name, country, beginDate, qobuzId, qobuzName } = req.body || {};

    if (!id || !name || !qobuzId) {
        return res.status(400).json({ error: 'id, name, and qobuzId are required' });
    }

    try {
        const raw = await fs.readFile(ARTISTS_FILE, 'utf8');
        const artists = JSON.parse(raw);
        const existingIndex = artists.findIndex((a) => a.id === id);

        const record = {
            id,
            name,
            type: 'Group',
            country: country || null,
            beginDate: beginDate || null,
            imageUrl: null,
            providerIds: {
                musicbrainz: id,
                qobuz: String(qobuzId),
            },
            qobuzName,
            savedAt: new Date().toISOString(),
        };

        if (existingIndex >= 0) {
            artists[existingIndex] = {
                ...artists[existingIndex],
                ...record,
                providerIds: {
                    ...(artists[existingIndex].providerIds || {}),
                    ...record.providerIds,
                },
            };
        } else {
            artists.push(record);
        }

        await fs.writeFile(ARTISTS_FILE, JSON.stringify(artists, null, 2), 'utf8');
        res.json({ ok: true, artist: record, mode: existingIndex >= 0 ? 'merged' : 'appended' });
    } catch (err) {
        console.error('[artists] save failed:', err.message);
        res.status(500).json({ error: 'Could not save to artists.json' });
    }
});

// ---------- Start ----------
app.listen(PORT, async () => {
    console.log(`[server] listening on http://localhost:${PORT}`);
    await loginToQobuz();
});