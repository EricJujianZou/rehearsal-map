// Saved scrim games: store an import, count scrim games per (role, champion), read the last import.
import type { CellFix, ImportPreview, Role } from "@/lib/types";
import { getDb } from "./db";
import { nowIso } from "./ids";

export interface ScrimCount {
  games: number;
  wins: number;
  losses: number;
}

export type ScrimCounts = ReadonlyMap<string, ScrimCount>;

export const countKey = (role: Role, championId: string) => `${role}|${championId}`;

/** Scrim games per (role, champion) over every saved game of the workspace, import and plan. */
export function scrimCounts(workspaceId: string): Map<string, ScrimCount> {
  const rows = getDb()
    .prepare(
      `SELECT p.role AS role, p.champion_id AS championId, COUNT(*) AS games,
              SUM(CASE WHEN g.result = 'win' THEN 1 ELSE 0 END) AS wins,
              SUM(CASE WHEN g.result = 'loss' THEN 1 ELSE 0 END) AS losses
         FROM scrim_picks p JOIN scrim_games g ON g.id = p.scrim_game_id
        WHERE g.workspace_id = ? AND p.champion_id IS NOT NULL
        GROUP BY p.role, p.champion_id`,
    )
    .all(workspaceId) as { role: Role; championId: string; games: number; wins: number; losses: number }[];
  return new Map(rows.map((r) => [countKey(r.role, r.championId), { games: r.games, wins: r.wins, losses: r.losses }]));
}

export function scrimGameCount(workspaceId: string): number {
  const row = getDb().prepare("SELECT COUNT(*) AS n FROM scrim_games WHERE workspace_id = ?").get(workspaceId) as {
    n: number;
  };
  return row.n;
}

/** Champion cells saved without a champion. */
export function unresolvedCellCount(workspaceId: string): number {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS n FROM scrim_picks p JOIN scrim_games g ON g.id = p.scrim_game_id
        WHERE g.workspace_id = ? AND p.champion_id IS NULL`,
    )
    .get(workspaceId) as { n: number };
  return row.n;
}

/** The newest import of the workspace. */
export function lastImport(workspaceId: string): { text: string; fixes: CellFix[] } | null {
  const row = getDb()
    .prepare("SELECT raw_text, fixes_json FROM imports WHERE workspace_id = ? ORDER BY id DESC LIMIT 1")
    .get(workspaceId) as { raw_text: string; fixes_json: string } | undefined;
  if (!row) return null;
  return { text: row.raw_text, fixes: JSON.parse(row.fixes_json) as CellFix[] };
}

/**
 * Saves a parsed sheet as the workspace's imported games. Deletes the earlier `import` games only;
 * games from played plan blocks stay. Empty cells are not stored; flagged cells are stored with a null
 * champion and counted as unresolved.
 */
export function saveImport(
  workspaceId: string,
  text: string,
  fixes: CellFix[],
  preview: ImportPreview,
): { saved: number; unresolvedCells: number } {
  const db = getDb();
  const now = nowIso();
  const unresolvedCells = preview.rows.reduce((n, r) => n + r.cells.filter((c) => c.state === "flagged").length, 0);
  const insertImport = db.prepare(
    `INSERT INTO imports (workspace_id, raw_text, fixes_json, games, unresolved_cells, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const deleteOld = db.prepare("DELETE FROM scrim_games WHERE workspace_id = ? AND source = 'import'");
  const insertGame = db.prepare(
    `INSERT INTO scrim_games (workspace_id, source, import_id, sheet_row, played_on, partner, side, result, created_at)
     VALUES (?, 'import', ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertPick = db.prepare("INSERT INTO scrim_picks (scrim_game_id, role, champion_id, raw) VALUES (?, ?, ?, ?)");

  db.transaction(() => {
    const importId = insertImport.run(workspaceId, text, JSON.stringify(fixes), preview.games, unresolvedCells, now)
      .lastInsertRowid;
    deleteOld.run(workspaceId);
    for (const row of preview.rows) {
      const gameId = insertGame.run(
        workspaceId,
        importId,
        row.row,
        row.playedOn,
        row.partner,
        row.side,
        row.result,
        now,
      ).lastInsertRowid;
      for (const cell of row.cells) {
        if (cell.state === "empty") continue;
        insertPick.run(gameId, cell.role, cell.state === "flagged" ? null : cell.championId, cell.raw);
      }
    }
  })();
  return { saved: preview.games, unresolvedCells };
}
