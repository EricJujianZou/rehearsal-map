// POST /api/w/{workspaceId}/scrims: save the parsed sheet as the workspace's imported scrim games.
import type { SaveScrimsResponse } from "@/lib/types";
import { badRequest, handle, json, readJsonObject } from "@/lib/server/http";
import { parseImport, readImportBody } from "@/lib/server/import/parse";
import { saveImport } from "@/lib/server/scrims";
import { aliasIndex, isChampion } from "@/lib/server/snapshot";
import { requireWorkspace, toWorkspace } from "@/lib/server/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request, ctx: { params: Promise<{ workspaceId: string }> }) {
  return handle(async () => {
    const { workspaceId } = await ctx.params;
    const row = requireWorkspace(workspaceId);
    const { text, fixes } = readImportBody(await readJsonObject(req));
    // The server parses the text again; it never trusts a client-side parse.
    const { preview, rejected } = parseImport(text, fixes, { index: aliasIndex(), isChampion });
    if (rejected.length) throw badRequest(rejected[0].reason);
    if (preview.games === 0) throw badRequest("The pasted text has no games");

    const { saved, unresolvedCells } = saveImport(row.id, text, fixes, preview);
    const body: SaveScrimsResponse = { workspace: toWorkspace(row.id), saved, unresolvedCells };
    return json(body, 201);
  });
}
