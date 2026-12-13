// Plans: solve and store a plan, load it with playedAt merged in, mark a block played.
import type { GameResult, Plan, PlanBlockInput, SeriesFormat } from "@/lib/types";
import { workspaceCoverage } from "./coverage";
import { getDb } from "./db";
import { HttpError } from "./http";
import { nowIso, randomId, todayUtc } from "./ids";
import { solvePlan } from "./planner";
import { championIds } from "./snapshot";

/** Solves a plan from the workspace's current coverage, stores it and makes it the latest plan. */
export function createPlan(args: {
  workspaceId: string;
  teamSlug: string;
  opponentSlug: string;
  format: SeriesFormat;
  blocks: PlanBlockInput[];
}): Plan {
  const { map, picks, team } = workspaceCoverage(args.workspaceId, args.teamSlug, args.opponentSlug, args.format);
  const solved = solvePlan({ picks, pools: team.pools, blocks: args.blocks, allChampionIds: championIds() });
  const plan: Plan = {
    id: randomId("p_"),
    workspaceId: args.workspaceId,
    opponent: map.opponent,
    format: args.format,
    createdAt: nowIso(),
    blocks: solved.blocks,
    unrehearsedBefore: map.unrehearsed,
    unrehearsedAfter: solved.unrehearsedAfter,
    leftOver: solved.leftOver,
  };

  const db = getDb();
  const insertPlan = db.prepare(
    "INSERT INTO plans (id, workspace_id, opponent_slug, format, body_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const insertBlock = db.prepare(
    "INSERT INTO plan_blocks (plan_id, block_index, label, games, played_at) VALUES (?, ?, ?, ?, NULL)",
  );
  const setLatest = db.prepare("UPDATE workspaces SET latest_plan_id = ? WHERE id = ?");
  db.transaction(() => {
    insertPlan.run(plan.id, plan.workspaceId, args.opponentSlug, plan.format, JSON.stringify(plan), plan.createdAt);
    for (const b of plan.blocks) insertBlock.run(plan.id, b.index, b.label, b.games.length);
    setLatest.run(plan.id, plan.workspaceId);
  })();
  return plan;
}

/** The plan as created, with playedAt from plan_blocks. undefined when the workspace has no such plan. */
export function loadPlan(workspaceId: string, planId: string): Plan | undefined {
  const db = getDb();
  const row = db.prepare("SELECT body_json FROM plans WHERE id = ? AND workspace_id = ?").get(planId, workspaceId) as
    | { body_json: string }
    | undefined;
  if (!row) return undefined;
  const plan = JSON.parse(row.body_json) as Plan;
  const played = db.prepare("SELECT block_index, played_at FROM plan_blocks WHERE plan_id = ?").all(planId) as {
    block_index: number;
    played_at: string | null;
  }[];
  const playedAt = new Map(played.map((b) => [b.block_index, b.played_at] as const));
  for (const b of plan.blocks) b.playedAt = playedAt.get(b.index) ?? null;
  return plan;
}

/**
 * Marks a block played: one `plan` scrim game per planned game with its five picks, played_on the
 * server date, result from `results`. Returns the plan with playedAt merged in.
 */
export function markBlockPlayed(
  workspaceId: string,
  planId: string,
  blockIndex: number,
  results: (GameResult | null)[],
): Plan {
  const plan = loadPlan(workspaceId, planId);
  if (!plan) throw new HttpError(404, "plan_not_found", `No plan ${planId}`);
  const block = plan.blocks.find((b) => b.index === blockIndex);
  if (!block) throw new HttpError(404, "block_not_found", `Plan ${planId} has no block ${blockIndex}`);
  if (results.length !== block.games.length) {
    throw new HttpError(
      400,
      "bad_request",
      `results has ${results.length} entries; block ${blockIndex} has ${block.games.length} games`,
    );
  }
  if (block.playedAt) throw new HttpError(409, "block_already_played", `Block ${blockIndex} was played at ${block.playedAt}`);

  const db = getDb();
  const now = nowIso();
  const today = todayUtc();
  const markPlayed = db.prepare(
    "UPDATE plan_blocks SET played_at = ? WHERE plan_id = ? AND block_index = ? AND played_at IS NULL",
  );
  const insertGame = db.prepare(
    `INSERT INTO scrim_games (workspace_id, source, plan_id, block_index, played_on, result, created_at)
     VALUES (?, 'plan', ?, ?, ?, ?, ?)`,
  );
  const insertPick = db.prepare("INSERT INTO scrim_picks (scrim_game_id, role, champion_id, raw) VALUES (?, ?, ?, ?)");
  db.transaction(() => {
    if (markPlayed.run(now, planId, blockIndex).changes !== 1) {
      throw new HttpError(409, "block_already_played", `Block ${blockIndex} was already played`);
    }
    block.games.forEach((game, i) => {
      const gameId = insertGame.run(workspaceId, planId, blockIndex, today, results[i], now).lastInsertRowid;
      for (const pick of game.picks) insertPick.run(gameId, pick.role, pick.championId, pick.championId);
    });
  })();
  block.playedAt = now;
  return plan;
}
