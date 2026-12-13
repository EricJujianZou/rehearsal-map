// POST /api/w/{workspaceId}/plans: plan the scrim blocks left before match day.
import type { Plan, PlanBlockInput } from "@/lib/types";
import { badRequest, handle, isRecord, json, readJsonObject } from "@/lib/server/http";
import { createPlan } from "@/lib/server/plans";
import { requireWorkspace } from "@/lib/server/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BLOCKS = 7;
const MAX_GAMES_PER_BLOCK = 6;

export function POST(req: Request, ctx: { params: Promise<{ workspaceId: string }> }) {
  return handle(async () => {
    const { workspaceId } = await ctx.params;
    const row = requireWorkspace(workspaceId);
    const body = await readJsonObject(req);

    const { opponentSlug, format, blocks } = body;
    if (typeof opponentSlug !== "string" || opponentSlug === "") throw badRequest("opponentSlug must be a non-empty string");
    if (format !== "bo3" && format !== "bo5") throw badRequest("format must be bo3 or bo5");
    if (!Array.isArray(blocks) || blocks.length < 1 || blocks.length > MAX_BLOCKS) {
      throw badRequest(`blocks must hold 1 to ${MAX_BLOCKS} entries`);
    }
    const labels = new Set<string>();
    const input: PlanBlockInput[] = blocks.map((b, i) => {
      if (!isRecord(b) || typeof b.label !== "string" || b.label.trim() === "") {
        throw badRequest(`blocks[${i}].label must be a non-empty string`);
      }
      const label = b.label.trim();
      if (typeof b.games !== "number" || !Number.isInteger(b.games) || b.games < 1 || b.games > MAX_GAMES_PER_BLOCK) {
        throw badRequest(`blocks[${i}].games must be an integer from 1 to ${MAX_GAMES_PER_BLOCK}`);
      }
      if (labels.has(label)) throw badRequest(`Block label ${label} repeats`);
      labels.add(label);
      return { label, games: b.games };
    });

    const plan: Plan = createPlan({ workspaceId: row.id, teamSlug: row.team_slug, opponentSlug, format, blocks: input });
    return json(plan, 201);
  });
}
