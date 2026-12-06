# Music Map

Matches a local music catalogue to MusicBrainz and Qobuz. React frontend, Express API, SQLite.

## Setup

Requires Node 20+.

1. `make dev` installs packages, creates `.env` on first run, and starts the API (http://localhost:3001) and the web app (http://localhost:5173).
2. Fill in `.env`: `SESSION_SECRET`, `MB_USER_AGENT`, and the three `QOBUZ_` values.
3. Create the first admin: `make user USER=name PASS=secret ROLE=admin`

## Commands

| Command | Does |
|---|---|
| `make dev` | Install and run the API and web app |
| `make start` | Build the web app and run the API on port 3001 |
| `make user USER=… PASS=… ROLE=…` | Create an account (`normal`, `collaborator`, or `admin`) |
| `make clean` | Remove packages, build output, and the database |

## Accounts

- **Normal:** registers on the site. Browses, favourites, and exports.
- **Collaborator:** created by an admin. Adds and fixes matches.
- **Admin:** created from the command line only. Creates and deletes collaborator and normal accounts.

## Notes

- Qobuz restricts API access, so the `QOBUZ_` values must come from an approved account.
- MusicBrainz requires a real contact address in `MB_USER_AGENT`.
- Sessions are kept in memory and reset when the API restarts.
- The database is `server/data/music.db`.
