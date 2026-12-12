// Engine output read by the server: data/pro/snapshot.json, data/pro/champions.json and the sample
// sheet data/sample/sample-scrims.tsv. Each file is read on first use, never at import time, then cached.
// Tests swap in fixtures with setSnapshotData().
import { readFileSync } from "node:fs";
import path from "node:path";
import type {
  Champion,
  ChampionsFile,
  Role,
  Snapshot,
  SnapshotForecast,
  SnapshotTeam,
  TeamRef,
  TeamTendencies,
} from "@/lib/types";
import { ROLES } from "@/lib/types";
import { normalize, type AliasIndex } from "./import/resolve";

export const SAMPLE_SHEET_NAME = "sample-scrims.tsv";

interface Loaded {
  snapshot: Snapshot;
  champions: ChampionsFile;
  teams: Map<string, SnapshotTeam>;
  forecasts: Map<string, SnapshotForecast>;
  forecastTeams: Set<string>;
  tendencies: Map<string, TeamTendencies>;
  headToHead: Map<string, number>;
  championsById: Map<string, Champion>;
  aliasIndex: AliasIndex;
}

interface Override {
  snapshot: Snapshot;
  champions: ChampionsFile;
  sampleSheet?: string;
}

let cache: Loaded | null = null;
let sampleCache: string | null = null;
let override: Override | null = null;

/** Replaces the files with in-memory data (tests), or goes back to the files with null. */
export function setSnapshotData(data: Override | null): void {
  override = data;
  cache = null;
  sampleCache = null;
}

function dataFile(rel: string): string {
  return path.join(process.cwd(), "data", rel);
}

