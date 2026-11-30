import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Header() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/");
    }

    return (
        <header className="site-header">
            <NavLink to="/" className="logo">
                <span className="logo-mark">♫</span> MusicMap
            </NavLink>
            <nav className="main-nav">
                <NavLink to="/" end>Home</NavLink>
                <NavLink to="/favorites">Favorites</NavLink>
                <NavLink to="/about">About</NavLink>
                {user ? (
                    <>
                        <span className="user-info">
                            {user.username} ({user.role})
                        </span>
                        <button type="button" className="link-btn" onClick={handleLogout}>Sign Out</button>
                    </>
                ) : (
                    <NavLink to="/login">Sign In</NavLink>
                )}
            </nav>
        </header>
    );
}