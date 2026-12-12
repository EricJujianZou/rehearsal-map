import { describe, expect, it } from "vitest";
import type { GameNumber, PlanBlock, Role, RolePool } from "@/lib/types";
import { ROLES } from "@/lib/types";
import { fixtureChampions } from "@/tests/api/fixtures/champions";
import { c9VsTl, cloud9, fixtureInfo } from "@/tests/api/fixtures/snapshot";
import { buildCoverage, type LikelyPick } from "./coverage";
import { solvePlan, type PlannerInput } from "./planner";

const allIds = fixtureChampions.champions.map((c) => c.id);

function pick(role: Role, championId: string, sumMilli: number, scrimGames = 0, maxMilli = sumMilli): LikelyPick {
  return { role, championId, forecastGames: [1 as GameNumber], sumMilli, maxMilli, scrimGames };
}

function input(picks: LikelyPick[], games: number[], pools: RolePool[] = cloud9.pools): PlannerInput {
  return { picks, pools, blocks: games.map((g, i) => ({ label: `Block ${i + 1}`, games: g })), allChampionIds: allIds };
}

const ids = (block: PlanBlock) => block.games.flatMap((g) => g.picks.map((p) => p.championId));
const at = (block: PlanBlock, game: number, role: Role) => block.games[game].picks.find((p) => p.role === role)!;

const mapPicks = () =>
  buildCoverage({
    workspaceId: "w_000000000000",
    team: cloud9,
    opponent: { slug: "team-liquid", name: "Team Liquid" },
    format: "bo5",
    forecast: c9VsTl,
    counts: new Map(),
    info: fixtureInfo,
  }).picks;

