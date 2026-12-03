import { db } from "./db.js";
import { getReleaseWithTracks } from "./services/musicbrainz.js";

// Fetches a MusicBrainz release, then writes artist/album/tracks in one
// transaction. Versions sharing a release group land on the same album row,
// and recordings are de-duplicated per album, so versions collapse together.
export async function ingestRelease(releaseMbid) {
  const rel = await getReleaseWithTracks(releaseMbid); // network first, DB after
  const rg = rel["release-group"];
  const artist = rel["artist-credit"][0].artist;

  return db.transaction(() => {
    db.prepare("INSERT OR IGNORE INTO artists (mb_artist_id, name, sort_name) VALUES (?, ?, ?)")
      .run(artist.id, artist.name, artist["sort-name"] ?? null);
    const artistId = db.prepare("SELECT id FROM artists WHERE mb_artist_id = ?").get(artist.id).id;

    const year = rel.date ? parseInt(rel.date.slice(0, 4), 10) : null;
    db.prepare(`INSERT OR IGNORE INTO albums
                (artist_id, mb_release_group_id, title, release_year) VALUES (?, ?, ?, ?)`)
      .run(artistId, rg.id, rg.title, year);
    const albumId = db.prepare("SELECT id FROM albums WHERE mb_release_group_id = ?").get(rg.id).id;

    db.prepare(`INSERT OR IGNORE INTO album_versions
                (album_id, mb_release_id, title, country, release_date) VALUES (?, ?, ?, ?, ?)`)
      .run(albumId, rel.id, rel.title ?? null, rel.country ?? null, rel.date ?? null);

    const insertTrack = db.prepare(`INSERT OR IGNORE INTO tracks
      (album_id, mb_recording_id, title, disc_number, track_number, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?)`);
    for (const medium of rel.media ?? []) {
      for (const t of medium.tracks ?? []) {
        insertTrack.run(
          albumId, t.recording.id, t.recording.title,
          medium.position ?? null, t.position ?? null, t.recording.length ?? null,
        );
      }
    }
    return albumId;
  })();
}
