import { describe, expect, it } from "vitest";
import type { Plan, WorkspaceResponse } from "@/lib/types";
import { ROLES } from "@/lib/types";
import { POST } from "@/app/api/w/[workspaceId]/plans/route";
import { GET as getWorkspace } from "@/app/api/w/[workspaceId]/route";
import { BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE, ctx, expectError, newWorkspace, read, request, saveSample, setupApi } from "./helpers";

setupApi();

const plan = (workspaceId: string, body: unknown) =>
  POST(request("POST", `/api/w/${workspaceId}/plans`, body), ctx({ workspaceId }));

const threeBlocks = {
  opponentSlug: "team-liquid",
  format: "bo5",
  blocks: [
    { label: "Tue", games: 3 },
    { label: "Wed", games: 3 },
    { label: "Thu", games: 3 },
  ],
};

describe("POST /api/w/{workspaceId}/plans", () => {
  it("creates a plan, stores it as the latest plan and returns 201", async () => {
    const id = (await newWorkspace()).workspace.id;
    await saveSample(id);
    const { status, body } = await read<Plan>(await plan(id, threeBlocks));
    expect(status).toBe(201);
    expect(body.id).toMatch(/^p_[a-z0-9]{12}$/);
    expect(body).toMatchObject({
      workspaceId: id,
      opponent: { slug: "team-liquid", name: "Team Liquid" },
      format: "bo5",
      unrehearsedBefore: 17,
    });
    expect(body.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(body.blocks.map((b) => [b.index, b.label, b.games.length, b.playedAt])).toEqual([
      [0, "Tue", 3, null],
      [1, "Wed", 3, null],
      [2, "Thu", 3, null],
    ]);
    for (const block of body.blocks) {
      const ids = block.games.flatMap((g) => g.picks.map((p) => p.championId));
      expect(new Set(ids).size).toBe(15);
      for (const [i, game] of block.games.entries()) {
        expect(game.index).toBe(i);
        expect(game.picks.map((p) => p.role)).toEqual([...ROLES]);
      }
    }
    expect(body.unrehearsedAfter).toBe(body.leftOver.length);
    expect(body.unrehearsedAfter).toBeLessThan(body.unrehearsedBefore);
    // The first game goes to the highest-priority targets: Sion top is unrehearsed with the largest summed p.
    expect(body.blocks[0].games[0].picks[0]).toMatchObject({ role: "top", championId: "Sion", reason: "unrehearsed", p: 0.22 });

    const ws = await read<WorkspaceResponse>(await getWorkspace(request("GET", `/api/w/${id}`), ctx({ workspaceId: id })));
    expect(ws.body.workspace.latestPlanId).toBe(body.id);
    expect(ws.body.latestPlan).toEqual(body);
  });

  it("gives the same plan for the same scrims and request", async () => {
    const a = (await newWorkspace()).workspace.id;
    const b = (await newWorkspace()).workspace.id;
    await saveSample(a);
    await saveSample(b);
    const pa = (await read<Plan>(await plan(a, threeBlocks))).body;
    const pb = (await read<Plan>(await plan(b, threeBlocks))).body;
    expect(pb.blocks).toEqual(pa.blocks);
    expect(pb.leftOver).toEqual(pa.leftOver);
  });

  it("trims labels and accepts 7 blocks of 6 games", async () => {
    const id = (await newWorkspace()).workspace.id;
    const blocks = Array.from({ length: 7 }, (_, i) => ({ label: ` Day ${i + 1} `, games: 6 }));
    const { status, body } = await read<Plan>(await plan(id, { opponentSlug: "team-liquid", format: "bo3", blocks }));
    expect(status).toBe(201);
    expect(body.blocks.map((b) => b.label)).toEqual(blocks.map((b) => b.label.trim()));
    expect(body.unrehearsedAfter).toBe(0);
  });

  it("answers 400 for bad blocks, repeated labels or a bad format", async () => {
    const id = (await newWorkspace()).workspace.id;
    const bad = (patch: Record<string, unknown>) => expectError(plan(id, { ...threeBlocks, ...patch }), 400, "bad_request");
    await bad({ blocks: [] });
    await bad({ blocks: Array.from({ length: 8 }, (_, i) => ({ label: `B${i}`, games: 1 })) });
    await bad({ blocks: [{ label: "A", games: 0 }] });
    await bad({ blocks: [{ label: "A", games: 7 }] });
    await bad({ blocks: [{ label: "A", games: 1.5 }] });
    await bad({ blocks: [{ label: "A", games: "3" }] });
    await bad({ blocks: [{ label: "A", games: 2 }, { label: " A ", games: 2 }] });
    await bad({ blocks: [{ label: "", games: 2 }] });
    await bad({ blocks: [{ games: 2 }] });
    await bad({ blocks: "three" });
    await bad({ format: "bo7" });
    await bad({ format: undefined });
    await bad({ opponentSlug: undefined });
    await bad({ opponentSlug: "" });
    await expectError(plan(id, "{"), 400, "bad_request");
    const ws = await read<WorkspaceResponse>(await getWorkspace(request("GET", `/api/w/${id}`), ctx({ workspaceId: id })));
    expect(ws.body.workspace.latestPlanId).toBeNull();
  });

  it("answers 404 opponent_not_found without a forecast for the pair", async () => {
    const id = (await newWorkspace()).workspace.id;
    await expectError(plan(id, { ...threeBlocks, opponentSlug: "nope" }), 404, "opponent_not_found");
  });

  it("answers 404 workspace_not_found for a bad or unknown workspace id", async () => {
    for (const bad of [...BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE]) {
      await expectError(plan(bad, threeBlocks), 404, "workspace_not_found");
    }
  });
});
