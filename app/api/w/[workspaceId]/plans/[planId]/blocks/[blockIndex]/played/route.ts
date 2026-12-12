// Stub written by the scaffolder from the ARCH.md example for POST /api/w/{workspaceId}/plans/{planId}/blocks/{blockIndex}/played.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { MarkPlayedResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: MarkPlayedResponse = {
    "plan": {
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
          "playedAt": "2027-01-07T01:12:09Z"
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
    },
    "coverage": {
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
      "unrehearsed": 5,
      "thin": 15,
      "cells": [
        {
          "role": "jungle",
          "game": 4,
          "champions": [
            {
              "championId": "Nidalee",
              "p": 0.18,
              "officialGames": 2,
              "scrimGames": 1,
              "scrimWins": 1,
              "scrimLosses": 0,
              "status": "thin"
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
              "scrimGames": 1,
              "scrimWins": 0,
              "scrimLosses": 1,
              "status": "thin"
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
    }
  };

export function POST() {
  return Response.json(example, { status: 200, headers: { "x-stub": "1" } });
}
