// Scores MusicBrainz releases against Qobuz album candidates so the most likely
// pairs sort to the top. All scores are 0..1.
//
// Editions (remasters, deluxe, live, year...) are kept as their own signal rather
// than being thrown away. A title that differs only by edition can never be an
// exact match, and its score is capped.

const EDITION_CAP = 0.7;   // different edition: never reads as a near-certain match
const TITLE_FLOOR = 0.75;  // titles that only partly match cap lower
const PARTIAL_TITLE_CAP = 0.6;

// Words that mark an edition when they appear in brackets or after a " - ".
const EDITION = new RegExp(
  "\\b(remaster(ed)?|deluxe|edition|version|mono|stereo|bonus|expanded|anniversary|" +
  "reissue|explicit|hi-?res|sampler|live|acoustic|instrumental|remix|demo|edit|clean|" +
  "disc|mix|mixed|(19|20)\\d{2})\\b",
  "i"
);

// Lowercase, no accents, no punctuation.
const fold = (s) =>
  (s ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// "Minute by Minute (2016 Remaster)" -> { base: "minute by minute", tags: {"2016", "remaster"} }
export function splitTitle(raw) {
  const tags = new Set();
  const addTags = (text) => {
    for (const t of fold(text).split(" ")) if (t) tags.add(t);
  };

  let rest = (raw ?? "").trim();
  rest = rest.replace(/[\(\[]([^\)\]]*)[\)\]]/g, (m, inner) => {
    if (EDITION.test(inner)) {
      addTags(inner);
      return " ";
    }
    return m;
  });

  const dash = rest.match(/^(.*?)\s+[-–]\s+(.+)$/);
  if (dash && EDITION.test(dash[2])) {
    addTags(dash[2]);
    rest = dash[1];
  }

  return { base: fold(rest), tags };
}

// Label shown on each card, e.g. "2016 remaster", or "Original" when there is no edition.
export function editionLabel(raw) {
  const tags = [...splitTitle(raw).tags].sort().join(" ");
  return tags || "Original";
}

// Token overlap (Dice coefficient) between two titles. 1 means the same words.
export function similarity(a, b) {
  const na = fold(a);
  const nb = fold(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const A = new Set(na.split(" "));
  const B = new Set(nb.split(" "));
  let common = 0;
  for (const t of A) if (B.has(t)) common++;
  return (2 * common) / (A.size + B.size);
}

// Jaccard overlap of two edition tag sets. Two empty sets (both original) count as equal.
export function editionSimilarity(A, B) {
  if (!A.size && !B.size) return 1;
  let common = 0;
  for (const t of A) if (B.has(t)) common++;
  return common / (A.size + B.size - common);
}

// Track counts: equal is best, one or two off scores less, unknown is neutral.
export function trackSimilarity(a, b) {
  if (a == null || b == null) return 0.5;
  const d = Math.abs(a - b);
  if (d === 0) return 1;
  if (d === 1) return 0.7;
  if (d === 2) return 0.4;
  return 0;
}

const round = (x) => Math.round(x * 100) / 100;

export function pairScore({ mbTitle, groupTitle, qbName, groupArtist, qbArtist, mbTracks, qbTracks }) {
  const version = splitTitle(mbTitle);
  const group = splitTitle(groupTitle);
  const qobuz = splitTitle(qbName);

  const title = Math.max(similarity(version.base, qobuz.base), similarity(group.base, qobuz.base));
  const edition = editionSimilarity(version.tags, qobuz.tags);
  const artist = groupArtist && qbArtist ? similarity(groupArtist, qbArtist) : 0.5;
  const tracks = trackSimilarity(mbTracks, qbTracks);

  let score = 0.4 * title + 0.2 * edition + 0.25 * artist + 0.15 * tracks;
  if (edition < 1) score = Math.min(score, EDITION_CAP);
  if (title < TITLE_FLOOR) score = Math.min(score, PARTIAL_TITLE_CAP);

  const exact = title === 1 && edition === 1 && artist === 1 && tracks === 1;
  return { score: round(score), match_type: exact ? "exact" : "probable" };
}

// Scores every (release, candidate) pair. Each side is then sorted by its best pair.
export function scoreLookup({ groupTitle, groupArtist, releases, qobuzCandidates }) {
  const pairs = [];
  for (const r of releases) {
    for (const q of qobuzCandidates) {
      const p = pairScore({
        mbTitle: r.title,
        groupTitle,
        qbName: q.name,
        groupArtist,
        qbArtist: q.artist,
        mbTracks: r.total_tracks,
        qbTracks: q.total_tracks,
      });
      pairs.push({ mb_id: r.id, qobuz_id: q.id, score: p.score, match_type: p.match_type });
    }
  }
  pairs.sort((a, b) => b.score - a.score);

  const bestFor = (id, key) =>
    Math.max(0, ...pairs.filter((p) => p[key] === id).map((p) => p.score));

  const musicbrainz = releases
    .map((r) => ({ ...r, edition: editionLabel(r.title), score: bestFor(r.id, "mb_id") }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 15);
  const qobuz = qobuzCandidates
    .map((q) => ({ ...q, edition: editionLabel(q.name), score: bestFor(q.id, "qobuz_id") }))
    .sort((a, b) => b.score - a.score);

  return { musicbrainz, qobuz, pairs };
}
