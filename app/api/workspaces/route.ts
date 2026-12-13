// POST /api/workspaces: create a per-visitor workspace and hand back the sample scrim sheet.
import type { CreateWorkspaceResponse } from "@/lib/types";
import { HttpError, badRequest, handle, json, readJsonObject } from "@/lib/server/http";
import { allowCreation, clientAddress, recordCreation } from "@/lib/server/rate-limit";
import { getSampleSheet, hasForecasts } from "@/lib/server/snapshot";
import { DEFAULT_TEAM_SLUG, createWorkspace, toWorkspace } from "@/lib/server/workspaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return handle(async () => {
    const client = clientAddress(req);
    if (!allowCreation(client)) {
      throw new HttpError(429, "rate_limited", "Too many workspaces from this address in the last hour");
    }
    const body = await readJsonObject(req, { allowEmpty: true });
    const teamSlug = body.teamSlug ?? DEFAULT_TEAM_SLUG;
    if (typeof teamSlug !== "string") throw badRequest("teamSlug must be a string");
    if (!hasForecasts(teamSlug)) throw badRequest(`${teamSlug} is not a snapshot team with forecasts`);

    const sampleSheet = getSampleSheet();
    const row = createWorkspace(teamSlug);
    recordCreation(client);
    const out: CreateWorkspaceResponse = { workspace: toWorkspace(row.id), sampleSheet };
    return json(out, 201);
  });
}
