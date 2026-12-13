import { describe, expect, it } from "vitest";
import type { OpponentTendencies } from "@/lib/types";
import { GET } from "@/app/api/opponents/[slug]/tendencies/route";
import { fixtureInfo, fixtureSnapshot } from "./fixtures/snapshot";
import { ctx, expectError, read, request, setupApi } from "./helpers";

setupApi();

const get = (slug: string) => GET(request("GET", `/api/opponents/${slug}/tendencies`), ctx({ slug }));

describe("GET /api/opponents/{slug}/tendencies", () => {
  it("returns the team's tendencies with the snapshot info", async () => {
    const { status, body } = await read<OpponentTendencies>(await get("team-liquid"));
    expect(status).toBe(200);
    expect(body).toEqual({ ...fixtureSnapshot.tendencies[0], snapshot: fixtureInfo });
    expect(body.byGame.map((g) => g.game)).toEqual([1, 5]);
  });

  it("answers 404 opponent_not_found for a team without tendencies", async () => {
    await expectError(get("cloud9"), 404, "opponent_not_found");
    await expectError(get("nope"), 404, "opponent_not_found");
  });
});
