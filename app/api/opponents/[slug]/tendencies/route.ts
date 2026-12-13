// GET /api/opponents/{slug}/tendencies: bans and picks by game number of a series.
import type { OpponentTendencies } from "@/lib/types";
import { HttpError, handle, json } from "@/lib/server/http";
import { getSnapshot, getTendencies } from "@/lib/server/snapshot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    const { slug } = await ctx.params;
    const tendencies = getTendencies(slug);
    if (!tendencies) throw new HttpError(404, "opponent_not_found", `No opponent ${slug}`);
    const body: OpponentTendencies = { ...tendencies, snapshot: getSnapshot().info };
    return json(body);
  });
}
