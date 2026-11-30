import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
    const { login, register } = useAuth();
    const navigate = useNavigate();

    const [mode, setMode] = useState("login"); // "login" | "register"
    const [role, setRole] = useState("listener"); // "listener" | "contributor"
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = (e) => {
        e.preventDefault();
        setError("");

        const res =
            mode === "login"
                ? login({ email, password, role })
                : register({ username, email, password, role });

        if (!res.ok) {
            setError(res.error);
            return;
        }
        // Redirect home for now; we'll point to /listener/dashboard or /contributor/dashboard once built
        navigate("/");
    };

    const isContributor = role === "contributor";

    return (
        <section className="auth-wrapper">
            <div className="auth-card">
                <span className="role-pill">
                    {isContributor ? "Contributor Portal" : "Listener Portal"}
                </span>
                <h1>
                    MusicMap {mode === "login" ? "Login" : "Register"}
                </h1>
                <p className="muted">
                    {isContributor
                        ? "Add, edit, and review catalog releases."
                        : "Log listens, rate albums, and build playlists."}
                </p>

                {error && <p className="auth-error">{error}</p>}

                <form className="auth-form" onSubmit={handleSubmit}>
                    {mode === "register" && (
                        <label>
                            Username
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="miles_d"
                                required
                            />
                        </label>
                    )}

                    <label>
                        Email
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.ca"
                            required
                        />
                    </label>

                    <label>
                        Password
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                        />
                    </label>

                    <button type="submit" className="btn-primary">
                        {mode === "login" ? "Sign In" : "Create Account"}
                    </button>
                </form>

                <p className="auth-mode-toggle">
                    {mode === "login" ? "Need an account?" : "Already have an account?"}{" "}
                    <button
                        type="button"
                        className="link-btn"
                        onClick={() => {
                            setMode(mode === "login" ? "register" : "login");
                            setError("");
                        }}
                    >
                        {mode === "login" ? "Register" : "Sign In"}
                    </button>
                </p>

                <hr className="auth-divider" />

                <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setRole(isContributor ? "listener" : "contributor")}
                >
                    Switch To {isContributor ? "Listener" : "Contributor"}
                </button>
            </div>
        </section>
    );
}