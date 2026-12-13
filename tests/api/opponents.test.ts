import { describe, expect, it } from "vitest";
import type { OpponentsResponse } from "@/lib/types";
import { GET } from "@/app/api/opponents/route";
import { fixtureInfo } from "./fixtures/snapshot";
import { expectError, read, request, setupApi } from "./helpers";

setupApi();

const get = (query: string) => GET(request("GET", `/api/opponents${query}`));

describe("GET /api/opponents", () => {
  it("lists the opponents the team has forecasts against, by series against us then last played", async () => {
    const { status, body } = await read<OpponentsResponse>(await get("?team=cloud9"));
    expect(status).toBe(200);
    expect(body.team).toEqual({ slug: "cloud9", name: "Cloud9" });
    expect(body.snapshot).toEqual(fixtureInfo);
    // Both have 6 series against Cloud9; FlyQuest played last.
    expect(body.opponents).toEqual([
      { team: { slug: "flyquest", name: "FlyQuest" }, games: 95, series: 38, lastPlayed: "2026-11-02", seriesVsUs: 6 },
      { team: { slug: "team-liquid", name: "Team Liquid" }, games: 108, series: 41, lastPlayed: "2026-10-30", seriesVsUs: 6 },
    ]);
  });

  it("counts head-to-head series in both directions", async () => {
    const { body } = await read<OpponentsResponse>(await get("?team=team-liquid"));
    expect(body.opponents.map((o) => [o.team.slug, o.seriesVsUs])).toEqual([["cloud9", 6]]);
  });

  it("gives an empty list for a snapshot team without forecasts", async () => {
    const { status, body } = await read<OpponentsResponse>(await get("?team=flyquest"));
    expect(status).toBe(200);
    expect(body.opponents).toEqual([]);
  });

  it("answers 400 when team is missing or not a snapshot team", async () => {
    await expectError(get(""), 400, "bad_request");
    await expectError(get("?team="), 400, "bad_request");
    await expectError(get("?team=nope"), 400, "bad_request");
  });
});
