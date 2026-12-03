import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth.jsx";

// Guards pages that need a login. Sends the visitor to /login and back afterwards.
export default function RequireAuth({ role, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="matcher-loading"><span className="spinner" />Loading…</div>;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (role && user.role !== role) {
    return <div className="auth-error">Collaborator access only.</div>;
  }
  return children;
}
