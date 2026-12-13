import { afterEach, describe, expect, it } from "vitest";
import type { CreateWorkspaceResponse } from "@/lib/types";
import { POST } from "@/app/api/workspaces/route";
import { getDb } from "@/lib/server/db";
import { allowCreation, clientAddress, recordCreation, resetRateLimit, workspaceLimit } from "@/lib/server/rate-limit";
import { fixtureSampleSheet } from "./fixtures/sample";
import { expectError, read, request, setupApi } from "./helpers";

setupApi();

const create = (body?: unknown, headers: Record<string, string> = { "x-forwarded-for": "198.51.100.1" }) =>
  POST(request("POST", "/api/workspaces", body, headers));

describe("POST /api/workspaces", () => {
  afterEach(() => {
    delete process.env.WORKSPACE_LIMIT_PER_HOUR;
  });

  it("creates a Cloud9 workspace and returns the sample sheet", async () => {
    const { status, body } = await read<CreateWorkspaceResponse>(await create({}));
    expect(status).toBe(201);
    const w = body.workspace;
    expect(w.id).toMatch(/^w_[a-z0-9]{12}$/);
    expect(w).toMatchObject({
      team: { slug: "cloud9", name: "Cloud9" },
      scrimGames: 0,
      unresolvedCells: 0,
      lastOpponent: null,
      latestPlanId: null,
    });
    expect(w.players.map((p) => [p.role, p.name])).toEqual([
      ["top", "Thanatos"], ["jungle", "Blaber"], ["mid", "Loki"], ["bot", "Tactical"], ["support", "Vulcan"],
    ]);
    expect(w.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(body.sampleSheet).toEqual({ name: "sample-scrims.tsv", text: fixtureSampleSheet });

    const row = getDb().prepare("SELECT team_slug, created_at, last_seen_at FROM workspaces WHERE id = ?").get(w.id);
    expect(row).toEqual({ team_slug: "cloud9", created_at: w.createdAt, last_seen_at: w.createdAt });
  });

  it("accepts an empty body and another team with forecasts", async () => {
    expect((await create()).status).toBe(201);
    const { body } = await read<CreateWorkspaceResponse>(await create({ teamSlug: "team-liquid" }));
    expect(body.workspace.team).toEqual({ slug: "team-liquid", name: "Team Liquid" });
    expect(body.workspace.players[0].name).toBe("Morgan");
  });

  it("gives every workspace its own id", async () => {
    const ids = new Set<string>();
    for (let i = 0; i < 5; i++) ids.add((await read<CreateWorkspaceResponse>(await create({}))).body.workspace.id);
    expect(ids.size).toBe(5);
  });

  it("answers 400 for a team without forecasts, a bad teamSlug, bad JSON or a body that is not an object", async () => {
    await expectError(create({ teamSlug: "flyquest" }), 400, "bad_request");
    await expectError(create({ teamSlug: "nope" }), 400, "bad_request");
    await expectError(create({ teamSlug: 9 }), 400, "bad_request");
    await expectError(create("{"), 400, "bad_request");
    await expectError(create("[]"), 400, "bad_request");
  });

  it("answers 429 after WORKSPACE_LIMIT_PER_HOUR creations from one client address", async () => {
    process.env.WORKSPACE_LIMIT_PER_HOUR = "2";
    const from = (h: Record<string, string>) => create({}, h);
    expect((await from({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })).status).toBe(201);
    // A failed creation does not count.
    await expectError(create({ teamSlug: "nope" }, { "x-forwarded-for": "203.0.113.7" }), 400, "bad_request");
    expect((await from({ "x-forwarded-for": "203.0.113.7" })).status).toBe(201);
    await expectError(from({ "x-forwarded-for": "203.0.113.7, 10.0.0.2" }), 429, "rate_limited");
    // Only the first X-Forwarded-For value names the client.
    expect((await from({ "x-forwarded-for": "10.0.0.1" })).status).toBe(201);
    // x-real-ip is the fallback, then one shared address.
    expect((await from({ "x-real-ip": "192.0.2.4" })).status).toBe(201);
    expect((await from({ "x-real-ip": "192.0.2.4" })).status).toBe(201);
    await expectError(from({ "x-real-ip": "192.0.2.4" }), 429, "rate_limited");
    expect((await from({})).status).toBe(201);
    expect((await from({})).status).toBe(201);
    await expectError(from({}), 429, "rate_limited");
  });
});

describe("rate limit", () => {
  afterEach(() => {
    delete process.env.WORKSPACE_LIMIT_PER_HOUR;
    resetRateLimit();
  });

  it("defaults to 30 per hour and reads WORKSPACE_LIMIT_PER_HOUR", () => {
    expect(workspaceLimit()).toBe(30);
    process.env.WORKSPACE_LIMIT_PER_HOUR = "5";
    expect(workspaceLimit()).toBe(5);
  });

  it("uses a sliding one-hour window", () => {
    process.env.WORKSPACE_LIMIT_PER_HOUR = "2";
    const t0 = Date.parse("2026-12-12T10:00:00Z");
    recordCreation("a", t0);
    recordCreation("a", t0 + 30 * 60_000);
    expect(allowCreation("a", t0 + 59 * 60_000)).toBe(false);
    expect(allowCreation("b", t0 + 59 * 60_000)).toBe(true);
    // The first creation leaves the window after one hour.
    expect(allowCreation("a", t0 + 60 * 60_000 + 1)).toBe(true);
  });

  it("names the client by the first X-Forwarded-For value, then x-real-ip", () => {
    const req = (h: Record<string, string>) => new Request("http://localhost/api/workspaces", { headers: h });
    expect(clientAddress(req({ "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientAddress(req({ "x-real-ip": "192.0.2.4" }))).toBe("192.0.2.4");
    expect(clientAddress(req({}))).toBe(clientAddress(req({})));
  });
});
