// GET /api/w/{workspaceId}: the workspace, its last pasted sheet and its latest plan.
import type { WorkspaceResponse } from "@/lib/types";
import { handle, json } from "@/lib/server/http";
import { loadPlan } from "@/lib/server/plans";
import { lastImport } from "@/lib/server/scrims";
import { requireWorkspace, toWorkspace } from "@/lib/server/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(_req: Request, ctx: { params: Promise<{ workspaceId: string }> }) {
  return handle(async () => {
    const { workspaceId } = await ctx.params;
    const row = requireWorkspace(workspaceId);
    const body: WorkspaceResponse = {
      workspace: toWorkspace(row.id),
      lastImport: lastImport(row.id),
      latestPlan: (row.latest_plan_id && loadPlan(row.id, row.latest_plan_id)) || null,
    };
    return json(body);
  });
}
