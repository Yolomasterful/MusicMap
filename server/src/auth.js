import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { httpError } from "./errors.js";

export const ROLES = ["normal", "collaborator", "admin"];

export const CURATOR_ROLES = ["collaborator", "admin"];
export const isCurator = (user) => !!user && CURATOR_ROLES.includes(user.role);

const USERNAME = /^[a-zA-Z0-9_.-]{3,32}$/;

export function validateCredentials(username, password) {
  if (typeof username !== "string" || !USERNAME.test(username)) {
    throw httpError(400, "username must be 3-32 letters, numbers, dots, dashes or underscores");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw httpError(400, "password must be at least 8 characters");
  }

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
