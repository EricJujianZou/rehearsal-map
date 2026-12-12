// Stub written by the scaffolder from the ARCH.md example for GET /api/opponents?team={teamSlug}.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { OpponentsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: OpponentsResponse = {
    "team": {
      "slug": "cloud9",
      "name": "Cloud9"
    },
    "opponents": [
      {
        "team": {
          "slug": "team-liquid",
          "name": "Team Liquid"
        },
        "games": 108,
        "series": 41,
        "lastPlayed": "2026-10-30",
        "seriesVsUs": 6
      }
    ],
    "snapshot": {
      "fetchedAt": "2026-12-14T03:20:00Z",
      "firstGame": "2026-01-17",
      "lastGame": "2026-11-08",
      "latestPatch": "26.20",
      "ddragonVersion": "16.24.1",
      "games": 912,
      "source": "Leaguepedia",
      "sourceUrl": "https://lol.fandom.com",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://www.fandom.com/licensing"
    }
  };

export function GET() {
  return Response.json(example, { status: 200, headers: { "x-stub": "1" } });
}
