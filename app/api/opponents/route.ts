// GET /api/opponents?team={teamSlug}: opponents that have a forecast against the team.
import type { OpponentSummary, OpponentsResponse } from "@/lib/types";
import { badRequest, handle, json } from "@/lib/server/http";
import { forecastsFor, getSnapshot, getTeam, headToHeadSeries } from "@/lib/server/snapshot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return handle(() => {
    const slug = new URL(req.url).searchParams.get("team");
    if (!slug) throw badRequest("Query parameter team is required");
    const team = getTeam(slug);
    if (!team) throw badRequest(`${slug} is not a snapshot team`);

    const opponents: OpponentSummary[] = [];
    for (const f of forecastsFor(slug)) {
      const opp = getTeam(f.opponent);
      if (!opp) continue;
      opponents.push({
        team: opp.team,
        games: opp.games,
        series: opp.series,
        lastPlayed: opp.lastPlayed,
        seriesVsUs: headToHeadSeries(slug, f.opponent),
      });
    }
    opponents.sort(
      (a, b) =>
        b.seriesVsUs - a.seriesVsUs ||
        (a.lastPlayed < b.lastPlayed ? 1 : a.lastPlayed > b.lastPlayed ? -1 : 0) ||
        (a.team.slug < b.team.slug ? -1 : a.team.slug > b.team.slug ? 1 : 0),
    );
    const body: OpponentsResponse = { team: team.team, opponents, snapshot: getSnapshot().info };
    return json(body);
  });
}
