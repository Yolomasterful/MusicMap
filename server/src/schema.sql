-- Hierarchy: artist -> album -> track.
-- An album is keyed by its MusicBrainz release group, so versions/editions
-- of the same album collapse into one row (album_versions holds the editions).

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('normal', 'collaborator', 'admin')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS services (
  id   INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);
INSERT OR IGNORE INTO services (code, name) VALUES
  ('musicbrainz', 'MusicBrainz'),
  ('qobuz', 'Qobuz');

CREATE TABLE IF NOT EXISTS artists (
  id           INTEGER PRIMARY KEY,
  mb_artist_id TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  sort_name    TEXT
);

CREATE TABLE IF NOT EXISTS albums (
  id                  INTEGER PRIMARY KEY,
  artist_id           INTEGER NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  mb_release_group_id TEXT NOT NULL UNIQUE,
  title               TEXT NOT NULL,
  release_year        INTEGER
);

CREATE TABLE IF NOT EXISTS album_versions (
  id            INTEGER PRIMARY KEY,
  album_id      INTEGER NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  mb_release_id TEXT NOT NULL UNIQUE,
  title         TEXT,
  country       TEXT,
  release_date  TEXT
);

CREATE TABLE IF NOT EXISTS tracks (
  id              INTEGER PRIMARY KEY,
  album_id        INTEGER NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  mb_recording_id TEXT NOT NULL,
  title           TEXT NOT NULL,
  disc_number     INTEGER,
  track_number    INTEGER,
  duration_ms     INTEGER,
  UNIQUE (album_id, mb_recording_id)
);

-- Collaborator-made matches. One row per entity per service.
-- entity_id is polymorphic (artist/album/track), so it has no FK.
CREATE TABLE IF NOT EXISTS service_matches (
  id           INTEGER PRIMARY KEY,
  entity_type  TEXT NOT NULL CHECK (entity_type IN ('artist', 'album', 'track')),
  entity_id    INTEGER NOT NULL,
  service_id   INTEGER NOT NULL REFERENCES services(id),
  external_id  TEXT NOT NULL,
  external_url TEXT,
  match_type   TEXT NOT NULL CHECK (match_type IN ('exact', 'probable')),
  confidence   REAL,
  matched_by   INTEGER REFERENCES users(id),
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (entity_type, entity_id, service_id),
  CHECK (match_type = 'exact' OR confidence IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS audio_quality (
  id             INTEGER PRIMARY KEY,
  entity_type    TEXT NOT NULL CHECK (entity_type IN ('album', 'track')),
  entity_id      INTEGER NOT NULL,
  service_id     INTEGER NOT NULL REFERENCES services(id),
  bit_depth      INTEGER,
  sample_rate_hz INTEGER,
  UNIQUE (entity_type, entity_id, service_id)
);

CREATE INDEX IF NOT EXISTS idx_albums_artist  ON albums(artist_id);
CREATE INDEX IF NOT EXISTS idx_tracks_album   ON tracks(album_id);
CREATE INDEX IF NOT EXISTS idx_matches_entity ON service_matches(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_quality_entity ON audio_quality(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS favorites (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('artist', 'album', 'track')),
  entity_id   INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, entity_type, entity_id)
);
