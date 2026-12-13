// Mock fetch for the UI tests. Each route answers with the ARCH.md contract example from
// lib/client/fixtures, the same bodies the scaffolder's stubs return.

import { vi } from "vitest";
import blockPlayed from "@/lib/client/fixtures/block-played.json";
import champions from "@/lib/client/fixtures/champions.json";
import coverage from "@/lib/client/fixtures/coverage.json";
import importPreview from "@/lib/client/fixtures/import-preview.json";
import opponents from "@/lib/client/fixtures/opponents.json";
import planCreate from "@/lib/client/fixtures/plan-create.json";
import scrimsSave from "@/lib/client/fixtures/scrims-save.json";
import tendencies from "@/lib/client/fixtures/tendencies.json";
import workspaceCreate from "@/lib/client/fixtures/workspace-create.json";
import workspace from "@/lib/client/fixtures/workspace.json";
import { resetChampionCache } from "@/lib/client/champions";
import { KEYS } from "@/lib/client/prefs";

export const fixtures = {
  blockPlayed,
  champions,
  coverage,
  importPreview,
  opponents,
  planCreate,
  scrimsSave,
  tendencies,
  workspaceCreate,
  workspace,
};

export interface Call {
  method: string;
  path: string;
  body: unknown;
}

export interface Reply {
  status: number;
  body: unknown;
}

type Override = (call: Call) => Reply | undefined | Promise<Reply | undefined>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function route(call: Call): Reply {
  const p = call.path.split("?")[0];
  if (call.method === "POST" && p === "/api/workspaces") return { status: 201, body: workspaceCreate };
  if (call.method === "POST" && p.endsWith("/import/preview")) return { status: 200, body: importPreview };
  if (call.method === "POST" && p.endsWith("/scrims")) return { status: 201, body: scrimsSave };
  if (call.method === "POST" && p.endsWith("/played")) return { status: 200, body: blockPlayed };
  if (call.method === "POST" && p.endsWith("/plans")) return { status: 201, body: planCreate };
  if (p === "/api/champions") return { status: 200, body: champions };
  if (p.endsWith("/tendencies")) return { status: 200, body: tendencies };
  if (p === "/api/opponents") return { status: 200, body: opponents };
  if (p.endsWith("/coverage")) return { status: 200, body: coverage };
  if (p.startsWith("/api/w/")) return { status: 200, body: workspace };
  return { status: 404, body: { error: { code: "not_found", message: `No route for ${call.method} ${p}.` } } };
}

/** Installs a mock fetch and returns the list of calls it received. */
export function mockApi(override?: Override): Call[] {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = typeof input === "string" ? input : input instanceof URL ? input.pathname + input.search : input.url;
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    const call: Call = { method, path, body };
    calls.push(call);
    const reply = (await override?.(call)) ?? route(call);
    return json(reply.status, reply.body);
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

/**
 * A known workspace id in localStorage, so screens call GET /api/w/{id} instead of creating one.
 * The sample sheet is stored with it, as the client does when it creates a workspace.
 */
export function storeWorkspaceId(id = workspace.workspace.id): void {
  window.localStorage.setItem(KEYS.workspace, id);
  window.localStorage.setItem(KEYS.sampleSheet, JSON.stringify(workspaceCreate.sampleSheet));
}

export function resetClientState(): void {
  window.localStorage.clear();
  resetChampionCache();
  vi.unstubAllGlobals();
}

/** Records Umami events sent through window.umami.track. */
export function mockUmami(): { name: string; data: unknown }[] {
  const events: { name: string; data: unknown }[] = [];
  window.umami = { track: (name, data) => void events.push({ name, data }) };
  return events;
}
