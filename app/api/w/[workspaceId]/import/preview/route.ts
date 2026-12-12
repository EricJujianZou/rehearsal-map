// Stub written by the scaffolder from the ARCH.md example for POST /api/w/{workspaceId}/import/preview.
// The backend builder replaces it. The x-stub header tells the API smoke test to skip.
import type { ImportPreview } from "@/lib/types";

export const dynamic = "force-dynamic";

const example: ImportPreview = {
    "columns": [
      {
        "index": 0,
        "header": "Date",
        "kind": "date"
      },
      {
        "index": 1,
        "header": "Partner",
        "kind": "partner"
      },
      {
        "index": 2,
        "header": "Side",
        "kind": "side"
      },
      {
        "index": 3,
        "header": "Result",
        "kind": "result"
      },
      {
        "index": 4,
        "header": "Top",
        "kind": "top"
      },
      {
        "index": 5,
        "header": "Jungle",
        "kind": "jungle"
      },
      {
        "index": 6,
        "header": "Mid",
        "kind": "mid"
      },
      {
        "index": 7,
        "header": "ADC",
        "kind": "bot"
      },
      {
        "index": 8,
        "header": "Support",
        "kind": "support"
      },
      {
        "index": 9,
        "header": "Notes",
        "kind": "ignored"
      }
    ],
    "rows": [
      {
        "row": 2,
        "playedOn": "2026-12-14",
        "partner": "FlyQuest",
        "side": "blue",
        "result": "win",
        "cells": [
          {
            "role": "top",
            "raw": "Rumble",
            "championId": "Rumble",
            "state": "ok",
            "suggestions": []
          },
          {
            "role": "jungle",
            "raw": "J4",
            "championId": "JarvanIV",
            "state": "ok",
            "suggestions": []
          },
          {
            "role": "mid",
            "raw": "Azir",
            "championId": "Azir",
            "state": "ok",
            "suggestions": []
          },
          {
            "role": "bot",
            "raw": "Varus",
            "championId": "Varus",
            "state": "ok",
            "suggestions": []
          },
          {
            "role": "support",
            "raw": "Rell",
            "championId": "Rell",
            "state": "ok",
            "suggestions": []
          }
        ]
      },
      {
        "row": 3,
        "playedOn": "2026-12-14",
        "partner": "FlyQuest",
        "side": "red",
        "result": "loss",
        "cells": [
          {
            "role": "top",
            "raw": "Ksante",
            "championId": "KSante",
            "state": "ok",
            "suggestions": []
          },
          {
            "role": "jungle",
            "raw": "Sejuanni",
            "championId": null,
            "state": "flagged",
            "suggestions": [
              "Sejuani"
            ]
          },
          {
            "role": "mid",
            "raw": "TF",
            "championId": "TwistedFate",
            "state": "ok",
            "suggestions": []
          },
          {
            "role": "bot",
            "raw": "MF",
            "championId": "MissFortune",
            "state": "ok",
            "suggestions": []
          },
          {
            "role": "support",
            "raw": "Naut/Rell",
            "championId": null,
            "state": "flagged",
            "suggestions": [
              "Nautilus",
              "Rell"
            ]
          }
        ]
      }
    ],
    "games": 2,
    "flagged": 2,
    "skippedRows": []
  };

export function POST() {
  return Response.json(example, { status: 200, headers: { "x-stub": "1" } });
}
