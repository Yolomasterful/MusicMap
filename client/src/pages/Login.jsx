import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import LinkButton from "../components/LinkButton.jsx";

// Sign in, or create a normal account. Admins and collaborators are created by an admin / the CLI.
export default function Login() {
  const { user, login, register } = useAuth();
  const location = useLocation();
  const from = location.state?.from ?? "/";
  const [mode, setMode] = useState("signin"); // "signin" | "register"
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";

  // Once logged in, return to where the visitor came from.
  if (user) return <Navigate to={from} replace />;

  function switchMode() {
    setMode(isRegister ? "signin" : "register");
    setError("");
    setConfirm("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (isRegister) {
      if (password !== confirm) return setError("Passwords do not match.");
      if (password.length < 8) return setError("Password must be at least 8 characters.");
    }
    setBusy(true);
    try {
      if (isRegister) await register(username, password);
      else await login(username, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <section className="auth-card">
        <h1>{isRegister ? "Create account" : "Sign in"}</h1>
        <p>
          {isRegister
            ? "Create a free account to save favourites."
            : from !== "/" ? "Log in to continue." : "Log in to save favourites."}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)}
                   autoFocus autoComplete="username" />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                   autoComplete={isRegister ? "new-password" : "current-password"} />
          </label>
          {isRegister && (
            <label>
              Confirm password
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
                     autoComplete="new-password" />
            </label>
          )}
          {isRegister && <p>Usernames: 3–32 letters, numbers, dots, dashes or underscores. Passwords: 8+ characters.</p>}
          {error && <div className="auth-error">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {isRegister ? "Create account" : "Sign in"}
          </button>
        </form>

        <div className="auth-mode-toggle">
          {isRegister ? "Already have an account? " : "New here? "}
          <button type="button" className="link-btn" onClick={switchMode}>
            {isRegister ? "Sign in" : "Create an account"}
          </button>
        </div>

        <LinkButton to="/" variant="ghost" className="auth-mode-toggle">← Back to browse</LinkButton>
      </section>
    </div>
  );
}
