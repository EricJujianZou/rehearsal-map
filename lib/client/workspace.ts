// The visitor's workspace. The id lives in localStorage key rehearsal-map.workspace.
// A first visit (or an id the server no longer knows) creates a new workspace.

import type { CellFix, Plan, Workspace } from "@/lib/types";
import { ApiRequestError, api } from "./api";
import { trackRequest } from "./loading";
import {
  KEYS,
  readKey,
  readSampleSheet,
  rememberSampleSheet,
  rememberTeams,
  setLastOpponent,
  writeKey,
  type SampleSheet,
} from "./prefs";

export interface WorkspaceState {
  workspace: Workspace;
  lastImport: { text: string; fixes: CellFix[] } | null;
  latestPlan: Plan | null;
  /** The sample sheet from POST /api/workspaces, kept for return visits with no import yet. */
  sampleSheet: SampleSheet | null;
}

let inflight: Promise<WorkspaceState> | null = null;

function remember(workspace: Workspace): void {
  writeKey(KEYS.workspace, workspace.id);
  rememberTeams([workspace.team]);
  if (workspace.lastOpponent) {
    rememberTeams([workspace.lastOpponent]);
    setLastOpponent(workspace.lastOpponent.slug);
  }
}

async function load(): Promise<WorkspaceState> {
  const id = readKey(KEYS.workspace);
  if (id) {
    try {
      const r = await trackRequest("Opening workspace", api.getWorkspace(id));
      remember(r.workspace);
      return { ...r, sampleSheet: readSampleSheet() };
    } catch (e) {
      if (!(e instanceof ApiRequestError && e.status === 404)) throw e;
    }
  }
  const created = await trackRequest("Opening workspace", api.createWorkspace({ teamSlug: "cloud9" }));
  remember(created.workspace);
  rememberSampleSheet(created.sampleSheet);
  return { workspace: created.workspace, lastImport: null, latestPlan: null, sampleSheet: created.sampleSheet };
}

/** Loads or creates the workspace. Calls made while one is running share it. */
export function ensureWorkspace(): Promise<WorkspaceState> {
  if (!inflight) {
    inflight = load().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}
