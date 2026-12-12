// Stub written by the scaffolder from the ARCH.md example for GET /api/opponents/{slug}/tendencies.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { OpponentTendencies } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: OpponentTendencies = {
    "team": {
      "slug": "team-liquid",
      "name": "Team Liquid"
    },
    "series": 41,
    "games": 108,
    "firstGame": "2026-01-24",
    "lastGame": "2026-10-30",
    "tournaments": [
      "LCS 2026 Lock-In",
      "LCS 2026 Spring",
      "LCS 2026 Spring Playoffs",
      "LCS 2026 Summer",
      "LCS 2026 Summer Playoffs",
      "MSI 2026",
      "Esports World Cup 2026 Online Qualifier: North America",
      "Worlds 2026 Main Event"
    ],
    "byGame": [
      {
        "game": 1,
        "games": 41,
        "bans": [
          {
            "championId": "Azir",
            "count": 17,
            "of": 41
          },
          {
            "championId": "Vi",
            "count": 14,
            "of": 41
          },
          {
            "championId": "Rell",
            "count": 12,
            "of": 41
          }
        ],
        "picks": [
          {
            "role": "top",
            "player": "Morgan",
            "picks": [
              {
                "championId": "Rumble",
                "count": 9,
                "of": 41
              },
              {
                "championId": "KSante",
                "count": 7,
                "of": 41
              },
              {
                "championId": "Gnar",
                "count": 5,
                "of": 41
              }
            ]
          },
          {
            "role": "jungle",
            "player": "Josedeodo",
            "picks": [
              {
                "championId": "Vi",
                "count": 8,
                "of": 41
              },
              {
                "championId": "XinZhao",
                "count": 6,
                "of": 41
              },
              {
                "championId": "Sejuani",
                "count": 5,
                "of": 41
              }
            ]
          },
          {
            "role": "mid",
            "player": "Quid",
            "picks": [
              {
                "championId": "Orianna",
                "count": 10,
                "of": 41
              },
              {
                "championId": "Taliyah",
                "count": 6,
                "of": 41
              },
              {
                "championId": "Azir",
                "count": 5,
                "of": 41
              }
            ]
          },
          {
            "role": "bot",
            "player": "Yeon",
            "picks": [
              {
                "championId": "Varus",
                "count": 11,
                "of": 41
              },
              {
                "championId": "Kaisa",
                "count": 8,
                "of": 41
              },
              {
                "championId": "Ezreal",
                "count": 6,
                "of": 41
              }
            ]
          },
          {
            "role": "support",
            "player": "CoreJJ",
            "picks": [
              {
                "championId": "Rell",
                "count": 9,
                "of": 41
              },
              {
                "championId": "Nautilus",
                "count": 8,
                "of": 41
              },
              {
                "championId": "Alistar",
                "count": 6,
                "of": 41
              }
            ]
          }
        ]
      },
      {
        "game": 5,
        "games": 1,
        "bans": [
          {
            "championId": "Corki",
            "count": 1,
            "of": 1
          },
          {
            "championId": "Poppy",
            "count": 1,
            "of": 1
          },
          {
            "championId": "Jayce",
            "count": 1,
            "of": 1
          }
        ],
        "picks": [
          {
            "role": "top",
            "player": "Morgan",
            "picks": [
              {
                "championId": "Sion",
                "count": 1,
                "of": 1
              }
            ]
          },
          {
            "role": "jungle",
            "player": "Josedeodo",
            "picks": [
              {
                "championId": "Nidalee",
                "count": 1,
                "of": 1
              }
            ]
          },
          {
            "role": "mid",
            "player": "Quid",
            "picks": [
              {
                "championId": "Hwei",
                "count": 1,
                "of": 1
              }
            ]
          },
          {
            "role": "bot",
            "player": "Yeon",
            "picks": [
              {
                "championId": "Draven",
                "count": 1,
                "of": 1
              }
            ]
          },
          {
            "role": "support",
            "player": "CoreJJ",
            "picks": [
              {
                "championId": "Braum",
                "count": 1,
                "of": 1
              }
            ]
          }
        ]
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
