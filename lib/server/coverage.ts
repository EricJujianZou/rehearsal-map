// The Rehearsal Map: the snapshot forecast for (workspace team, opponent) joined with the workspace's
// scrim counts. Thresholds and ordering use the snapshot's 3-decimal p, held as integer thousandths so
// equal values compare equal; the response rounds p to 2 decimals.
import type {
  ChampionCell,
  CoverageCell,
  CoverageMap,
  GameNumber,
  RehearsalStatus,
  Role,
  SeriesFormat,
  SnapshotForecast,
  SnapshotInfo,
  SnapshotTeam,
  TeamRef,
} from "@/lib/types";
import { LIKELY_PICK_THRESHOLD, MAX_CHAMPIONS_PER_CELL, READY_SCRIM_GAMES, ROLES } from "@/lib/types";
import { HttpError } from "./http";
import { compareIds } from "./import/resolve";
import { countKey, scrimCounts, type ScrimCounts } from "./scrims";
import { getForecast, getSnapshot, getTeam, officialGames, teamRef } from "./snapshot";

export function formatGames(format: SeriesFormat): GameNumber[] {
  return format === "bo3" ? [1, 2, 3] : [1, 2, 3, 4, 5];
}

export function statusFor(scrimGames: number): RehearsalStatus {
  if (scrimGames <= 0) return "none";
  return scrimGames >= READY_SCRIM_GAMES ? "ready" : "thin";
}

/** p in integer thousandths. */
export const toMilli = (p: number) => Math.round(p * 1000);
/** Thousandths to a 2-decimal p, half up: 105 gives 0.11. */
export const milliToP2 = (m: number) => Math.round(m / 10) / 100;

const THRESHOLD_MILLI = toMilli(LIKELY_PICK_THRESHOLD);

/** A (role, champion) pair that appears in at least one cell of the map. */
export interface LikelyPick {
  role: Role;
  championId: string;
  /** Game numbers whose cell holds this pick. */
  forecastGames: GameNumber[];
  /** Sum of the forecast p over every game of the format, in thousandths. */
  sumMilli: number;
  /** Highest forecast p in any game of the format, in thousandths. */
  maxMilli: number;
  scrimGames: number;
}

export interface CoverageInput {
  workspaceId: string;
  team: SnapshotTeam;
  opponent: TeamRef;
  format: SeriesFormat;
  forecast: SnapshotForecast;
  counts: ScrimCounts;
  info: SnapshotInfo;
}

export interface CoverageResult {
  map: CoverageMap;
  /** Likely picks in ROLES order, then first appearance. */
  picks: LikelyPick[];
}

export function buildCoverage(input: CoverageInput): CoverageResult {
  const games = formatGames(input.format);
  const cells: CoverageCell[] = [];
  const picks: LikelyPick[] = [];

  for (const role of ROLES) {
    const forecastRole = input.forecast.roles.find((r) => r.role === role);
    const pByGame = new Map<GameNumber, Map<string, number>>();
    for (const game of games) {
      const entry = forecastRole?.games.find((g) => g.game === game);
      pByGame.set(game, new Map((entry?.champions ?? []).map((c) => [c.championId, toMilli(c.p)] as const)));
    }
    const rolePicks = new Map<string, LikelyPick>();

    for (const game of games) {
      const kept = [...pByGame.get(game)!.entries()]
        .filter(([, m]) => m >= THRESHOLD_MILLI)
        .sort((a, b) => b[1] - a[1] || compareIds(a[0], b[0]))
        .slice(0, MAX_CHAMPIONS_PER_CELL);
      const champions: ChampionCell[] = kept.map(([championId, m]) => {
        const count = input.counts.get(countKey(role, championId)) ?? { games: 0, wins: 0, losses: 0 };
        let pick = rolePicks.get(championId);
        if (!pick) {
          let sumMilli = 0;
          let maxMilli = 0;
          for (const g of games) {
            const v = pByGame.get(g)!.get(championId) ?? 0;
            sumMilli += v;
            maxMilli = Math.max(maxMilli, v);
          }
          pick = { role, championId, forecastGames: [], sumMilli, maxMilli, scrimGames: count.games };
          rolePicks.set(championId, pick);
          picks.push(pick);
        }
        pick.forecastGames.push(game);
        return {
          championId,
          p: milliToP2(m),
          officialGames: officialGames(input.team, role, championId),
          scrimGames: count.games,
          scrimWins: count.wins,
          scrimLosses: count.losses,
          status: statusFor(count.games),
        };
      });
      cells.push({ role, game, champions });
    }
  }

  const map: CoverageMap = {
    workspaceId: input.workspaceId,
    team: input.team.team,
    opponent: input.opponent,
    format: input.format,
    players: input.team.players,
    threshold: LIKELY_PICK_THRESHOLD,
    likelyPicks: picks.length,
    unrehearsed: picks.filter((p) => statusFor(p.scrimGames) === "none").length,
    thin: picks.filter((p) => statusFor(p.scrimGames) === "thin").length,
    cells,
    simulations: input.forecast.simulations,
    seed: input.forecast.seed,
    snapshot: input.info,
  };
  return { map, picks };
}

/** Coverage for a workspace from the snapshot and SQLite. 404 opponent_not_found without a forecast. */
export function workspaceCoverage(
  workspaceId: string,
  teamSlug: string,
  opponentSlug: string,
  format: SeriesFormat,
): CoverageResult & { team: SnapshotTeam } {
  const forecast = getForecast(teamSlug, opponentSlug);
  const team = getTeam(teamSlug);
  if (!forecast || !team) {
    throw new HttpError(404, "opponent_not_found", `No forecast for ${teamSlug} against ${opponentSlug}`);
  }
  const result = buildCoverage({
    workspaceId,
    team,
    opponent: teamRef(opponentSlug),
    format,
    forecast,
    counts: scrimCounts(workspaceId),
    info: getSnapshot().info,
  });
  return { ...result, team };
}
