// Workspaces: create, load, touch, and the Workspace shape the API returns.
import type { Workspace } from "@/lib/types";
import { getDb } from "./db";
import { HttpError, checkWorkspaceId } from "./http";
import { nowIso, randomId } from "./ids";
import { scrimGameCount, unresolvedCellCount } from "./scrims";
import { getTeam, teamRef } from "./snapshot";

export interface WorkspaceRow {
  id: string;
  team_slug: string;
  last_opponent_slug: string | null;
  latest_plan_id: string | null;
  created_at: string;
  last_seen_at: string;
}

export const DEFAULT_TEAM_SLUG = "cloud9";

export function createWorkspace(teamSlug: string): WorkspaceRow {
  const db = getDb();
  const now = nowIso();
  const insert = db.prepare(
    "INSERT INTO workspaces (id, team_slug, created_at, last_seen_at) VALUES (?, ?, ?, ?)",
  );
  for (let attempt = 0; ; attempt++) {
    const id = randomId("w_");
    try {
      insert.run(id, teamSlug, now, now);
      return { id, team_slug: teamSlug, last_opponent_slug: null, latest_plan_id: null, created_at: now, last_seen_at: now };
    } catch (e) {
      // A repeated id is a primary key clash; try a new one.
      if (attempt < 3 && e instanceof Error && /UNIQUE|PRIMARY KEY/i.test(e.message)) continue;
      throw e;
    }
  }
}

export function findWorkspace(id: string): WorkspaceRow | undefined {
  return getDb().prepare("SELECT * FROM workspaces WHERE id = ?").get(id) as WorkspaceRow | undefined;
}

/** Checks the id, loads the workspace and updates last_seen_at. 404 workspace_not_found otherwise. */
export function requireWorkspace(id: string): WorkspaceRow {
  checkWorkspaceId(id);
  const row = findWorkspace(id);
  if (!row) throw new HttpError(404, "workspace_not_found", `No workspace ${id}`);
  const now = nowIso();
  getDb().prepare("UPDATE workspaces SET last_seen_at = ? WHERE id = ?").run(now, id);
  return { ...row, last_seen_at: now };
}

export function setLastOpponent(id: string, opponentSlug: string): void {
  getDb().prepare("UPDATE workspaces SET last_opponent_slug = ? WHERE id = ?").run(opponentSlug, id);
}

/** The Workspace for a row, reloaded so counts and links are current. */
export function toWorkspace(id: string): Workspace {
  const row = findWorkspace(id);
  if (!row) throw new HttpError(404, "workspace_not_found", `No workspace ${id}`);
  const team = getTeam(row.team_slug);
  return {
    id: row.id,
    team: team?.team ?? teamRef(row.team_slug),
    players: team?.players ?? [],
    scrimGames: scrimGameCount(row.id),
    unresolvedCells: unresolvedCellCount(row.id),
    lastOpponent: row.last_opponent_slug ? teamRef(row.last_opponent_slug) : null,
    latestPlanId: row.latest_plan_id,
    createdAt: row.created_at,
  };
}
