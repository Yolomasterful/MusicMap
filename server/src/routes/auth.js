import { Router } from "express";
import {
  authenticate, createUser, requireLogin, usernameExists, validateCredentials,
} from "../auth.js";
import { httpError } from "../errors.js";

const router = Router();

router.post("/login", (req, res, next) => {
  const { username, password } = req.body ?? {};
  const user = authenticate(username, password);
  if (!user) return next(httpError(401, "invalid credentials"));
  req.session.userId = user.id;
  res.json({ id: user.id, username: user.username, role: user.role });
});

// Self-registration. Always creates a normal user, then logs them in.
router.post("/register", (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};
    validateCredentials(username, password);
    if (usernameExists(username)) throw httpError(409, "that username is taken");
    createUser(username, password, "normal");
    const user = authenticate(username, password);
    req.session.userId = user.id;
    res.status(201).json({ id: user.id, username: user.username, role: user.role });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
});

router.get("/me", requireLogin, (req, res) => res.json(req.user));

export default router;
