// GET /api/w/{workspaceId}/coverage?opponent={slug}&format={bo3|bo5}: the Rehearsal Map.
import type { CoverageMap, SeriesFormat } from "@/lib/types";
import { workspaceCoverage } from "@/lib/server/coverage";
import { badRequest, handle, json } from "@/lib/server/http";
import { requireWorkspace, setLastOpponent } from "@/lib/server/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request, ctx: { params: Promise<{ workspaceId: string }> }) {
  return handle(async () => {
    const { workspaceId } = await ctx.params;
    const row = requireWorkspace(workspaceId);
    const query = new URL(req.url).searchParams;
    const opponent = query.get("opponent");
    if (!opponent) throw badRequest("Query parameter opponent is required");
    const format = query.get("format") ?? "bo5";
    if (format !== "bo3" && format !== "bo5") throw badRequest("format must be bo3 or bo5");

    const { map } = workspaceCoverage(row.id, row.team_slug, opponent, format as SeriesFormat);
    setLastOpponent(row.id, opponent);
    const body: CoverageMap = map;
    return json(body);
  });
}
