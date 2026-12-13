import { describe, expect, it } from "vitest";
import type { CoverageMap, WorkspaceResponse } from "@/lib/types";
import { GET } from "@/app/api/w/[workspaceId]/coverage/route";
import { GET as getWorkspace } from "@/app/api/w/[workspaceId]/route";
import { fixtureInfo } from "./fixtures/snapshot";
import { BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE, ctx, expectError, newWorkspace, read, request, saveSample, setupApi } from "./helpers";

setupApi();

const coverage = (workspaceId: string, query: string) =>
  GET(request("GET", `/api/w/${workspaceId}/coverage${query}`), ctx({ workspaceId }));

const cell = (map: CoverageMap, role: string, game: number) => map.cells.find((c) => c.role === role && c.game === game)!;

describe("GET /api/w/{workspaceId}/coverage", () => {
  it("returns the bo5 map by default, with every likely pick unrehearsed before any scrim", async () => {
    const id = (await newWorkspace()).workspace.id;
    const { status, body } = await read<CoverageMap>(await coverage(id, "?opponent=team-liquid"));
    expect(status).toBe(200);
    expect(body).toMatchObject({
      workspaceId: id,
      team: { slug: "cloud9", name: "Cloud9" },
      opponent: { slug: "team-liquid", name: "Team Liquid" },
      format: "bo5",
      threshold: 0.1,
      likelyPicks: 34,
      unrehearsed: 34,
      thin: 0,
      simulations: 4000,
      seed: 20270112,
      snapshot: fixtureInfo,
    });
    expect(body.cells).toHaveLength(25);
    expect(body.players).toHaveLength(5);
    expect(cell(body, "top", 3).champions.map((c) => c.championId)).toEqual(["Gnar", "Sion", "Ornn", "KSante"]);
  });

  it("returns 15 cells for bo3", async () => {
    const id = (await newWorkspace()).workspace.id;
    const { body } = await read<CoverageMap>(await coverage(id, "?opponent=team-liquid&format=bo3"));
    expect(body.cells).toHaveLength(15);
    expect(body.likelyPicks).toBe(26);
  });

  it("joins the saved scrim games per role and champion", async () => {
    const id = (await newWorkspace()).workspace.id;
    await saveSample(id);
    const { body } = await read<CoverageMap>(await coverage(id, "?opponent=team-liquid&format=bo5"));
    expect([body.likelyPicks, body.unrehearsed, body.thin]).toEqual([34, 17, 17]);
    expect(cell(body, "top", 1).champions.slice(0, 2)).toEqual([
      { championId: "Rumble", p: 0.34, officialGames: 20, scrimGames: 2, scrimWins: 2, scrimLosses: 0, status: "thin" },
      { championId: "KSante", p: 0.25, officialGames: 15, scrimGames: 2, scrimWins: 0, scrimLosses: 2, status: "thin" },
    ]);
    expect(cell(body, "jungle", 2).champions.find((c) => c.championId === "Sejuani")).toMatchObject({ scrimGames: 1, status: "thin" });
  });

  it("records the opponent as the workspace's last opponent", async () => {
    const id = (await newWorkspace()).workspace.id;
    await coverage(id, "?opponent=flyquest");
    const ws = await read<WorkspaceResponse>(await getWorkspace(request("GET", `/api/w/${id}`), ctx({ workspaceId: id })));
    expect(ws.body.workspace.lastOpponent).toEqual({ slug: "flyquest", name: "FlyQuest" });
    // A failed request leaves it alone.
    await coverage(id, "?opponent=nope");
    const again = await read<WorkspaceResponse>(await getWorkspace(request("GET", `/api/w/${id}`), ctx({ workspaceId: id })));
    expect(again.body.workspace.lastOpponent?.slug).toBe("flyquest");
  });

  it("answers 400 for a missing opponent or a bad format", async () => {
    const id = (await newWorkspace()).workspace.id;
    await expectError(coverage(id, ""), 400, "bad_request");
    await expectError(coverage(id, "?opponent="), 400, "bad_request");
    await expectError(coverage(id, "?opponent=team-liquid&format=bo7"), 400, "bad_request");
    await expectError(coverage(id, "?opponent=team-liquid&format="), 400, "bad_request");
  });

  it("answers 404 opponent_not_found when the snapshot has no forecast for the pair", async () => {
    const id = (await newWorkspace()).workspace.id;
    await expectError(coverage(id, "?opponent=nope"), 404, "opponent_not_found");
    await expectError(coverage(id, "?opponent=cloud9"), 404, "opponent_not_found");
    const tl = (await newWorkspace("team-liquid")).workspace.id;
    expect((await coverage(tl, "?opponent=cloud9")).status).toBe(200);
    await expectError(coverage(tl, "?opponent=flyquest"), 404, "opponent_not_found");
  });

  it("answers 404 workspace_not_found for a bad or unknown workspace id", async () => {
    for (const bad of [...BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE]) {
      await expectError(coverage(bad, "?opponent=team-liquid"), 404, "workspace_not_found");
    }
  });
});
