// POST /api/w/{workspaceId}/import/preview: parse a pasted sheet without saving it.
import type { ImportPreview } from "@/lib/types";
import { handle, json, readJsonObject } from "@/lib/server/http";
import { parseImport, readImportBody } from "@/lib/server/import/parse";
import { aliasIndex, isChampion } from "@/lib/server/snapshot";
import { requireWorkspace } from "@/lib/server/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request, ctx: { params: Promise<{ workspaceId: string }> }) {
  return handle(async () => {
    const { workspaceId } = await ctx.params;
    requireWorkspace(workspaceId);
    const { text, fixes } = readImportBody(await readJsonObject(req));
    // Fixes that name an unknown champion or a line that is not a game are ignored here; saving rejects them.
    const { preview } = parseImport(text, fixes, { index: aliasIndex(), isChampion });
    const body: ImportPreview = preview;
    return json(body);
  });
}
