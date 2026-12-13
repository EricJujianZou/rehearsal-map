import { describe, expect, it } from "vitest";
import type { Role, SeriesFormat } from "@/lib/types";
import { ROLES } from "@/lib/types";
import { c9VsTl, cloud9, fixtureInfo } from "@/tests/api/fixtures/snapshot";
import { buildCoverage, formatGames, milliToP2, statusFor, toMilli } from "./coverage";
import { countKey, type ScrimCounts } from "./scrims";

const counts = (entries: [Role, string, number, number?][]): ScrimCounts =>
  new Map(entries.map(([role, id, games, wins = 0]) => [countKey(role, id), { games, wins, losses: games - wins }]));

function build(format: SeriesFormat, scrims: ScrimCounts = new Map()) {
  return buildCoverage({
    workspaceId: "w_000000000000",
    team: cloud9,
    opponent: { slug: "team-liquid", name: "Team Liquid" },
    format,
    forecast: c9VsTl,
    counts: scrims,
    info: fixtureInfo,
  });
}

const cell = (map: ReturnType<typeof build>["map"], role: Role, game: number) =>
  map.cells.find((c) => c.role === role && c.game === game)!;

describe("statusFor", () => {
  it("gives none at 0, thin at 1 and 2, ready at 3 or more", () => {
    expect([0, 1, 2, 3, 7].map(statusFor)).toEqual(["none", "thin", "thin", "ready", "ready"]);
  });
});

describe("p in thousandths", () => {
  it("rounds half up to 2 decimals", () => {
    expect(toMilli(0.105)).toBe(105);
    expect(milliToP2(105)).toBe(0.11);
    expect(milliToP2(104)).toBe(0.1);
    expect(milliToP2(340)).toBe(0.34);
  });
});

describe("buildCoverage", () => {
  it("has 15 cells for bo3 and 25 for bo5, in ROLES order then game", () => {
    expect(formatGames("bo3")).toEqual([1, 2, 3]);
    const bo3 = build("bo3").map;
    const bo5 = build("bo5").map;
    expect(bo3.cells).toHaveLength(15);
    expect(bo5.cells).toHaveLength(25);
    expect(bo5.cells.slice(0, 6).map((c) => [c.role, c.game])).toEqual([
      ["top", 1], ["top", 2], ["top", 3], ["top", 4], ["top", 5], ["jungle", 1],
    ]);
    expect(new Set(bo5.cells.map((c) => c.role))).toEqual(new Set(ROLES));
  });

  it("keeps champions at p 0.1 or more, highest first, at most 4 per cell", () => {
    const { map } = build("bo5");
    expect(cell(map, "top", 1).champions.map((c) => c.championId)).toEqual(["Rumble", "KSante", "Gnar"]);
    // Five champions are at 0.1 or more; Rumble at 0.105 is the fifth and is cut.
    expect(cell(map, "top", 3).champions.map((c) => [c.championId, c.p])).toEqual([
      ["Gnar", 0.25], ["Sion", 0.22], ["Ornn", 0.12], ["KSante", 0.11],
    ]);
    // Exactly 0.1 is kept.
    expect(cell(map, "top", 4).champions.map((c) => c.championId)).toEqual(["Sion", "Ornn", "Aatrox"]);
  });

  it("joins scrim counts and official games per role and champion", () => {
    const { map } = build("bo5", counts([["top", "Rumble", 3, 2], ["top", "KSante", 2, 1], ["top", "Gnar", 1], ["mid", "Rumble", 9]]));
    const top1 = cell(map, "top", 1).champions;
    expect(top1[0]).toEqual({
      championId: "Rumble",
      p: 0.34,
      officialGames: 20,
      scrimGames: 3,
      scrimWins: 2,
      scrimLosses: 1,
      status: "ready",
    });
    expect(top1.map((c) => c.status)).toEqual(["ready", "thin", "thin"]);
    expect(cell(map, "top", 3).champions.find((c) => c.championId === "Sion")).toMatchObject({
      officialGames: 5,
      scrimGames: 0,
      status: "none",
    });
    // Scrim games in another role do not count.
    expect(cell(map, "mid", 1).champions.every((c) => c.scrimGames === 0)).toBe(true);
  });

  it("counts distinct (role, champion) pairs per status", () => {
    const empty = build("bo5").map;
    expect([empty.likelyPicks, empty.unrehearsed, empty.thin]).toEqual([34, 34, 0]);
    expect(build("bo3").map.likelyPicks).toBe(26);

    const { map } = build("bo5", counts([["top", "Rumble", 3], ["top", "KSante", 2], ["top", "Gnar", 1], ["jungle", "Vi", 4], ["mid", "Zed", 5]]));
    expect([map.likelyPicks, map.unrehearsed, map.thin]).toEqual([34, 30, 2]);
  });

  it("returns the map header from the team, forecast and snapshot", () => {
    const { map } = build("bo3");
    expect(map).toMatchObject({
      workspaceId: "w_000000000000",
      team: { slug: "cloud9", name: "Cloud9" },
      opponent: { slug: "team-liquid", name: "Team Liquid" },
      format: "bo3",
      threshold: 0.1,
      simulations: 4000,
      seed: 20270112,
      snapshot: fixtureInfo,
    });
    expect(map.players.map((p) => p.name)).toEqual(["Thanatos", "Blaber", "Loki", "Tactical", "Vulcan"]);
  });

  it("gives each likely pick its summed and highest p over the format games", () => {
    const rumble = build("bo5").picks.find((p) => p.role === "top" && p.championId === "Rumble")!;
    expect(rumble).toEqual({
      role: "top",
      championId: "Rumble",
      forecastGames: [1, 2],
      sumMilli: 340 + 200 + 105,
      maxMilli: 340,
      scrimGames: 0,
    });
    const sion = build("bo3").picks.find((p) => p.championId === "Sion")!;
    expect([sion.forecastGames, sion.sumMilli]).toEqual([[3], 50 + 90 + 220]);
  });
});
