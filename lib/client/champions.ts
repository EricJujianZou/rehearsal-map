// Champion lookup from GET /api/champions, cached in memory for the page's life.

import { useEffect, useState } from "react";
import type { Champion } from "@/lib/types";
import { api } from "./api";

/**
 * Turns champion icons on or off on every tile. Set to false to show the two-letter monogram
 * everywhere, for example when the demo video must not show Riot art (PRODUCT.md Risks 2).
 */
export const SHOW_CHAMPION_ICONS = true;

export type ChampionMap = Map<string, Champion>;

let cache: Promise<ChampionMap> | null = null;

export function loadChampions(): Promise<ChampionMap> {
  if (!cache) {
    cache = api
      .champions()
      .then((r) => new Map(r.champions.map((c) => [c.id, c])))
      .catch((e: unknown) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}

/** Test hook: forget the cached list. */
export function resetChampionCache(): void {
  cache = null;
}

/** The champion map, or null until it loads. A failed load leaves tiles on their fallback names. */
export function useChampions(): ChampionMap | null {
  const [map, setMap] = useState<ChampionMap | null>(null);
  useEffect(() => {
    let alive = true;
    loadChampions().then(
      (m) => {
        if (alive) setMap(m);
      },
      () => {
        // Names fall back to the id with spaces; nothing else depends on the list.
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  return map;
}

/** "JarvanIV" becomes "Jarvan IV" when the champion list has no entry for the id. */
export function fallbackName(id: string): string {
  return id.replace(/([a-z])([A-Z0-9])/g, "$1 $2");
}

export function championName(id: string, map?: ChampionMap | null): string {
  return map?.get(id)?.name ?? fallbackName(id);
}

/** First two letters of the name, for the tile without an icon. */
export function monogram(name: string): string {
  const letters = name.replace(/[^A-Za-z]/g, "");
  if (!letters) return "?";
  return letters.charAt(0).toUpperCase() + letters.charAt(1).toLowerCase();
}

/** Lower case, letters and digits only, the same rule as Champion.aliases. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Champions whose name or an alias starts with or contains the query, best matches first. */
export function searchChampions(map: ChampionMap | null, query: string, limit = 8): Champion[] {
  if (!map) return [];
  const all = [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  const q = normalize(query);
  if (!q) return all.slice(0, limit);
  const scored: { c: Champion; score: number }[] = [];
  for (const c of all) {
    const keys = [normalize(c.name), normalize(c.id), ...c.aliases];
    let score = -1;
    for (const k of keys) {
      if (k === q) score = Math.max(score, 3);
      else if (k.startsWith(q)) score = Math.max(score, 2);
      else if (k.includes(q)) score = Math.max(score, 1);
    }
    if (score >= 0) scored.push({ c, score });
  }
  scored.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name));
  return scored.slice(0, limit).map((s) => s.c);
}
