// In-memory limit for POST /api/workspaces: WORKSPACE_LIMIT_PER_HOUR creations (default 30) per client
// address in a sliding 1 hour window. The address is the first value of X-Forwarded-For, else
// x-real-ip, else one shared constant.

const WINDOW_MS = 60 * 60 * 1000;
const DEFAULT_LIMIT = 30;
const UNKNOWN_CLIENT = "unknown";

const creations = new Map<string, number[]>();

export function workspaceLimit(): number {
  const v = Number(process.env.WORKSPACE_LIMIT_PER_HOUR);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : DEFAULT_LIMIT;
}

export function clientAddress(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  const real = req.headers.get("x-real-ip")?.trim();
  return real || UNKNOWN_CLIENT;
}

function recent(key: string, now: number): number[] {
  const kept = (creations.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (kept.length) creations.set(key, kept);
  else creations.delete(key);
  return kept;
}

/** True when the client may create another workspace now. */
export function allowCreation(key: string, now = Date.now()): boolean {
  return recent(key, now).length < workspaceLimit();
}

export function recordCreation(key: string, now = Date.now()): void {
  const kept = recent(key, now);
  kept.push(now);
  creations.set(key, kept);
}

/** Forgets every client. For tests. */
export function resetRateLimit(): void {
  creations.clear();
}