describe("solvePlan", () => {
  it("uses no champion twice in a block, in any game or role", () => {
    const plan = solvePlan(input(mapPicks(), [6, 3, 1]));
    for (const block of plan.blocks) {
      expect(new Set(ids(block)).size).toBe(ids(block).length);
      for (const game of block.games) expect(game.picks.map((p) => p.role)).toEqual([...ROLES]);
    }
    expect(plan.blocks.map((b) => [b.index, b.label, b.games.length, b.playedAt])).toEqual([
      [0, "Block 1", 6, null],
      [1, "Block 2", 3, null],
      [2, "Block 3", 1, null],
    ]);
  });

  it("gives a champion wanted in two roles to the higher priority, then by ROLES order", () => {
    const plan = solvePlan(input([pick("top", "Rumble", 400), pick("mid", "Rumble", 400), pick("mid", "Azir", 100)], [1]));
    expect(at(plan.blocks[0], 0, "top").championId).toBe("Rumble");
    expect(at(plan.blocks[0], 0, "mid").championId).toBe("Azir");

    const midFirst = solvePlan(input([pick("top", "Rumble", 300), pick("mid", "Rumble", 400)], [1]));
    expect(at(midFirst.blocks[0], 0, "mid")).toMatchObject({ championId: "Rumble", reason: "unrehearsed" });
    expect(at(midFirst.blocks[0], 0, "top").reason).toBe("comfort");
    expect(midFirst.leftOver).toEqual([{ role: "top", championId: "Rumble", p: 0.3 }]);
  });

  it("puts an unrehearsed pick before a thin pick of equal summed p", () => {
    // Aatrox sorts first by id, so only the status puts Sion first.
    const plan = solvePlan(input([pick("top", "Aatrox", 300, 1), pick("top", "Sion", 300, 0)], [2]));
    expect(at(plan.blocks[0], 0, "top")).toMatchObject({ championId: "Sion", reason: "unrehearsed" });
    expect(at(plan.blocks[0], 1, "top")).toMatchObject({ championId: "Aatrox", reason: "thin" });
  });

  it("halves the priority per projected scrim game and breaks equal priority on champion id", () => {
    // Thin 700 x 0.5 = 350 beats unrehearsed 300 x 1.
    const thinWins = solvePlan(input([pick("top", "Sion", 700, 1), pick("top", "Aatrox", 300)], [1]));
    expect(at(thinWins.blocks[0], 0, "top").championId).toBe("Sion");
    // Thin 600 x 0.5 = 300 ties unrehearsed 300 x 1; Aatrox wins on id.
    const tie = solvePlan(input([pick("top", "Sion", 300), pick("top", "Aatrox", 600, 1)], [1]));
    expect(at(tie.blocks[0], 0, "top").championId).toBe("Aatrox");
  });

  it("schedules a pick again in a later block until it reaches 3 scrim games", () => {
    const plan = solvePlan(input([pick("top", "Rumble", 500, 1, 340)], [2, 1, 1, 1]));
    // After 2 planned games Rumble is at 3 and stops being a target; it is still the top comfort pick.
    expect(plan.blocks.map((b) => [at(b, 0, "top").championId, at(b, 0, "top").reason])).toEqual([
      ["Rumble", "thin"],
      ["Rumble", "thin"],
      ["Rumble", "comfort"],
      ["Rumble", "comfort"],
    ]);
    expect(at(plan.blocks[0], 0, "top")).toEqual({ role: "top", championId: "Rumble", reason: "thin", p: 0.34, forecastGames: [1] });
    // The second game of block 1 cannot reuse Rumble and takes the next comfort pick.
    expect(at(plan.blocks[0], 1, "top")).toMatchObject({ championId: "KSante", reason: "comfort" });
    expect(plan.unrehearsedAfter).toBe(0);
  });

  it("fills roles with comfort picks from the pool, then from every champion by id", () => {
    const plan = solvePlan(input([pick("top", "Rumble", 500)], [1]));
    expect(plan.blocks[0].games[0].picks.map((p) => [p.role, p.championId, p.reason])).toEqual([
      ["top", "Rumble", "unrehearsed"],
      ["jungle", "Vi", "comfort"],
      ["mid", "Azir", "comfort"],
      ["bot", "Varus", "comfort"],
      ["support", "Rell", "comfort"],
    ]);
    expect(at(plan.blocks[0], 0, "mid")).toEqual({ role: "mid", championId: "Azir", reason: "comfort", p: 0, forecastGames: [] });

    const small = solvePlan({
      picks: [],
      pools: [{ role: "support", champions: [{ championId: "Rell", games: 5, wins: 3 }] }],
      blocks: [{ label: "A", games: 2 }],
      allChampionIds: ["Zed", "Ahri", "Braum", "Corki", "Draven", "Ezreal", "Rell", "Gnar", "Hwei", "Jinx"],
    });
    expect(small.blocks[0].games.map((g) => g.picks.map((p) => p.championId))).toEqual([
      ["Ahri", "Braum", "Corki", "Draven", "Rell"],
      ["Ezreal", "Gnar", "Hwei", "Jinx", "Zed"],
    ]);
  });

  it("lists picks still unrehearsed after the plan by p", () => {
    const plan = solvePlan(input(mapPicks(), [1]));
    expect(plan.unrehearsedAfter).toBe(34 - 5);
    expect(plan.leftOver).toHaveLength(29);
    const ps = plan.leftOver.map((l) => l.p);
    expect([...ps].sort((a, b) => b - a)).toEqual(ps);
    const planned = new Set(plan.blocks[0].games[0].picks.map((p) => `${p.role}|${p.championId}`));
    expect(plan.leftOver.some((l) => planned.has(`${l.role}|${l.championId}`))).toBe(false);
    // The first game takes the highest summed p in every role.
    expect(plan.blocks[0].games[0].picks.map((p) => p.championId)).toEqual(["Sion", "Nidalee", "Taliyah", "Kaisa", "Braum"]);
  });

  it("gives the same plan for the same input and does not change the input", () => {
    const a = input(mapPicks(), [3, 3, 2]);
    const before = JSON.stringify(a);
    const first = solvePlan(a);
    expect(JSON.stringify(a)).toBe(before);
    expect(solvePlan(input(mapPicks(), [3, 3, 2]))).toEqual(first);
  });
});
