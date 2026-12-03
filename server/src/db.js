import "./env.js";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.MUSIC_DB || path.join(here, "..", "data", "music.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Databases created before the admin role have a users table whose CHECK constraint
// does not allow 'admin'. SQLite cannot alter a CHECK in place, and CREATE TABLE IF NOT
// EXISTS skips existing tables, so rebuild the table. Foreign keys are switched off for
// the rebuild so dropping the old table does not cascade into favorites or matches.
export function migrateUsersRoles() {
  const row = db.prepare(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'"
  ).get();
  if (!row || row.sql.includes("'admin'")) return;

  console.log("Migrating users table to allow the admin role…");
  db.pragma("foreign_keys = OFF");
  try {
    db.transaction(() => {
      db.exec(`
        CREATE TABLE users_new (
          id            INTEGER PRIMARY KEY,
          username      TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          role          TEXT NOT NULL CHECK (role IN ('normal', 'collaborator', 'admin')),
          created_at    TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO users_new (id, username, password_hash, role, created_at)
          SELECT id, username, password_hash, role, created_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
      `);
    })();
    const problems = db.pragma("foreign_key_check");
    if (problems.length) throw new Error("foreign key check failed after users migration");
    console.log("users table migrated.");
  } finally {
    db.pragma("foreign_keys = ON");
  }
}

migrateUsersRoles();
db.exec(fs.readFileSync(path.join(here, "schema.sql"), "utf8"));
