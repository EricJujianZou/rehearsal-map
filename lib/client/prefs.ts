// Small values kept in localStorage, with change listeners so the header and footer update
// when a screen learns something new (last opponent, snapshot dates, team names).

import { useSyncExternalStore } from "react";
import type { SnapshotInfo, TeamRef } from "@/lib/types";

export const KEYS = {
  workspace: "rehearsal-map.workspace",
  theme: "rehearsal-map.theme",
  sampleSheet: "rehearsal-map.sample-sheet",
  lastOpponent: "rehearsal-map.last-opponent",
  teams: "rehearsal-map.teams",
  snapshot: "rehearsal-map.snapshot",
} as const;

export function readKey(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeKey(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or storage full: the value lives for this page only.
  }
}

function readJson<T>(key: string): T | null {
  const raw = readKey(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ---------- Team names ----------

export function rememberTeams(teams: TeamRef[]): void {
  const map = readJson<Record<string, string>>(KEYS.teams) ?? {};
  let changed = false;
  for (const t of teams) {
    if (map[t.slug] !== t.name) {
      map[t.slug] = t.name;
      changed = true;
    }
  }
  if (changed) {
    writeKey(KEYS.teams, JSON.stringify(map));
    emit();
  }
}

function titleCase(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** Display name for a team slug: the saved name, else the slug in title case. */
export function teamName(slug: string): string {
  const map = readJson<Record<string, string>>(KEYS.teams);
  if (map?.[slug]) return map[slug];
  return titleCase(slug);
}

/** teamName as a hook. The server render uses the title-case slug, so hydration matches. */
export function useTeamName(slug: string): string {
  return useSyncExternalStore(
    subscribe,
    () => teamName(slug),
    () => titleCase(slug),
  );
}

// ---------- Last opponent (header Map link) ----------

export function setLastOpponent(slug: string): void {
  if (readKey(KEYS.lastOpponent) === slug) return;
  writeKey(KEYS.lastOpponent, slug);
  emit();
}

export function useLastOpponent(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readKey(KEYS.lastOpponent),
    () => null,
  );
}

// ---------- Snapshot (footer dates) ----------

let snapshotCache: { raw: string | null; value: SnapshotInfo | null } = { raw: null, value: null };

export function rememberSnapshot(snapshot: SnapshotInfo): void {
  const raw = JSON.stringify(snapshot);
  if (readKey(KEYS.snapshot) === raw) return;
  writeKey(KEYS.snapshot, raw);
  emit();
}

function readSnapshot(): SnapshotInfo | null {
  const raw = readKey(KEYS.snapshot);
  if (raw !== snapshotCache.raw) {
    let value: SnapshotInfo | null = null;
    try {
      value = raw ? (JSON.parse(raw) as SnapshotInfo) : null;
    } catch {
      value = null;
    }
    snapshotCache = { raw, value };
  }
  return snapshotCache.value;
}

export function useSnapshot(): SnapshotInfo | null {
  return useSyncExternalStore(subscribe, readSnapshot, () => null);
}

// ---------- Sample sheet ----------

export interface SampleSheet {
  name: string;
  text: string;
}

export function rememberSampleSheet(sheet: SampleSheet): void {
  writeKey(KEYS.sampleSheet, JSON.stringify(sheet));
}

export function readSampleSheet(): SampleSheet | null {
  return readJson<SampleSheet>(KEYS.sampleSheet);
}
