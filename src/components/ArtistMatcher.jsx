// src/components/ArtistMatcher.jsx
import { useState, useEffect } from 'react';
import { useArtistMatch } from '../hooks/useArtistMatch';
import { searchArtists } from '../services/musicbrainz';

export function ArtistMatcher({ onSaved }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [mbSearchResults, setMbSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);

    const {
        mbArtist,
        qobuzMatches,
        isLoading,
        error,
        isDemoMode,
        savedMatch,
        previouslyMatched,
        handleSelectMbArtist,
        handleConfirmMatch,
        reset,
    } = useArtistMatch();

    // Notify parent when a save succeeds — Home re-reads localStorage.
    useEffect(() => {
        if (savedMatch && onSaved) {
            onSaved(savedMatch);
        }
    }, [savedMatch, onSaved]);

    const handleMbSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        setIsSearching(true);
        try {
            const results = await searchArtists(searchQuery);
            setMbSearchResults(results);
        } catch (err) {
            console.error('MusicBrainz search failed:', err);
        } finally {
            setIsSearching(false);
        }
    };

    const resetSearch = () => {
        setMbSearchResults([]);
        setSearchQuery('');
        reset();
    };

    // ─── Branch 1: initial search form ───
    if (!mbArtist && mbSearchResults.length === 0) {
        return (
            <div className="matcher-card">
                <h2>Link a MusicBrainz Artist to Qobuz</h2>
                <p className="matcher-subtitle">
                    Search for an artist on MusicBrainz, then pick the matching artist on Qobuz.
                </p>
                <form onSubmit={handleMbSearch} className="matcher-search-form">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="e.g. Radiohead, Duran Duran, Khruangbin"
                        className="matcher-search-input"
                        disabled={isSearching}
                        autoFocus
                    />
                    <button
                        type="submit"
                        className="matcher-btn matcher-btn-primary"
                        disabled={isSearching || !searchQuery.trim()}
                    >
                        {isSearching ? 'Searching…' : 'Search MusicBrainz'}
                    </button>
                </form>
            </div>
        );
    }

    // ─── Branch 2: MusicBrainz results ───
    if (!mbArtist && mbSearchResults.length > 0) {
        return (
            <div className="matcher-card">
                <div className="matcher-header">
                    <h2>Select a MusicBrainz Artist</h2>
                    <button onClick={resetSearch} className="matcher-btn matcher-btn-ghost">
                        ← New search
                    </button>
                </div>
                <p className="matcher-subtitle">
                    {mbSearchResults.length} result{mbSearchResults.length !== 1 ? 's' : ''} for "{searchQuery}"
                </p>
                <ul className="result-list">
                    {mbSearchResults.map((artist) => (
                        <li key={artist.id} className="result-row">
                            <div className="result-main">
                                <div className="result-title">
                                    {artist.name}
                                    {artist.disambiguation && (
                                        <span className="result-disambiguation">
                                            {artist.disambiguation}
                                        </span>
                                    )}
                                </div>
                                <div className="result-meta">
                                    {artist.country && <span>{artist.country}</span>}
                                    {artist.type && <span>{artist.type}</span>}
                                    {artist['life-span']?.begin && (
                                        <span>since {artist['life-span'].begin.slice(0, 4)}</span>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={() => handleSelectMbArtist(artist)}
                                className="matcher-btn matcher-btn-secondary"
                            >
                                Select →
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        );
    }

    // ─── Branch 3: loading Qobuz ───
    if (isLoading) {
        return (
            <div className="matcher-card">
                <div className="matcher-loading">
                    <span className="spinner" />
                    Searching Qobuz for "<strong>{mbArtist.name}</strong>"…
                </div>
            </div>
        );
    }

    // ─── Branch 4: error ───
    if (error) {
        return (
            <div className="matcher-card">
                <p className="error-state">{error}</p>
                <button onClick={resetSearch} className="matcher-btn matcher-btn-ghost">
                    Try again
                </button>
            </div>
        );
    }

    // ─── Branch 5: save confirmation ───
    if (savedMatch) {
        return (
            <div className="matcher-card matcher-card-success">
                <h2>✅ Match saved</h2>
                <p className="matcher-subtitle">
                    "{mbArtist.name}" is now linked to Qobuz artist "{savedMatch.qobuzName}".
                </p>
                <div className="saved-match-details">
                    <div>
                        <strong>MusicBrainz:</strong> <code>{mbArtist.id}</code>
                    </div>
                    <div>
                        <strong>Qobuz:</strong> <code>{savedMatch.qobuzId}</code>
                    </div>
                    <div className="saved-match-timestamp">
                        Saved {savedMatch.savedAt ? new Date(savedMatch.savedAt).toLocaleString() : 'just now'}
                    </div>
                </div>
                <button onClick={resetSearch} className="matcher-btn matcher-btn-primary">
                    Link another artist
                </button>
            </div>
        );
    }

    // ─── Branch 6: Qobuz results ───
    return (
        <div className="matcher-card">
            <div className="matcher-header">
                <h2>Match "{mbArtist.name}" on Qobuz</h2>
                <button onClick={resetSearch} className="matcher-btn matcher-btn-ghost">
                    ← Cancel
                </button>
            </div>

            {isDemoMode && (
                <p className="demo-banner">
                    <strong>Demo mode:</strong> Qobuz login is not configured, showing sample results.
                </p>
            )}

            {previouslyMatched && (
                <p className="previously-matched-note">
                    Previously linked to <strong>{previouslyMatched.qobuzName}</strong>{' '}
                    (Qobuz {previouslyMatched.qobuzId}). Pick again to overwrite.
                </p>
            )}

            {qobuzMatches.length === 0 ? (
                <p className="matcher-subtitle">No Qobuz artists found for "{mbArtist.name}".</p>
            ) : (
                <ul className="result-list">
                    {qobuzMatches.map((qArtist) => (
                        <li key={qArtist.id} className="result-row">
                            <div className="result-main">
                                <div className="result-title">{qArtist.name}</div>
                                <div className="result-meta">
                                    {qArtist.albums_count != null && (
                                        <span>{qArtist.albums_count} albums</span>
                                    )}
                                    {qArtist.slug && <span>{qArtist.slug}</span>}
                                </div>
                            </div>
                            <button
                                onClick={() => handleConfirmMatch(qArtist)}
                                className="matcher-btn matcher-btn-primary"
                            >
                                ✅ Link
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}