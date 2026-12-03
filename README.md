# Music Map (web)

React frontend, Express API, SQLite database (better-sqlite3).

```
server/   Express API, SQLite schema, MusicBrainz and Qobuz clients
client/   React app (Vite, react-router)
```

## Configuration (.env)

All settings live in one `.env` file in the project root, next to this README.
The server reads it at startup. The browser never receives these values.

```
cp .env.example .env
```

Then edit `.env`:

| Variable | Purpose |
|---|---|
| `SESSION_SECRET` | Signs session cookies. Use a long random string. |
| `PORT` | API port. Default 3001. |
| `MUSIC_DB` | SQLite file path. Blank means `server/data/music.db`. |
| `MB_USER_AGENT` | MusicBrainz User-Agent with contact details. |
| `QOBUZ_APP_ID` | Qobuz app ID, sent with every Qobuz request. |
| `QOBUZ_USER` | Qobuz account the token belongs to. Checked at startup. |
| `QOBUZ_USER_AUTH_TOKEN` | Qobuz user auth token, sent with every Qobuz request. |

`.env` is listed in `.gitignore`. Commit `.env.example` only.

## Run it

Requires Node 20+. better-sqlite3 compiles a native module on install, so you may need build tools on some systems.

Terminal 1, API:
```
cd server
npm install
npm run create-user -- alice secret collaborator
npm run create-user -- bob secret normal
npm run dev
```

Terminal 2, web app:
```
cd client
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the server on port 3001.

## Production

```
cd client && npm run build
cd ../server && npm start
```
The server serves `client/dist` and the API from one origin on port 3001.

## Workflow

1. A collaborator searches MusicBrainz, picks a release group, and ingests one of its versions. Versions collapse into one album, and tracks are de-duplicated.
2. The collaborator finds the album in the local catalogue, searches Qobuz, picks the candidate, and chooses exact or probable (with confidence). The candidate's bit depth and sample rate are saved as quality.
3. Normal users browse matched albums only. They can filter by bit depth and sample rate, and export matched URLs as CSV for a chosen service.

## Accounts and roles

| Role | How it is created | Can do |
|---|---|---|
| normal | Self-registration on the Login page | Browse, favourite, export |
| collaborator | Admin page (or CLI) | Everything normal users can, plus ingest and match albums and fix matches |
| admin | CLI only: `make create-user USER=name PASS=secret ROLE=admin` | Everything collaborators can, plus create collaborator accounts |

Admins cannot be created from the website. Accounts created on the website must
meet the rules in `server/src/auth.js` (username 3–32 characters, password 8 or more).
The command line is not limited by those rules.

## Requirement map

| Requirement | Where |
|---|---|
| Local SQLite storage | `server/src/schema.sql`, `server/src/db.js` |
| MusicBrainz as main metadata | `server/src/services/musicbrainz.js`, `server/src/ingest.js` |
| Qobuz matching | `server/src/services/qobuz.js`, `client/src/pages/Collaborator.jsx` |
| Collapse MusicBrainz versions | Album keyed by release group; `album_versions`; tracks de-duplicated per album |
| Exact or probable matches, by hand | `service_matches.match_type`, `confidence`; only collaborators write |
| Artist → Album → Track | Tables; `Browse.jsx` and `AlbumDetail.jsx` |
| Login, Normal vs Collaborator | `server/src/auth.js`, `RequireAuth` in `client/src/App.jsx` |
| Normal users see matched albums | `browseMatchedOnly` in `search.js`; checks in `routes/catalog.js` |
| Filter by Artist / Album / Track | Tabs in `Browse.jsx` |
| Filter by bit depth and sample rate | `Browse.jsx` filters → `search.js` quality subqueries |
| CSV export of URLs per service | Export button in `Browse.jsx` → `exporter.js` |

## Assumptions to confirm

1. Quality filters are minimums: "24-bit or higher" and "96 kHz or higher".
2. Normal users see an artist or track only if it belongs to a matched album.
3. Quality is stored per album and per track, per service, as the service reports it.
4. The CSV contains only matched entities, one row each, with the service URL.
5. Cover art is loaded from the Cover Art Archive by MusicBrainz release group. Artist images are the cover of the artist's earliest album, because MusicBrainz has no artist photos.

## Before production

- **Qobuz access.** Qobuz restricts its API. Confirm your app ID and verify the endpoint and fields in `server/src/services/qobuz.js`.
- **MusicBrainz contact.** Set `MB_USER_AGENT` to real contact details.
- **Sessions.** The default session store is in memory and resets on restart. Use a persistent store for production.
- **Secrets.** Set `SESSION_SECRET` in `.env`. The server warns when it is still the placeholder.
- **Orphaned matches.** `service_matches.entity_id` has no foreign key, so deleting an album leaves its match rows. Add cleanup.
- **Tests.** Start with `search()` on a seeded database, and `ingestRelease()` with a saved MusicBrainz JSON fixture.
