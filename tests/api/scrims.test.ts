import { describe, expect, it } from "vitest";
import type { SaveScrimsResponse } from "@/lib/types";
import { POST } from "@/app/api/w/[workspaceId]/scrims/route";
import { getDb } from "@/lib/server/db";
import { fixtureSampleFixes, fixtureSampleSheet } from "./fixtures/sample";
import { BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE, ctx, expectError, newWorkspace, read, request, setupApi } from "./helpers";

setupApi();

const save = (workspaceId: string, body: unknown) =>
  POST(request("POST", `/api/w/${workspaceId}/scrims`, body), ctx({ workspaceId }));

const picks = (workspaceId: string) =>
  getDb()
    .prepare(
      `SELECT g.sheet_row AS line, p.role, p.champion_id, p.raw
       FROM scrim_picks p JOIN scrim_games g ON g.id = p.scrim_game_id WHERE g.workspace_id = ? ORDER BY g.sheet_row, p.role`,
    )
    .all(workspaceId) as { line: number; role: string; champion_id: string | null; raw: string }[];

describe("POST /api/w/{workspaceId}/scrims", () => {
  it("saves every game; flagged cells are kept without a champion and counted", async () => {
    const id = (await newWorkspace()).workspace.id;
    const { status, body } = await read<SaveScrimsResponse>(await save(id, { text: fixtureSampleSheet, fixes: [] }));
    expect(status).toBe(201);
    expect(body.saved).toBe(5);
    expect(body.unresolvedCells).toBe(3);
    expect(body.workspace).toMatchObject({ id, scrimGames: 5, unresolvedCells: 3 });

    const rows = picks(id);
    expect(rows).toHaveLength(25);
    expect(rows.filter((r) => r.champion_id === null).map((r) => [r.line, r.role, r.raw])).toEqual([
      [3, "jungle", "Sejuanni"],
      [3, "support", "Naut/Rell"],
      [7, "mid", "Kas"],
    ]);
    const game = getDb()
      .prepare("SELECT played_on, partner, side, result, source FROM scrim_games WHERE workspace_id = ? AND sheet_row = 2")
      .get(id);
    // The year comes from the server date, so only the month and day are fixed here.
    expect(game).toEqual({ played_on: expect.stringMatching(/^\d{4}-12-14$/), partner: "FlyQuest", side: "blue", result: "win", source: "import" });
  });

  it("replaces the earlier import and keeps the pasted text and fixes", async () => {
    const id = (await newWorkspace()).workspace.id;
    await save(id, { text: fixtureSampleSheet, fixes: [] });
    const { body } = await read<SaveScrimsResponse>(await save(id, { text: fixtureSampleSheet, fixes: fixtureSampleFixes }));
    expect(body).toMatchObject({ saved: 5, unresolvedCells: 0, workspace: { scrimGames: 5, unresolvedCells: 0 } });
    expect(picks(id).find((r) => r.line === 3 && r.role === "jungle")).toMatchObject({ champion_id: "Sejuani", raw: "Sejuanni" });
    const imports = getDb().prepare("SELECT raw_text, fixes_json FROM imports WHERE workspace_id = ?").all(id) as {
      raw_text: string;
      fixes_json: string;
    }[];
    expect(imports.at(-1)!.raw_text).toBe(fixtureSampleSheet);
    expect(JSON.parse(imports.at(-1)!.fixes_json)).toEqual(fixtureSampleFixes);
  });

  it("does not store empty cells", async () => {
    const id = (await newWorkspace()).workspace.id;
    const text = "Top\tJungle\tMid\tADC\tSupport\nRumble\t-\tAzir\t\tRell\nGnar\tVi\tx\tVarus\tRell";
    const { body } = await read<SaveScrimsResponse>(await save(id, { text, fixes: [] }));
    expect(body).toMatchObject({ saved: 2, unresolvedCells: 0 });
    // Ordered by line, then role name.
    expect(picks(id).map((r) => `${r.line}:${r.role}:${r.champion_id}`)).toEqual([
      "2:mid:Azir", "2:support:Rell", "2:top:Rumble",
      "3:bot:Varus", "3:jungle:Vi", "3:support:Rell", "3:top:Gnar",
    ]);
  });

  it("answers 400 when a fix names an unknown champion or a line that is not a game", async () => {
    const id = (await newWorkspace()).workspace.id;
    const unknown = await expectError(
      save(id, { text: fixtureSampleSheet, fixes: [{ row: 3, role: "jungle", championId: "NoSuchChampion" }] }),
      400,
      "bad_request",
    );
    expect(unknown.error.message).toContain("NoSuchChampion");
    const notGame = await expectError(
      save(id, { text: fixtureSampleSheet, fixes: [{ row: 5, role: "top", championId: "Gnar" }] }),
      400,
      "bad_request",
    );
    expect(notGame.error.message).toContain("5");
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM scrim_games WHERE workspace_id = ?").get(id)).toEqual({ n: 0 });
  });

  it("answers 400 when the text has no games, is empty or has no header, and for a bad body", async () => {
    const id = (await newWorkspace()).workspace.id;
    const none = await expectError(save(id, { text: "Top\tJungle\tMid\n\n-\t-\t-", fixes: [] }), 400, "bad_request");
    expect(none.error.message).toBe("The pasted text has no games");
    await expectError(save(id, { text: "", fixes: [] }), 400, "bad_request");
    await expectError(save(id, { text: "no\nheader\nhere\nat all" }), 400, "bad_request");
    await expectError(save(id, { fixes: [] }), 400, "bad_request");
    await expectError(save(id, "{"), 400, "bad_request");
  });

  it("answers 413 over the limits", async () => {
    const id = (await newWorkspace()).workspace.id;
    await expectError(save(id, { text: "Top\tJungle\tMid\n" + "a".repeat(200_000) }), 413, "too_large");
    await expectError(save(id, { text: ["Top\tJungle\tMid", ...Array(500).fill("Rumble\tVi\tAzir")].join("\n") }), 413, "too_large");
  });

  it("answers 404 workspace_not_found for a bad or unknown workspace id", async () => {
    for (const bad of [...BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE]) {
      await expectError(save(bad, { text: fixtureSampleSheet }), 404, "workspace_not_found");
    }
  });
});
