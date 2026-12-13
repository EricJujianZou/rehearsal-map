// Typed fetch wrappers for every endpoint in ARCH.md "API contract".
// With NEXT_PUBLIC_FIXTURES=1 every call answers from lib/client/fixtures/ instead of the API.

import type {
  ApiError,
  ChampionsResponse,
  CreatePlanRequest,
  CreateWorkspaceRequest,
  CreateWorkspaceResponse,
  ErrorCode,
  ImportPreview,
  ImportPreviewRequest,
  MarkPlayedRequest,
  MarkPlayedResponse,
  OpponentTendencies,
  OpponentsResponse,
  Plan,
  SaveScrimsRequest,
  SaveScrimsResponse,
  SeriesFormat,
  CoverageMap,
  WorkspaceResponse,
} from "@/lib/types";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: ErrorCode | "network";

  constructor(status: number, code: ErrorCode | "network", message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

/** Message for any error thrown by a request, in plain words for the screen. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return "Something went wrong. Reload the page to try again.";
}

type Method = "GET" | "POST";

function useFixtures(): boolean {
  return process.env.NEXT_PUBLIC_FIXTURES === "1";
}

async function fixtureFor(method: Method, path: string): Promise<unknown> {
  const p = path.split("?")[0];
  if (method === "POST" && p === "/api/workspaces") return (await import("./fixtures/workspace-create.json")).default;
  if (method === "POST" && p.endsWith("/import/preview")) return (await import("./fixtures/import-preview.json")).default;
  if (method === "POST" && p.endsWith("/scrims")) return (await import("./fixtures/scrims-save.json")).default;
  if (method === "POST" && p.endsWith("/played")) return (await import("./fixtures/block-played.json")).default;
  if (method === "POST" && p.endsWith("/plans")) return (await import("./fixtures/plan-create.json")).default;
  if (p === "/api/champions") return (await import("./fixtures/champions.json")).default;
  if (p.endsWith("/tendencies")) return (await import("./fixtures/tendencies.json")).default;
  if (p === "/api/opponents") return (await import("./fixtures/opponents.json")).default;
  if (p.endsWith("/coverage")) return (await import("./fixtures/coverage.json")).default;
  if (p.startsWith("/api/w/")) return (await import("./fixtures/workspace.json")).default;
  throw new ApiRequestError(404, "bad_request", `No fixture for ${method} ${p}.`);
}

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  if (useFixtures()) return (await fixtureFor(method, path)) as T;

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError(0, "network", "The server did not answer. Check the connection and try again.");
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = (data as Partial<ApiError> | null)?.error;
    throw new ApiRequestError(
      res.status,
      err?.code ?? "internal",
      err?.message ?? `The server answered with status ${res.status}.`,
    );
  }
  return data as T;
}

const enc = encodeURIComponent;

export const api = {
  createWorkspace: (body: CreateWorkspaceRequest = {}) =>
    request<CreateWorkspaceResponse>("POST", "/api/workspaces", body),

  getWorkspace: (workspaceId: string) => request<WorkspaceResponse>("GET", `/api/w/${enc(workspaceId)}`),

  previewImport: (workspaceId: string, body: ImportPreviewRequest) =>
    request<ImportPreview>("POST", `/api/w/${enc(workspaceId)}/import/preview`, body),

  saveScrims: (workspaceId: string, body: SaveScrimsRequest) =>
    request<SaveScrimsResponse>("POST", `/api/w/${enc(workspaceId)}/scrims`, body),

  champions: () => request<ChampionsResponse>("GET", "/api/champions"),

  opponents: (teamSlug: string) => request<OpponentsResponse>("GET", `/api/opponents?team=${enc(teamSlug)}`),

  tendencies: (slug: string) => request<OpponentTendencies>("GET", `/api/opponents/${enc(slug)}/tendencies`),

  coverage: (workspaceId: string, opponentSlug: string, format: SeriesFormat) =>
    request<CoverageMap>(
      "GET",
      `/api/w/${enc(workspaceId)}/coverage?opponent=${enc(opponentSlug)}&format=${format}`,
    ),

  createPlan: (workspaceId: string, body: CreatePlanRequest) =>
    request<Plan>("POST", `/api/w/${enc(workspaceId)}/plans`, body),

  markPlayed: (workspaceId: string, planId: string, blockIndex: number, body: MarkPlayedRequest) =>
    request<MarkPlayedResponse>(
      "POST",
      `/api/w/${enc(workspaceId)}/plans/${enc(planId)}/blocks/${blockIndex}/played`,
      body,
    ),
};