function readJsonFile<T>(rel: string): T {
  const file = dataFile(rel);
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch (e) {
    throw new Error(`Could not read data/${rel}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

function check(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(`Bad snapshot data: ${message}`);
}

function checkSnapshot(s: Snapshot): void {
  check(s && typeof s === "object" && s.info && typeof s.info === "object", "snapshot.json has no info");
  check(Array.isArray(s.teams), "snapshot.json teams is not an array");
  check(Array.isArray(s.tendencies), "snapshot.json tendencies is not an array");
  check(Array.isArray(s.forecasts), "snapshot.json forecasts is not an array");
  check(Array.isArray(s.headToHead), "snapshot.json headToHead is not an array");
  for (const t of s.teams) {
    check(t.team && typeof t.team.slug === "string", "a team has no slug");
    check(Array.isArray(t.players) && Array.isArray(t.pools), `team ${t.team.slug} has no players or pools`);
  }
  for (const f of s.forecasts) {
    check(Array.isArray(f.roles) && f.roles.length === ROLES.length, `forecast ${f.team} vs ${f.opponent} needs 5 roles`);
    for (const r of f.roles) check(Array.isArray(r.games), `forecast ${f.team} vs ${f.opponent} ${r.role} has no games`);
  }
}

function checkChampions(c: ChampionsFile): void {
  check(c && typeof c === "object" && Array.isArray(c.champions), "champions.json champions is not an array");
}

const pairKey = (a: string, b: string) => `${a}|${b}`;

function load(): Loaded {
  if (cache) return cache;
  const snapshot = override ? override.snapshot : readJsonFile<Snapshot>("pro/snapshot.json");
  const champions = override ? override.champions : readJsonFile<ChampionsFile>("pro/champions.json");
  checkSnapshot(snapshot);
  checkChampions(champions);

  const teams = new Map(snapshot.teams.map((t) => [t.team.slug, t] as const));
  const forecasts = new Map(snapshot.forecasts.map((f) => [pairKey(f.team, f.opponent), f] as const));
  const forecastTeams = new Set(snapshot.forecasts.map((f) => f.team));
  const tendencies = new Map(snapshot.tendencies.map((t) => [t.team.slug, t] as const));
  const headToHead = new Map<string, number>();
  for (const h of snapshot.headToHead) {
    headToHead.set(pairKey(h.team, h.opponent), h.series);
    if (!headToHead.has(pairKey(h.opponent, h.team))) headToHead.set(pairKey(h.opponent, h.team), h.series);
  }
  const championsById = new Map(champions.champions.map((c) => [c.id, c] as const));

  // Alias table: the file's aliases plus each champion's normalized id and name. An alias that
  // maps to two champions is dropped, as the engine does.
  const aliasOwners = new Map<string, Set<string>>();
  for (const c of champions.champions) {
    for (const a of [...c.aliases, c.id, c.name]) {
      const n = normalize(a);
      if (!n) continue;
      if (!aliasOwners.has(n)) aliasOwners.set(n, new Set());
      aliasOwners.get(n)!.add(c.id);
    }
  }
  const aliases = new Map<string, string>();
  for (const [alias, owners] of aliasOwners) {
    if (owners.size === 1) aliases.set(alias, [...owners][0]);
  }

  // Official games per champion across the snapshot: every team's pools, every role.
  const officialGames = new Map<string, number>();
  for (const t of snapshot.teams) {
    for (const pool of t.pools) {
      for (const e of pool.champions) officialGames.set(e.championId, (officialGames.get(e.championId) ?? 0) + e.games);
    }
  }

  cache = {
    snapshot,
    champions,
    teams,
    forecasts,
    forecastTeams,
    tendencies,
    headToHead,
    championsById,
    aliasIndex: { aliases, officialGames },
  };
  return cache;
}

export function getSnapshot(): Snapshot {
  return load().snapshot;
}

export function getChampionsFile(): ChampionsFile {
  return load().champions;
}

export function getTeam(slug: string): SnapshotTeam | undefined {
  return load().teams.get(slug);
}

/** TeamRef for a slug: the snapshot team, else its tendencies entry, else the slug as the name. */
export function teamRef(slug: string): TeamRef {
  const l = load();
  return l.teams.get(slug)?.team ?? l.tendencies.get(slug)?.team ?? { slug, name: slug };
}

/** True when the team has at least one forecast as the forecast team. */
export function hasForecasts(slug: string): boolean {
  return load().forecastTeams.has(slug);
}

export function getForecast(team: string, opponent: string): SnapshotForecast | undefined {
  return load().forecasts.get(pairKey(team, opponent));
}

/** Forecasts with this team as the forecast team, in snapshot order. */
export function forecastsFor(team: string): SnapshotForecast[] {
  return load().snapshot.forecasts.filter((f) => f.team === team);
}

export function getTendencies(slug: string): TeamTendencies | undefined {
  return load().tendencies.get(slug);
}

/** Series between two teams in the snapshot, either order; 0 when there is no entry. */
export function headToHeadSeries(team: string, opponent: string): number {
  return load().headToHead.get(pairKey(team, opponent)) ?? 0;
}

export function getChampion(id: string): Champion | undefined {
  return load().championsById.get(id);
}

export function isChampion(id: string): boolean {
  return load().championsById.has(id);
}

export function championIds(): string[] {
  return [...load().championsById.keys()];
}

/** Normalized alias to champion id. */
export function aliasMap(): ReadonlyMap<string, string> {
  return load().aliasIndex.aliases;
}

/** Official games per champion across the snapshot. */
export function officialGamesByChampion(): ReadonlyMap<string, number> {
  return load().aliasIndex.officialGames;
}

export function aliasIndex(): AliasIndex {
  return load().aliasIndex;
}

/** Official games of the team's latest-roster player on a champion in a role. */
export function officialGames(team: SnapshotTeam, role: Role, championId: string): number {
  const pool = team.pools.find((p) => p.role === role);
  return pool?.champions.find((c) => c.championId === championId)?.games ?? 0;
}

/** The sample scrim sheet text, read on first use. */
export function getSampleSheet(): { name: string; text: string } {
  if (sampleCache === null) {
    if (override?.sampleSheet !== undefined) {
      sampleCache = override.sampleSheet;
    } else {
      const file = dataFile(path.join("sample", SAMPLE_SHEET_NAME));
      try {
        // Trailing line breaks are dropped so the pasted sheet ends on its last game.
        sampleCache = readFileSync(file, "utf8").replace(/(\r?\n)+$/, "");
      } catch (e) {
        throw new Error(`Could not read data/sample/${SAMPLE_SHEET_NAME}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  return { name: SAMPLE_SHEET_NAME, text: sampleCache };
}
