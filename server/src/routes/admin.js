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

// Admins can only create collaborator accounts from the web.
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

export default router;
