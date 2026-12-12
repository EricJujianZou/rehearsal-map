// Stub written by the scaffolder from the ARCH.md example for GET /api/champions.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { ChampionsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: ChampionsResponse = {
    "ddragonVersion": "16.24.1",
    "champions": [
      {
        "id": "JarvanIV",
        "name": "Jarvan IV",
        "icon": "/champions/JarvanIV.png",
        "aliases": [
          "jarvaniv",
          "jarvan",
          "j4"
        ]
      },
      {
        "id": "TwistedFate",
        "name": "Twisted Fate",
        "icon": "/champions/TwistedFate.png",
        "aliases": [
          "twistedfate",
          "tf"
        ]
      }
    ]
  };

export function GET() {
  return Response.json(example, { status: 200, headers: { "x-stub": "1" } });
}
