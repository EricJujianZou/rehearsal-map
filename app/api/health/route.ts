import type { HealthResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const body: HealthResponse = { ok: true };
  return Response.json(body);
}
