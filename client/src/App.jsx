import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth.jsx";
import LinkButton from "./components/LinkButton.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import Login from "./pages/Login.jsx";
import Browse from "./pages/Browse.jsx";
import AlbumDetail from "./pages/AlbumDetail.jsx";
import Favorites from "./pages/Favorites.jsx";
import Collaborator from "./pages/Collaborator.jsx";
import Admin from "./pages/Admin.jsx";

const CURATORS = ["collaborator", "admin"];

export default function App() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  return (
    <>
      <header className="site-header">
        <LinkButton to="/" variant="logo">
          <span className="logo-mark">♫</span> Music Map
        </LinkButton>

        <nav className="main-nav">
          <LinkButton to="/" variant="nav" active={pathname === "/"}>Browse</LinkButton>
          {user && (
            <LinkButton to="/favorites" variant="nav" active={pathname.startsWith("/favorites")}>
              Favorites
            </LinkButton>
          )}
          {user && CURATORS.includes(user.role) && (
            <LinkButton to="/collab" variant="nav" active={pathname.startsWith("/collab")}>
              Collaborator
            </LinkButton>
          )}
          {user?.role === "admin" && (
            <LinkButton to="/admin" variant="nav" active={pathname.startsWith("/admin")}>
              Admin
            </LinkButton>
          )}
          {user ? (
            <>
              <span className="role-pill">{user.username} · {user.role}</span>
              <LinkButton variant="nav" onClick={logout}>Log out</LinkButton>
            </>
          ) : (
            <LinkButton to="/login" variant="nav" active={pathname === "/login"}>Sign in</LinkButton>
          )}
        </nav>
      </header>

      <main className="page-container">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Browse />} />
          <Route path="/albums/:id" element={<AlbumDetail />} />
          <Route path="/favorites" element={<RequireAuth><Favorites /></RequireAuth>} />
          <Route path="/collab" element={<RequireAuth roles={CURATORS}><Collaborator /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth roles={["admin"]}><Admin /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <p>CMPT 315 · Music Map</p>
      </footer>
    </>
  );
}
