import "./env.js";
import express from "express";
import session from "express-session";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadUser } from "./auth.js";
import authRoutes from "./routes/auth.js";
import catalogRoutes from "./routes/catalog.js";
import exportRoutes from "./routes/export.js";
import collabRoutes from "./routes/collab.js";
import favoritesRoutes from "./routes/favorites.js";
import adminRoutes from "./routes/admin.js";
import { qobuzStatus } from "./services/qobuz.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || "dev-only-change-me",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", maxAge: 12 * 60 * 60 * 1000 },
  // Uses the in-memory store. Swap in a persistent store for production.
}));
app.use(loadUser);

app.use("/api", authRoutes, catalogRoutes, exportRoutes, favoritesRoutes, collabRoutes, adminRoutes);
app.use("/api", (_req, res) => res.status(404).json({ error: "not found" }));

// In production, serve the built React app from the same origin.
const dist = path.join(here, "..", "..", "client", "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.use((err, _req, res, _next) => {
  const status = err.status || (err.type === "entity.parse.failed" ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? "server error" : err.message });
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
  console.log(qobuzStatus());
});
