import { beforeAll, describe, expect, it } from "vitest";
import type { ApiError, ImportPreview, WorkspaceResponse } from "@/lib/types";
import { POST } from "@/app/api/w/[workspaceId]/import/preview/route";
import { GET as getWorkspace } from "@/app/api/w/[workspaceId]/route";
import { NO_HEADER_MESSAGE } from "@/lib/server/import/parse";
import { fixtureSampleFixes, fixtureSampleSheet } from "./fixtures/sample";
import { BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE, ctx, expectError, newWorkspace, read, request, setupApi } from "./helpers";

setupApi();

let id = "";
beforeAll(async () => {
  id = (await newWorkspace()).workspace.id;
});

const preview = (body: unknown, workspaceId = id) =>
  POST(request("POST", `/api/w/${workspaceId}/import/preview`, body), ctx({ workspaceId }));

describe("POST /api/w/{workspaceId}/import/preview", () => {
  it("parses the sample sheet: 5 games, 3 flagged cells with suggestions, 2 skipped lines", async () => {
    const { status, body } = await read<ImportPreview>(await preview({ text: fixtureSampleSheet, fixes: [] }));
    expect(status).toBe(200);
    expect(body.games).toBe(5);
    expect(body.flagged).toBe(3);
    expect(body.skippedRows).toEqual([5, 6]);
    expect(body.columns).toHaveLength(10);
    const flagged = body.rows.flatMap((r) => r.cells.filter((c) => c.state === "flagged").map((c) => [r.row, c.role, c.suggestions[0]]));
    expect(flagged).toEqual([
      [3, "jungle", "Sejuani"],
      [3, "support", "Nautilus"],
      [7, "mid", "Kassadin"],
    ]);
    expect(body.rows[0]).toMatchObject({ row: 2, partner: "FlyQuest", side: "blue", result: "win" });
  });

  it("applies fixes, and ignores fixes for an unknown champion or a line that is not a game", async () => {
    const fixed = (await read<ImportPreview>(await preview({ text: fixtureSampleSheet, fixes: fixtureSampleFixes })))
      .body;
    expect(fixed.flagged).toBe(0);
    expect(fixed.rows[1].cells[1]).toMatchObject({ raw: "Sejuanni", championId: "Sejuani", state: "fixed" });

    const ignored = await read<ImportPreview>(
      await preview({
        text: fixtureSampleSheet,
        fixes: [
          { row: 3, role: "jungle", championId: "NoSuchChampion" },
          { row: 6, role: "top", championId: "Gnar" },
          { row: 99, role: "top", championId: "Gnar" },
        ],
      }),
    );
    expect(ignored.status).toBe(200);
    expect(ignored.body.flagged).toBe(3);
  });

  it("accepts a body without fixes and does not save anything", async () => {
    expect((await preview({ text: fixtureSampleSheet })).status).toBe(200);
    const ws = await read<WorkspaceResponse>(await getWorkspace(request("GET", `/api/w/${id}`), ctx({ workspaceId: id })));
    expect(ws.body.workspace.scrimGames).toBe(0);
    expect(ws.body.lastImport).toBeNull();
  });

  it("answers 400 for empty text, no header row and a bad body", async () => {
    await expectError(preview({ text: "", fixes: [] }), 400, "bad_request");
    await expectError(preview({ text: " \n\t\n", fixes: [] }), 400, "bad_request");
    const noHeader = await expectError(preview({ text: "a\tb\nc\td", fixes: [] }), 400, "bad_request");
    expect(noHeader.error.message).toBe(NO_HEADER_MESSAGE);
    await expectError(preview({ fixes: [] }), 400, "bad_request");
    await expectError(preview({ text: 5 }), 400, "bad_request");
    await expectError(preview({ text: fixtureSampleSheet, fixes: "none" }), 400, "bad_request");
    await expectError(preview({ text: fixtureSampleSheet, fixes: [{ row: 2, role: "adc", championId: "Varus" }] }), 400, "bad_request");
    await expectError(preview("{not json"), 400, "bad_request");
    await expectError(preview("null"), 400, "bad_request");
  });

  it("answers 413 over 200,000 characters, 500 lines or the body limit", async () => {
    await expectError(preview({ text: "Top\tJungle\tMid\n" + "a".repeat(200_000) }), 413, "too_large");
    const lines = ["Top\tJungle\tMid", ...Array(500).fill("Rumble\tVi\tAzir")].join("\n");
    await expectError(preview({ text: lines }), 413, "too_large");
    await expectError(preview(JSON.stringify({ text: "x".repeat(4_000_001) })), 413, "too_large");
  });

  it("answers 404 workspace_not_found for a bad or unknown workspace id", async () => {
    for (const bad of [...BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE]) {
      const body: ApiError = await expectError(preview({ text: fixtureSampleSheet }, bad), 404, "workspace_not_found");
      expect(body.error.message).toContain(bad);
    }
  });
});
