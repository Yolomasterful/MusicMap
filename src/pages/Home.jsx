// src/pages/Home.jsx
import { useState } from "react";
import staticArtists from "../data/artists.json";
import { getMatches } from "../utils/storage";
import { searchArtists } from "../utils/filters";
import SearchBar from "../components/SearchBar";
import ArtistCard from "../components/ArtistCard";
import EmptyState from "../components/EmptyState";
import { ArtistMatcher } from "../components/ArtistMatcher";

export default function Home() {
    const [query, setQuery] = useState("");

    // Recomputed every render. This makes a newly-saved match appear
    // immediately after the matcher fires onSaved.
    const allArtists = (() => {
        const saved = getMatches();
        const savedAsArtists = Object.entries(saved).map(([mbId, m]) => ({
            id: mbId,
            name: m.mbName || m.qobuzName || "Unknown",
            country: m.mbCountry || "—",
            beginDate: m.mbBeginDate || "—",
            source: "saved",
            qobuzId: m.qobuzId,
        }));

        // Saved records win over static mock records with the same MB ID.
        const byId = new Map();
        for (const a of staticArtists) byId.set(a.id, a);
        for (const a of savedAsArtists) byId.set(a.id, a);
        return Array.from(byId.values());
    })();

    const results = searchArtists(allArtists, query);

    return (
        <>
            <section className="hero">
                <h1>Music Map</h1>
                <p>
                    Find any artist, album, or track — then jump straight to it on Qobuz,
                    Deezer, Spotify, and MusicBrainz.
                </p>
            </section>

            <section className="matcher-section">
                {/* onSaved is passed but Home doesn't need to act on it —
                    every render re-reads localStorage, so the grid updates
                    automatically. The prop stays for future use. */}
                <ArtistMatcher />
            </section>

            <section className="featured">
                <SearchBar
                    value={query}
                    onChange={setQuery}
                    placeholder="Search artists…"
                />
                <h2>{query ? `Results for "${query}"` : "Featured Artists"}</h2>
                {results.length === 0 ? (
                    <EmptyState message={`No artists match "${query}".`} />
                ) : (
                    <div className="artist-grid">
                        {results.map((a) => <ArtistCard key={a.id} artist={a} />)}
                    </div>
                )}
            </section>
        </>
    );
}