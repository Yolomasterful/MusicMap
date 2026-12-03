import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import Notice from "../components/Notice.jsx";

export default function Admin() {
  const [users, setUsers] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.adminUsers().then(setUsers).catch((e) => setLoadError(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createCollaborator(e) {
    e.preventDefault();
    setMessage(null);
    if (password !== confirm) return setMessage({ ok: false, text: "Passwords do not match." });
    if (password.length < 8) return setMessage({ ok: false, text: "Password must be at least 8 characters." });
    setBusy(true);
    try {
      const created = await api.adminCreateCollaborator(username, password);
      setMessage({ ok: true, text: `Created collaborator "${created.username}".` });
      setUsername("");
      setPassword("");
      setConfirm("");
      load();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const counts = users
    ? users.reduce((acc, u) => ({ ...acc, [u.role]: (acc[u.role] ?? 0) + 1 }), {})
    : {};

  return (
    <>
      <h1>Admin</h1>
      <p>Create collaborator accounts. Collaborators can ingest and match albums.</p>

      <section className="matcher-card">
        <h2>Create collaborator account</h2>
        <form className="auth-form" onSubmit={createCollaborator}>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
          </label>
          <label>
            Temporary password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                   autoComplete="new-password" />
          </label>
          <label>
            Confirm password
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
                   autoComplete="new-password" />
          </label>
          <p>Usernames: 3–32 letters, numbers, dots, dashes or underscores. Passwords: 8+ characters.</p>
          <div>
            <button type="submit" className="btn btn-primary" disabled={busy || !username || !password}>
              Create collaborator
            </button>
          </div>
        </form>
        <Notice message={message} />
      </section>

      <section className="matcher-card">
        <div className="matcher-header">
          <h2>Accounts</h2>
          {users && (
            <div className="chip-row">
              <span className="track-chip">{counts.normal ?? 0} normal</span>
              <span className="track-chip">{counts.collaborator ?? 0} collaborator</span>
              <span className="track-chip">{counts.admin ?? 0} admin</span>
            </div>
          )}
        </div>
        {loadError && <div className="auth-error">{loadError}</div>}
        {!users && !loadError && <div className="matcher-loading"><span className="spinner" />Loading accounts…</div>}
        {users && (
          <table className="track-table">
            <thead>
              <tr><th>Username</th><th>Role</th><th>Created</th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.username}</td>
                  <td><span className="role-pill">{u.role}</span></td>
                  <td>{u.created_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
