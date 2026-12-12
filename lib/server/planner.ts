// Plan solver (ARCH planner rules 1-7). No randomness: the same input gives the same plan.
import type { LeftOverPick, PlanBlock, PlanBlockInput, PlannedGame, PlannedPick, Role, RolePool } from "@/lib/types";
import { READY_SCRIM_GAMES, ROLES } from "@/lib/types";
import { milliToP2, type LikelyPick } from "./coverage";
import { compareIds } from "./import/resolve";

export interface PlannerInput {
  /** Likely picks of the coverage map for the plan's format. */
  picks: LikelyPick[];
  /** Official pools of the workspace team's players, for comfort picks. */
  pools: RolePool[];
  blocks: PlanBlockInput[];
  /** Every champion id; the last resort for a comfort pick when a player's pool is used up. */
  allChampionIds: string[];
}

export interface PlannerOutput {
  /** Blocks with every playedAt null. */
  blocks: PlanBlock[];
  unrehearsedAfter: number;
  leftOver: LeftOverPick[];
}

/** Priority factor at 0, 1 and 2 projected scrim games (1, 0.5, 0.25), in quarters so it stays an integer. */
const FACTOR_QUARTERS = [4, 2, 1];

interface Target extends LikelyPick {
  projected: number;
}

const roleOrder = (r: Role) => ROLES.indexOf(r);

/** Priority of a target's next scrim game: summed p x factor, in thousandths x quarters. */
function priority(t: Target): number {
  return t.sumMilli * FACTOR_QUARTERS[t.projected];
}

export function solvePlan(input: PlannerInput): PlannerOutput {
  const targets: Target[] = input.picks
    .filter((p) => p.scrimGames < READY_SCRIM_GAMES)
    .map((p) => ({ ...p, forecastGames: [...p.forecastGames], projected: p.scrimGames }));
  const targetsOf = new Map<Role, Target[]>(ROLES.map((r) => [r, targets.filter((t) => t.role === r)]));

  const comfortOf = new Map<Role, string[]>(
    ROLES.map((role) => {
      const pool = input.pools.find((p) => p.role === role)?.champions ?? [];
      const order = [...pool].sort((a, b) => b.games - a.games || compareIds(a.championId, b.championId));
      return [role, order.map((c) => c.championId)];
    }),
  );
  const fallback = [...input.allChampionIds].sort(compareIds);

  const bestTarget = (role: Role, used: Set<string>): Target | undefined => {
    let best: Target | undefined;
    for (const t of targetsOf.get(role)!) {
      if (t.projected >= READY_SCRIM_GAMES || used.has(t.championId)) continue;
      if (!best) {
        best = t;
        continue;
      }
      const d = priority(t) - priority(best);
      if (d > 0 || (d === 0 && compareIds(t.championId, best.championId) < 0)) best = t;
    }
    return best;
  };

  const blocks: PlanBlock[] = input.blocks.map((block, blockIndex) => {
    // Fearless inside a block: a champion is used at most once, in any role.
    const used = new Set<string>();
    const games: PlannedGame[] = [];
    for (let gameIndex = 0; gameIndex < block.games; gameIndex++) {
      const chosen = new Map<Role, PlannedPick>();
      let open: Role[] = [...ROLES];
      // Roles pick in order of their best available priority, highest first; ties go to the
      // champion id, then ROLES order.
      for (;;) {
        let pick: { role: Role; target: Target } | undefined;
        for (const role of open) {
          const t = bestTarget(role, used);
          if (!t) continue;
          if (!pick) {
            pick = { role, target: t };
            continue;
          }
          const d = priority(t) - priority(pick.target);
          const byId = compareIds(t.championId, pick.target.championId);
          if (d > 0 || (d === 0 && (byId < 0 || (byId === 0 && roleOrder(role) < roleOrder(pick.role))))) {
            pick = { role, target: t };
          }
        }
        if (!pick) break;
        const t = pick.target;
        chosen.set(pick.role, {
          role: pick.role,
          championId: t.championId,
          reason: t.projected === 0 ? "unrehearsed" : "thin",
          p: milliToP2(t.maxMilli),
          forecastGames: [...t.forecastGames],
        });
        t.projected += 1;
        used.add(t.championId);
        open = open.filter((r) => r !== pick.role);
      }
      // Roles with no target left take the most-played champion of the player's pool not used in
      // the block. Comfort picks do not change projected counts.
      for (const role of open) {
        const championId = comfortOf.get(role)!.find((c) => !used.has(c)) ?? fallback.find((c) => !used.has(c));
        if (!championId) throw new Error(`No champion left for a comfort pick in ${role}`);
        used.add(championId);
        chosen.set(role, { role, championId, reason: "comfort", p: 0, forecastGames: [] });
      }
      games.push({ index: gameIndex, picks: ROLES.map((r) => chosen.get(r)!) });
    }
    return { index: blockIndex, label: block.label, games, playedAt: null };
  });

  const left = targets
    .filter((t) => t.projected === 0)
    .sort((a, b) => b.maxMilli - a.maxMilli || compareIds(a.championId, b.championId) || roleOrder(a.role) - roleOrder(b.role));
  return {
    blocks,
    unrehearsedAfter: left.length,
    leftOver: left.map((t) => ({ role: t.role, championId: t.championId, p: milliToP2(t.maxMilli) })),
  };
}
