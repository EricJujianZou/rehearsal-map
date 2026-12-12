// Stub written by the scaffolder from the ARCH.md example for POST /api/w/{workspaceId}/plans.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { Plan } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: Plan = {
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
          },
          {
            "index": 1,
            "picks": [
              {
                "role": "top",
                "championId": "Gnar",
                "reason": "thin",
                "p": 0.17,
                "forecastGames": [
                  2,
                  3
                ]
              },
              {
                "role": "jungle",
                "championId": "Skarner",
                "reason": "unrehearsed",
                "p": 0.11,
                "forecastGames": [
                  4
                ]
              },
              {
                "role": "mid",
                "championId": "Taliyah",
                "reason": "unrehearsed",
                "p": 0.14,
                "forecastGames": [
                  3,
                  5
                ]
              },
              {
                "role": "bot",
                "championId": "Ezreal",
                "reason": "thin",
                "p": 0.13,
                "forecastGames": [
                  2,
                  3
                ]
              },
              {
                "role": "support",
                "championId": "Alistar",
                "reason": "comfort",
                "p": 0,
                "forecastGames": []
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
  };

export function POST() {
  return Response.json(example, { status: 201, headers: { "x-stub": "1" } });
}
