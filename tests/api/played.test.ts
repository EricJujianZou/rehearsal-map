import { beforeEach, describe, expect, it } from "vitest";
import type { CoverageMap, MarkPlayedResponse, Plan, WorkspaceResponse } from "@/lib/types";
import { GET as getCoverage } from "@/app/api/w/[workspaceId]/coverage/route";
import { POST } from "@/app/api/w/[workspaceId]/plans/[planId]/blocks/[blockIndex]/played/route";
import { POST as createPlan } from "@/app/api/w/[workspaceId]/plans/route";
import { GET as getWorkspace } from "@/app/api/w/[workspaceId]/route";
import { getDb } from "@/lib/server/db";
import { BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE, ctx, expectError, newWorkspace, read, request, saveSample, setupApi } from "./helpers";

setupApi();

let id = "";
let plan: Plan;

beforeEach(async () => {
  id = (await newWorkspace()).workspace.id;
  await saveSample(id);
  const res = await createPlan(
    request("POST", `/api/w/${id}/plans`, {
      opponentSlug: "team-liquid",
      format: "bo5",
      blocks: [
        { label: "Tue", games: 3 },
        { label: "Wed", games: 2 },
      ],
    }),
    ctx({ workspaceId: id }),
  );
  plan = (await res.json()) as Plan;
});

const played = (blockIndex: string, body: unknown, workspaceId = id, planId = plan.id) =>
  POST(request("POST", `/api/w/${workspaceId}/plans/${planId}/blocks/${blockIndex}/played`, body), ctx({ workspaceId, planId, blockIndex }));

const workspace = async (workspaceId = id) =>
  (await read<WorkspaceResponse>(await getWorkspace(request("GET", `/api/w/${workspaceId}`), ctx({ workspaceId })))).body;

describe("POST /api/w/{workspaceId}/plans/{planId}/blocks/{blockIndex}/played", () => {
  it("saves the block's games as scrim games and returns the plan and the new coverage", async () => {
    const before = (
      await read<CoverageMap>(await getCoverage(request("GET", `/api/w/${id}/coverage?opponent=team-liquid`), ctx({ workspaceId: id })))
    ).body;
    const { status, body } = await read<MarkPlayedResponse>(await played("0", { results: ["win", "loss", null] }));
    expect(status).toBe(200);
    expect(body.plan.id).toBe(plan.id);
    expect(body.plan.blocks[0].playedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(body.plan.blocks[1].playedAt).toBeNull();
    expect(body.coverage).toMatchObject({ workspaceId: id, opponent: { slug: "team-liquid" }, format: "bo5" });
    expect(body.coverage.unrehearsed).toBeLessThan(before.unrehearsed);

    const ws = await workspace();
    expect(ws.workspace.scrimGames).toBe(5 + 3);
    expect(ws.latestPlan?.blocks[0].playedAt).toBe(body.plan.blocks[0].playedAt);

    const games = getDb()
      .prepare("SELECT id, result, plan_id, block_index FROM scrim_games WHERE workspace_id = ? AND source = 'plan' ORDER BY id")
      .all(id) as { id: number; result: string | null; plan_id: string; block_index: number }[];
    expect(games.map((g) => [g.result, g.plan_id, g.block_index])).toEqual([
      ["win", plan.id, 0],
      ["loss", plan.id, 0],
      [null, plan.id, 0],
    ]);
    const firstPicks = getDb().prepare("SELECT role, champion_id FROM scrim_picks WHERE scrim_game_id = ?").all(games[0].id) as {
      role: string;
      champion_id: string;
    }[];
    expect(new Map(firstPicks.map((p) => [p.role, p.champion_id]))).toEqual(
      new Map(plan.blocks[0].games[0].picks.map((p) => [p.role, p.championId])),
    );
  });

  it("keeps played plan games when the sheet is pasted again", async () => {
    await played("0", { results: [null, null, null] });
    await saveSample(id);
    expect((await workspace()).workspace.scrimGames).toBe(5 + 3);
  });

  it("answers 409 block_already_played the second time", async () => {
    expect((await played("1", { results: ["win", "win"] })).status).toBe(200);
    await expectError(played("1", { results: ["win", "win"] }), 409, "block_already_played");
    expect((await workspace()).workspace.scrimGames).toBe(5 + 2);
  });

  it("answers 400 when results do not match the block or blockIndex is not an integer", async () => {
    await expectError(played("0", { results: ["win", "loss"] }), 400, "bad_request");
    await expectError(played("0", { results: [] }), 400, "bad_request");
    await expectError(played("0", { results: ["win", "draw", null] }), 400, "bad_request");
    await expectError(played("0", { results: "win" }), 400, "bad_request");
    await expectError(played("0", {}), 400, "bad_request");
    await expectError(played("0", "{"), 400, "bad_request");
    await expectError(played("x", { results: ["win", "win", "win"] }), 400, "bad_request");
    await expectError(played("1.5", { results: ["win", "win"] }), 400, "bad_request");
    expect((await workspace()).workspace.scrimGames).toBe(5);
  });

  it("answers 404 for an unknown plan or block, or a plan of another workspace", async () => {
    await expectError(played("2", { results: [] }), 404, "block_not_found");
    await expectError(played("-1", { results: [] }), 404, "block_not_found");
    await expectError(played("0", { results: [null, null, null] }, id, "p_zzzzzzzzzzzz"), 404, "plan_not_found");
    const other = (await newWorkspace()).workspace.id;
    await expectError(played("0", { results: [null, null, null] }, other), 404, "plan_not_found");
  });

  it("answers 404 workspace_not_found for a bad or unknown workspace id", async () => {
    for (const bad of [...BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE]) {
      await expectError(played("0", { results: [null, null, null] }, bad), 404, "workspace_not_found");
    }
  });
});
