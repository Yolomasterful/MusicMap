import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { httpError } from "./errors.js";

export const ROLES = ["normal", "collaborator"];

export function createUser(username, password, role = "normal") {
  if (!ROLES.includes(role)) throw httpError(400, `role must be one of ${ROLES.join(", ")}`);
  const hash = bcrypt.hashSync(password, 12);
  db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)")
    .run(username, hash, role);
}

export function authenticate(username, password) {
  if (typeof username !== "string" || typeof password !== "string") return null;
  const row = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) return null;
  return row;
}

// Attaches req.user (or null) from the session on every request.
export function loadUser(req, _res, next) {
  req.user = null;
  if (req.session?.userId) {
    req.user = db.prepare("SELECT id, username, role FROM users WHERE id = ?")
      .get(req.session.userId) ?? null;
  }
  next();
}

export function requireLogin(req, _res, next) {
  if (!req.user) return next(httpError(401, "login required"));
  next();
}

export function requireRole(role) {
  return [
    requireLogin,
    (req, _res, next) =>
      req.user.role === role ? next() : next(httpError(403, `${role} role required`)),
  ];
}
