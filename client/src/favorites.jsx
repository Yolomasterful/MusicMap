import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "./api.js";
import { useAuth } from "./auth.jsx";

const FavoritesContext = createContext(null);
const keyOf = (type, id) => `${type}:${id}`;

// Holds the logged-in user's favourite IDs. Anonymous users get an empty set;
// toggling while logged out sends them to the login page and back again.
export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [keys, setKeys] = useState(() => new Set());

  useEffect(() => {
    if (!user) { setKeys(new Set()); return; }
    api.favorites()
      .then((data) => setKeys(new Set([
        ...data.albums.map((a) => keyOf("album", a.id)),
        ...data.artists.map((a) => keyOf("artist", a.id)),
        ...data.tracks.map((t) => keyOf("track", t.id)),
      ])))
      .catch(() => setKeys(new Set()));
  }, [user]);

  const isFavorite = useCallback((type, id) => keys.has(keyOf(type, id)), [keys]);

  const toggle = useCallback(async (type, id) => {
    if (!user) {
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }
    const k = keyOf(type, id);
    if (keys.has(k)) {
      await api.removeFavorite(type, id);
      setKeys((prev) => { const next = new Set(prev); next.delete(k); return next; });
    } else {
      await api.addFavorite(type, id);
      setKeys((prev) => new Set(prev).add(k));
    }
  }, [user, keys, navigate, location]);

  const value = useMemo(() => ({ keys, isFavorite, toggle }), [keys, isFavorite, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export const useFavorites = () => useContext(FavoritesContext);
