import { createContext, useContext, useEffect } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAuth } from "./AuthContext";

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
    const { user } = useAuth();
    const userKey = user?.email?.trim().toLowerCase() || "guest";
    const [storedFavorites, setStoredFavorites] = useLocalStorage("mb_favorites", []);
    const favorites = Array.isArray(storedFavorites)
        ? storedFavorites
        : storedFavorites[userKey] || [];

    useEffect(() => {
        if (user && Array.isArray(storedFavorites)) {
            setStoredFavorites({ [userKey]: storedFavorites });
        }
    }, [setStoredFavorites, storedFavorites, user, userKey]);

    const toggleFavorite = (id) => {
        setStoredFavorites((prev) => {
            const favoritesByUser = Array.isArray(prev) ? { [userKey]: prev } : prev;
            const userFavorites = favoritesByUser[userKey] || [];
            return {
                ...favoritesByUser,
                [userKey]: userFavorites.includes(id)
                    ? userFavorites.filter((favorite) => favorite !== id)
                    : [...userFavorites, id],
            };
        });
    };

    const isFavorite = (id) => favorites.includes(id);

    return (
        <FavoritesContext.Provider value={{ favorites, toggleFavorite, isFavorite }}>
            {children}
        </FavoritesContext.Provider>
    );
}

export function useFavoritesContext() {
    const ctx = useContext(FavoritesContext);
    if (!ctx) throw new Error("useFavoritesContext must be used within FavoritesProvider");
    return ctx;
}