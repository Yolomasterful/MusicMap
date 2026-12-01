// src/hooks/useArtistMatch.js
import { useState } from 'react';
import { saveMatch, getMatch, getQobuzIdForMusicbrainz } from '../utils/storage';

export function useArtistMatch() {
    const [mbArtist, setMbArtist] = useState(null);
    const [qobuzMatches, setQobuzMatches] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isDemoMode, setIsDemoMode] = useState(false);
    const [savedMatch, setSavedMatch] = useState(null);
    const [previouslyMatched, setPreviouslyMatched] = useState(null);

    const findQobuzCandidates = async (artistName) => {
        setIsLoading(true);
        setError(null);
        setIsDemoMode(false);

        try {
            const params = new URLSearchParams({ query: artistName });
            const url = `/api/qobuz/artist-search?${params}`;
            console.log('[Qobuz] fetching:', url);

            const response = await fetch(url);
            const text = await response.text();

            if (!response.ok) {
                console.error(
                    `[Qobuz] ${response.status} ${response.statusText}\n` +
                    `URL: ${url}\nBody: ${text.slice(0, 300)}`
                );
                throw new Error(`Qobuz search failed (${response.status})`);
            }

            let data;
            try {
                data = JSON.parse(text);
            } catch {
                console.error('[Qobuz] non-JSON response:', text.slice(0, 300));
                throw new Error('Qobuz returned a non-JSON response');
            }

            const items = data.artists?.items || [];
            setQobuzMatches(items);
            setIsDemoMode(Boolean(data._demo));
        } catch (err) {
            console.error('Qobuz search failed:', err);
            setError(err.message);
            setQobuzMatches([]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectMbArtist = (artist) => {
        setMbArtist(artist);
        // Only show as an informational note — never auto-confirm.
        setPreviouslyMatched(getMatch(artist.id));
        // Do NOT set savedMatch here — that caused the auto-flip.
        findQobuzCandidates(artist.name);
    };

    const handleConfirmMatch = (qobuzArtist) => {
        if (!mbArtist) {
            console.warn('[save] handleConfirmMatch: no mbArtist');
            return;
        }
        setError(null);

        try {
            const saved = saveMatch(
                mbArtist.id,
                qobuzArtist.id,
                qobuzArtist.name,
                {
                    mbName: mbArtist.name,
                    mbCountry: mbArtist.country || null,
                    mbBeginDate: mbArtist['life-span']?.begin?.slice(0, 4) || null,
                    mbDisambiguation: mbArtist.disambiguation || null,
                    demo: isDemoMode,
                }
            );

            setSavedMatch(saved);
        } catch (err) {
            console.error('Save failed:', err);
            setError(err.message);
        }
    };

    const reset = () => {
        setMbArtist(null);
        setQobuzMatches([]);
        setError(null);
        setIsDemoMode(false);
        setSavedMatch(null);
        setPreviouslyMatched(null);
    };

    const hasExistingMatch = (mbArtistId) => {
        return getQobuzIdForMusicbrainz(mbArtistId) !== null;
    };

    return {
        mbArtist,
        qobuzMatches,
        isLoading,
        error,
        isDemoMode,
        savedMatch,
        previouslyMatched,
        handleSelectMbArtist,
        handleConfirmMatch,
        hasExistingMatch,
        reset,
    };
}