// Stub written by the scaffolder from the ARCH.md example for POST /api/workspaces.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { CreateWorkspaceResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: CreateWorkspaceResponse = {
    "workspace": {
      "id": "w_7k2m9q4xa1bz",
      "team": {
        "slug": "cloud9",
        "name": "Cloud9"
      },
      "players": [
        {
          "role": "top",
          "name": "Thanatos",
          "games": 104
        },
        {
          "role": "jungle",
          "name": "Blaber",
          "games": 107
        },
        {
          "role": "mid",
          "name": "Loki",
          "games": 107
        },
        {
          "role": "bot",
          "name": "Tactical",
          "games": 107
        },
        {
          "role": "support",
          "name": "Vulcan",
          "games": 107
        }
      ],
      "scrimGames": 0,
      "unresolvedCells": 0,
      "lastOpponent": null,
      "latestPlanId": null,
      "createdAt": "2027-01-06T17:02:11Z"
    },
    "sampleSheet": {
      "name": "sample-scrims.tsv",
      "text": "Date\tPartner\tSide\tResult\tTop\tJungle\tMid\tADC\tSupport\tNotes\n12/14\tFlyQuest\tBlue\tW\tRumble\tJ4\tAzir\tVarus\tRell\tgood early\n12/14\tFlyQuest\tRed\tL\tKsante\tSejuanni\tTF\tMF\tNaut/Rell\tlost baron fight"
    }
  };

export function POST() {
  return Response.json(example, { status: 201, headers: { "x-stub": "1" } });
}
