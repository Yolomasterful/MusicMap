import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth.jsx";

// Guards pages that need a login (and optionally one of `roles`).
// Sends the visitor to /login and back afterwards.
export default function RequireAuth({ roles, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="matcher-loading"><span className="spinner" />Loading…</div>;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return <div className="auth-error">You do not have access to this page.</div>;
  }
  return children;
}
