// Umami events from ARCH.md "Analytics", sent through window.umami?.track(name, data).

import type { Role, SeriesFormat } from "@/lib/types";

export interface AnalyticsEvents {
  "scrims-saved": { games: number; fixed: number };
  "opponent-opened": { opponent: string };
  "map-viewed": { opponent: string; format: SeriesFormat; unrehearsed: number };
  "plan-created": { blocks: number; games: number; after: number };
  "block-played": { block: number; unrehearsed: number };
  "champion-detail-opened": { role: Role; champion: string };
}

declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, unknown>) => void };
  }
}

export function track<K extends keyof AnalyticsEvents>(name: K, data: AnalyticsEvents[K]): void {
  try {
    window.umami?.track(name, data as unknown as Record<string, unknown>);
  } catch {
    // Analytics never breaks the page.
  }
}
