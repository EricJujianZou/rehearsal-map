// Stub written by the scaffolder from the ARCH.md example for GET /api/w/{workspaceId}/coverage?opponent={slug}&format={bo3|bo5}.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { CoverageMap } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: CoverageMap = {
    "workspaceId": "w_7k2m9q4xa1bz",
    "team": {
      "slug": "cloud9",
      "name": "Cloud9"
    },
    "opponent": {
      "slug": "team-liquid",
      "name": "Team Liquid"
    },
    "format": "bo5",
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
    "threshold": 0.1,
    "likelyPicks": 31,
    "unrehearsed": 14,
    "thin": 6,
    "cells": [
      {
        "role": "jungle",
        "game": 1,
        "champions": [
          {
            "championId": "Vi",
            "p": 0.34,
            "officialGames": 14,
            "scrimGames": 6,
            "scrimWins": 4,
            "scrimLosses": 2,
            "status": "ready"
          },
          {
            "championId": "JarvanIV",
            "p": 0.21,
            "officialGames": 9,
            "scrimGames": 4,
            "scrimWins": 2,
            "scrimLosses": 2,
            "status": "ready"
          }
        ]
      },
      {
        "role": "jungle",
        "game": 4,
        "champions": [
          {
            "championId": "Nidalee",
            "p": 0.18,
            "officialGames": 2,
            "scrimGames": 0,
            "scrimWins": 0,
            "scrimLosses": 0,
            "status": "none"
          },
          {
            "championId": "Sejuani",
            "p": 0.15,
            "officialGames": 3,
            "scrimGames": 1,
            "scrimWins": 0,
            "scrimLosses": 1,
            "status": "thin"
          },
          {
            "championId": "Skarner",
            "p": 0.11,
            "officialGames": 0,
            "scrimGames": 0,
            "scrimWins": 0,
            "scrimLosses": 0,
            "status": "none"
          }
        ]
      }
    ],
    "simulations": 4000,
    "seed": 20270112,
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
