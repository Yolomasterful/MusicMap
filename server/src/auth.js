import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { httpError } from "./errors.js";

// normal: browse and favourite. collaborator: curate matches. admin: also manages accounts.
// Admins are created only from the command line (make create-user ROLE=admin).
export const ROLES = ["normal", "collaborator", "admin"];
// Roles that can ingest, match and fix albums.
export const CURATOR_ROLES = ["collaborator", "admin"];
export const isCurator = (user) => !!user && CURATOR_ROLES.includes(user.role);

const USERNAME = /^[a-zA-Z0-9_.-]{3,32}$/;

// Rules for accounts created through the web (registration and the admin page).
// The command line is not limited by these rules.
export function validateCredentials(username, password) {
  if (typeof username !== "string" || !USERNAME.test(username)) {
    throw httpError(400, "username must be 3-32 letters, numbers, dots, dashes or underscores");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw httpError(400, "password must be at least 8 characters");
  }
  // bcrypt only uses the first 72 bytes of a password.
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw httpError(400, "password must be 72 bytes or fewer");
  }
}

export function usernameExists(username) {
  return !!db.prepare("SELECT 1 FROM users WHERE username = ?").get(username);
}

export function createUser(username, password, role = "normal") {
  if (!ROLES.includes(role)) throw httpError(400, `role must be one of ${ROLES.join(", ")}`);
  const hash = bcrypt.hashSync(password, 12);
  try {
    db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)")
      .run(username, hash, role);
  } catch (err) {
    if (err.code === "SQLITE_CONSTRAINT_UNIQUE") throw httpError(409, "that username is taken");
    throw err;
  }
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

export function requireRoles(...roles) {
  return [
    requireLogin,
    (req, _res, next) =>
      roles.includes(req.user.role)
        ? next()
        : next(httpError(403, `${roles.join(" or ")} role required`)),
  ];
}
