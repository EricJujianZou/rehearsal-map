// POST /api/w/{workspaceId}/plans/{planId}/blocks/{blockIndex}/played: mark a scrim block played.
import type { GameResult, MarkPlayedResponse } from "@/lib/types";
import { workspaceCoverage } from "@/lib/server/coverage";
import { badRequest, handle, json, readJsonObject } from "@/lib/server/http";
import { markBlockPlayed } from "@/lib/server/plans";
import { requireWorkspace } from "@/lib/server/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { workspaceId: string; planId: string; blockIndex: string };

export function POST(req: Request, ctx: { params: Promise<Params> }) {
  return handle(async () => {
    const { workspaceId, planId, blockIndex } = await ctx.params;
    const row = requireWorkspace(workspaceId);
    if (!/^-?\d+$/.test(blockIndex)) throw badRequest("blockIndex must be an integer");
    const body = await readJsonObject(req);
    const results = body.results;
    if (!Array.isArray(results) || !results.every((r) => r === "win" || r === "loss" || r === null)) {
      throw badRequest('results must be an array of "win", "loss" or null');
    }

    const plan = markBlockPlayed(row.id, planId, Number(blockIndex), results as (GameResult | null)[]);
    const { map } = workspaceCoverage(row.id, row.team_slug, plan.opponent.slug, plan.format);
    const out: MarkPlayedResponse = { plan, coverage: map };
    return json(out);
  });
}
