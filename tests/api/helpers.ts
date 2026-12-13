// Shared set-up for the route tests: a temporary SQLite file per test file, the fixture snapshot,
// and small helpers to build requests and read responses.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect } from "vitest";
import type { ApiError, CellFix, CreateWorkspaceResponse, ErrorCode, SaveScrimsResponse } from "@/lib/types";
import { POST as saveScrimsRoute } from "@/app/api/w/[workspaceId]/scrims/route";
import { POST as createWorkspaceRoute } from "@/app/api/workspaces/route";
import { closeDb, getDb } from "@/lib/server/db";
import { resetRateLimit } from "@/lib/server/rate-limit";
import { setSnapshotData } from "@/lib/server/snapshot";
import { fixtureChampions } from "./fixtures/champions";
import { fixtureSampleFixes, fixtureSampleSheet } from "./fixtures/sample";
import { fixtureSnapshot } from "./fixtures/snapshot";

export const BASE = "http://localhost:3000";

export function useFixtures(): void {
  setSnapshotData({ snapshot: fixtureSnapshot, champions: fixtureChampions, sampleSheet: fixtureSampleSheet });
}

/** Call once at the top of a route test file. Sets APP_DB_PATH before db.ts first opens. */
export function setupApi(): void {
  let dir = "";
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "rehearsal-api-"));
    process.env.APP_DB_PATH = path.join(dir, "app.db");
    useFixtures();
  });
  beforeEach(() => {
    resetRateLimit();
  });
  afterAll(() => {
    closeDb();
    setSnapshotData(null);
    rmSync(dir, { recursive: true, force: true });
  });
}

export const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) });

/** A request. A string body is sent as is, anything else as JSON. */
export function request(method: string, url: string, body?: unknown, headers: Record<string, string> = {}): Request {
  const init: RequestInit = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
    (init.headers as Record<string, string>)["content-type"] = "application/json";
  }
  return new Request(new URL(url, BASE), init);
}

export async function read<T>(res: Response): Promise<{ status: number; body: T }> {
  return { status: res.status, body: (await res.json()) as T };
}

export async function expectError(res: Response | Promise<Response>, status: number, code: ErrorCode): Promise<ApiError> {
  const r = await res;
  const body = (await r.json()) as ApiError;
  expect({ status: r.status, code: body.error?.code }).toEqual({ status, code });
  expect(typeof body.error.message).toBe("string");
  return body;
}

let clients = 0;

/** Creates a workspace from a fresh client address so the rate limit never gets in the way. */
export async function newWorkspace(teamSlug?: string): Promise<CreateWorkspaceResponse> {
  clients += 1;
  const res = await createWorkspaceRoute(
    request("POST", "/api/workspaces", teamSlug ? { teamSlug } : {}, { "x-forwarded-for": `10.9.${clients >> 8}.${clients & 255}` }),
  );
  expect(res.status).toBe(201);
  return (await res.json()) as CreateWorkspaceResponse;
}

/** Saves the fixture sample sheet, with the 3 fixes unless told otherwise. */
export async function saveSample(workspaceId: string, fixes: CellFix[] = fixtureSampleFixes): Promise<SaveScrimsResponse> {
  const res = await saveScrimsRoute(request("POST", `/api/w/${workspaceId}/scrims`, { text: fixtureSampleSheet, fixes }), ctx({ workspaceId }));
  expect(res.status).toBe(201);
  return (await res.json()) as SaveScrimsResponse;
}

export const lastSeen = (id: string) =>
  (getDb().prepare("SELECT last_seen_at FROM workspaces WHERE id = ?").get(id) as { last_seen_at: string }).last_seen_at;

export const ageLastSeen = (id: string) =>
  getDb().prepare("UPDATE workspaces SET last_seen_at = '2020-01-01T00:00:00Z' WHERE id = ?").run(id);

export const UNKNOWN_WORKSPACE = "w_zzzzzzzzzzzz";
export const BAD_WORKSPACE_IDS = ["w_ABCDEFGHIJKL", "w_abc", "x_abcdefghijkl", "w_abcdefghijk!"];
