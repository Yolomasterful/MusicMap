import { Router } from "express";
import { db } from "../db.js";
import {
  createUser, requireRoles, usernameExists, validateCredentials,
} from "../auth.js";
import { httpError } from "../errors.js";

const router = Router();
const adminOnly = requireRoles("admin");

router.get("/admin/users", adminOnly, (_req, res) => {
  res.json(db.prepare(
    "SELECT id, username, role, created_at FROM users ORDER BY role, username"
  ).all());
});

router.post("/admin/users", adminOnly, (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};
    validateCredentials(username, password);
    if (usernameExists(username)) throw httpError(409, "that username is taken");
    createUser(username, password, "collaborator");
    const row = db.prepare(
      "SELECT id, username, role, created_at FROM users WHERE username = ?"
    ).get(username);
    res.status(201).json(row);
  } catch (err) {
    next(err);
  }
});

router.delete("/admin/users/:id", adminOnly, (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw httpError(400, "invalid user id");
    if (id === req.user.id) throw httpError(400, "you cannot delete your own account");
    const target = db.prepare("SELECT id, username, role FROM users WHERE id = ?").get(id);
    if (!target) throw httpError(404, "user not found");
    if (target.role === "admin") {
      throw httpError(400, "admin accounts can only be removed from the command line");
    }
    db.transaction(() => {
      db.prepare("UPDATE service_matches SET matched_by = NULL WHERE matched_by = ?").run(id);
      db.prepare("DELETE FROM users WHERE id = ?").run(id);
    })();
    res.json({ ok: true, username: target.username });
  } catch (err) {
    next(err);
  }
});

export default router;
