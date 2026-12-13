// SQLite database at APP_DB_PATH (default data/app.db). Opened on first use, never at import time,
// so `next build` and tests can set the path first.
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

export type Db = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  team_slug TEXT NOT NULL,
  last_opponent_slug TEXT NULL,
  latest_plan_id TEXT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS imports (
  id INTEGER PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  raw_text TEXT NOT NULL,
  fixes_json TEXT NOT NULL,
  games INTEGER NOT NULL,
  unresolved_cells INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS imports_workspace ON imports(workspace_id);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  opponent_slug TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('bo3','bo5')),
  body_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS plans_workspace ON plans(workspace_id);

CREATE TABLE IF NOT EXISTS plan_blocks (
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  block_index INTEGER NOT NULL,
  label TEXT NOT NULL,
  games INTEGER NOT NULL,
  played_at TEXT NULL,
  PRIMARY KEY (plan_id, block_index)
);

CREATE TABLE IF NOT EXISTS scrim_games (
  id INTEGER PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('import','plan')),
  import_id INTEGER NULL REFERENCES imports(id),
  plan_id TEXT NULL REFERENCES plans(id),
  block_index INTEGER NULL,
  sheet_row INTEGER NULL,
  played_on TEXT NULL,
  partner TEXT NULL,
  side TEXT NULL CHECK (side IN ('blue','red')),
  result TEXT NULL CHECK (result IN ('win','loss')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS scrim_games_workspace ON scrim_games(workspace_id);

CREATE TABLE IF NOT EXISTS scrim_picks (
  scrim_game_id INTEGER NOT NULL REFERENCES scrim_games(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('top','jungle','mid','bot','support')),
  champion_id TEXT NULL,
  raw TEXT NOT NULL,
  PRIMARY KEY (scrim_game_id, role)
);
CREATE INDEX IF NOT EXISTS scrim_picks_champion_role ON scrim_picks(champion_id, role);
`;

let db: Db | null = null;

export function dbPath(): string {
  return process.env.APP_DB_PATH || path.join(process.cwd(), "data", "app.db");
}

export function getDb(): Db {
  if (db) return db;
  const file = dbPath();
  mkdirSync(path.dirname(file), { recursive: true });
  const opened = new Database(file);
  opened.pragma("journal_mode = WAL");
  opened.pragma("foreign_keys = ON");
  opened.pragma("busy_timeout = 5000");
  opened.exec(SCHEMA);
  db = opened;
  return db;
}

/** Closes the database; the next getDb() opens it again. For tests. */
export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}
