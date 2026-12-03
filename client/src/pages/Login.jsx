import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import LinkButton from "../components/LinkButton.jsx";

export default function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  const from = location.state?.from ?? "/";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Once logged in, return to where the visitor came from.
  if (user) return <Navigate to={from} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="auth-wrapper">
      <section className="auth-card">
        <h1>Sign in</h1>
        <p>
          {from !== "/"
            ? "Log in to continue."
            : "Log in to save favorites. Collaborators can also manage matches."}
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <div className="auth-error">{error}</div>}
          <button type="submit" className="btn btn-primary">Sign in</button>
        </form>
        <LinkButton to="/" variant="ghost" className="auth-mode-toggle">← Back to browse</LinkButton>
      </section>
    </div>
  );
}
