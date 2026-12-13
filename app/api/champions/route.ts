// GET /api/champions: champion names, icons and aliases for tiles and the champion picker.
import type { ChampionsResponse } from "@/lib/types";
import { handle, json } from "@/lib/server/http";
import { getChampionsFile } from "@/lib/server/snapshot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return handle(() => {
    const file = getChampionsFile();
    const body: ChampionsResponse = { ddragonVersion: file.ddragonVersion, champions: file.champions };
    return json(body, 200, { "Cache-Control": "public, max-age=86400" });
  });
}
