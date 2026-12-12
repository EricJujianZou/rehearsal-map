// Stub written by the scaffolder from the ARCH.md example for GET /api/w/{workspaceId}.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { WorkspaceResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: WorkspaceResponse = {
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
      "scrimGames": 40,
      "unresolvedCells": 0,
      "lastOpponent": {
        "slug": "team-liquid",
        "name": "Team Liquid"
      },
      "latestPlanId": "p_m3c8w1q0tz7d",
      "createdAt": "2027-01-06T17:02:11Z"
    },
    "lastImport": {
      "text": "Date\tPartner\tSide\tResult\tTop\tJungle\tMid\tADC\tSupport\tNotes\n12/14\tFlyQuest\tBlue\tW\tRumble\tJ4\tAzir\tVarus\tRell\tgood early",
      "fixes": [
        {
          "row": 3,
          "role": "jungle",
          "championId": "Sejuani"
        }
      ]
    },
    "latestPlan": {
      "id": "p_m3c8w1q0tz7d",
      "workspaceId": "w_7k2m9q4xa1bz",
      "opponent": {
        "slug": "team-liquid",
        "name": "Team Liquid"
      },
      "format": "bo5",
      "createdAt": "2027-01-06T17:05:40Z",
      "blocks": [
        {
          "index": 0,
          "label": "Tue",
          "games": [
            {
              "index": 0,
              "picks": [
                {
                  "role": "top",
                  "championId": "Sion",
                  "reason": "unrehearsed",
                  "p": 0.22,
                  "forecastGames": [
                    3,
                    4,
                    5
                  ]
                },
                {
                  "role": "jungle",
                  "championId": "Nidalee",
                  "reason": "unrehearsed",
                  "p": 0.18,
                  "forecastGames": [
                    4,
                    5
                  ]
                },
                {
                  "role": "mid",
                  "championId": "Hwei",
                  "reason": "unrehearsed",
                  "p": 0.2,
                  "forecastGames": [
                    3,
                    4
                  ]
                },
                {
                  "role": "bot",
                  "championId": "Draven",
                  "reason": "unrehearsed",
                  "p": 0.16,
                  "forecastGames": [
                    4,
                    5
                  ]
                },
                {
                  "role": "support",
                  "championId": "Braum",
                  "reason": "unrehearsed",
                  "p": 0.19,
                  "forecastGames": [
                    3,
                    4,
                    5
                  ]
                }
              ]
            }
          ],
          "playedAt": null
        }
      ],
      "unrehearsedBefore": 14,
      "unrehearsedAfter": 2,
      "leftOver": [
        {
          "role": "top",
          "championId": "Ornn",
          "p": 0.11
        }
      ]
    }
  };

export function GET() {
  return Response.json(example, { status: 200, headers: { "x-stub": "1" } });
}
