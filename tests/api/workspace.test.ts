import { describe, expect, it } from "vitest";
import type { Plan, WorkspaceResponse } from "@/lib/types";
import { GET as getCoverage } from "@/app/api/w/[workspaceId]/coverage/route";
import { POST as preview } from "@/app/api/w/[workspaceId]/import/preview/route";
import { POST as played } from "@/app/api/w/[workspaceId]/plans/[planId]/blocks/[blockIndex]/played/route";
import { POST as createPlan } from "@/app/api/w/[workspaceId]/plans/route";
import { GET } from "@/app/api/w/[workspaceId]/route";
import { POST as saveScrims } from "@/app/api/w/[workspaceId]/scrims/route";
import { fixtureSampleFixes, fixtureSampleSheet } from "./fixtures/sample";
import {
  BAD_WORKSPACE_IDS,
  UNKNOWN_WORKSPACE,
  ageLastSeen,
  ctx,
  expectError,
  lastSeen,
  newWorkspace,
  read,
  request,
  saveSample,
  setupApi,
} from "./helpers";

setupApi();

const get = (workspaceId: string) => GET(request("GET", `/api/w/${workspaceId}`), ctx({ workspaceId }));

describe("GET /api/w/{workspaceId}", () => {
  it("returns a new workspace with no import and no plan", async () => {
    const created = (await newWorkspace()).workspace;
    const { status, body } = await read<WorkspaceResponse>(await get(created.id));
    expect(status).toBe(200);
    expect(body).toEqual({ workspace: created, lastImport: null, latestPlan: null });
  });

  it("returns the last pasted sheet with its fixes and the latest plan", async () => {
    const id = (await newWorkspace()).workspace.id;
    await saveSample(id, []);
    await saveSample(id);
    const make = async () =>
      (await (
        await createPlan(
          request("POST", `/api/w/${id}/plans`, { opponentSlug: "team-liquid", format: "bo3", blocks: [{ label: "A", games: 2 }] }),
          ctx({ workspaceId: id }),
        )
      ).json()) as Plan;
    await make();
    const latest = await make();
    const { body } = await read<WorkspaceResponse>(await get(id));
    expect(body.lastImport).toEqual({ text: fixtureSampleSheet, fixes: fixtureSampleFixes });
    expect(body.workspace).toMatchObject({ scrimGames: 5, unresolvedCells: 0, latestPlanId: latest.id });
    expect(body.latestPlan).toEqual(latest);
  });

  it("answers 404 workspace_not_found for a bad or unknown workspace id", async () => {
    for (const bad of [...BAD_WORKSPACE_IDS, UNKNOWN_WORKSPACE]) {
      await expectError(get(bad), 404, "workspace_not_found");
    }
  });
});

describe("every workspace route", () => {
  it("updates last_seen_at", async () => {
    const id = (await newWorkspace()).workspace.id;
    const workspaceId = id;
    let planId = "";
    const calls: [string, () => Promise<Response>][] = [
      ["GET workspace", () => get(id)],
      ["preview", () => preview(request("POST", `/api/w/${id}/import/preview`, { text: fixtureSampleSheet }), ctx({ workspaceId }))],
      ["scrims", () => saveScrims(request("POST", `/api/w/${id}/scrims`, { text: fixtureSampleSheet, fixes: [] }), ctx({ workspaceId }))],
      ["coverage", () => getCoverage(request("GET", `/api/w/${id}/coverage?opponent=team-liquid`), ctx({ workspaceId }))],
      [
        "plans",
        async () => {
          const res = await createPlan(
            request("POST", `/api/w/${id}/plans`, { opponentSlug: "team-liquid", format: "bo5", blocks: [{ label: "A", games: 1 }] }),
            ctx({ workspaceId }),
          );
          planId = ((await res.clone().json()) as Plan).id;
          return res;
        },
      ],
      [
        "played",
        () =>
          played(request("POST", `/api/w/${id}/plans/${planId}/blocks/0/played`, { results: ["win"] }), ctx({ workspaceId, planId, blockIndex: "0" })),
      ],
    ];
    for (const [name, call] of calls) {
      ageLastSeen(id);
      const res = await call();
      expect([name, res.status < 300]).toEqual([name, true]);
      expect([name, lastSeen(id)]).not.toEqual([name, "2020-01-01T00:00:00Z"]);
    }
  });
});
