// The committed engine output loads and has the shape the server relies on.
import { beforeAll, describe, expect, it } from "vitest";
import { ROLES } from "@/lib/types";
import { getChampionsFile, getForecast, getSnapshot, getTeam, getTendencies, headToHeadSeries, setSnapshotData } from "./snapshot";

beforeAll(() => setSnapshotData(null));

describe("committed data/pro/snapshot.json", () => {
  it("loads, and every forecast pair has 5 roles x 5 games", () => {
    const s = getSnapshot();
    expect(s.forecasts.length).toBeGreaterThan(0);
    for (const f of s.forecasts) {
      expect(f.roles.map((r) => r.role)).toEqual([...ROLES]);
      for (const r of f.roles) expect(r.games.map((g) => g.game)).toEqual([1, 2, 3, 4, 5]);
      expect(f.simulations).toBe(4000);
    }
  });

  it("has the demo pair: Cloud9 against Team Liquid", () => {
    const c9 = getTeam("cloud9");
    expect(c9?.team.name).toBe("Cloud9");
    expect(c9?.players.map((p) => p.role)).toEqual([...ROLES]);
    expect(getForecast("cloud9", "team-liquid")).toBeDefined();
    expect(getTendencies("team-liquid")?.byGame.length).toBeGreaterThan(0);
    expect(headToHeadSeries("cloud9", "team-liquid")).toBeGreaterThan(0);
  });

  it("names a champion in champions.json for every forecast champion", () => {
    const ids = new Set(getChampionsFile().champions.map((c) => c.id));
    for (const f of getSnapshot().forecasts) {
      for (const r of f.roles) for (const g of r.games) for (const c of g.champions) expect(ids.has(c.championId)).toBe(true);
    }
  });
});
