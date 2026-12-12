// Shared types for Rehearsal Map.
// The scaffolder writes this file from ARCH.md. Only the integrator changes it.

export type Role = "top" | "jungle" | "mid" | "bot" | "support";
export const ROLES: readonly Role[] = ["top", "jungle", "mid", "bot", "support"];

export type SeriesFormat = "bo3" | "bo5";
export type GameNumber = 1 | 2 | 3 | 4 | 5;
export type Side = "blue" | "red";
export type GameResult = "win" | "loss";

/** Scrim games on a champion in one role: none = 0, thin = 1 or 2, ready = 3 or more. */
export type RehearsalStatus = "none" | "thin" | "ready";

/** A champion counts as a likely pick when its forecast probability in a game is at least this. */
export const LIKELY_PICK_THRESHOLD = 0.1;
/** Scrim games needed before a champion counts as rehearsed. */
export const READY_SCRIM_GAMES = 3;
/** Champions shown per grid cell, highest probability first. */
export const MAX_CHAMPIONS_PER_CELL = 4;

// ---------- Errors ----------

export type ErrorCode =
  | "bad_request"
  | "too_large"
  | "workspace_not_found"
  | "opponent_not_found"
  | "plan_not_found"
  | "block_not_found"
  | "block_already_played"
  | "rate_limited"
  | "internal";

export interface ApiError {
  error: { code: ErrorCode; message: string };
}

// ---------- Reference data ----------

export interface Champion {
  /** Data Dragon id, for example "JarvanIV". */
  id: string;
  /** Display name, for example "Jarvan IV". */
  name: string;
  /** "/champions/JarvanIV.png", or null when Data Dragon has no icon for it. */
  icon: string | null;
  /** Normalized aliases: lower case, letters and digits only. */
  aliases: string[];
}

export interface TeamRef {
  /** "team-liquid" */
  slug: string;
  /** Display name with any Leaguepedia disambiguation removed, "LYON (2024 American Team)" becomes "LYON". */
  name: string;
}

export interface Player {
  role: Role;
  /** Display name with any disambiguation removed, "Yeon (Sean Sung)" becomes "Yeon". */
  name: string;
  /** Official games in the snapshot in this role for this team. */
  games: number;
}

export interface SnapshotInfo {
  /** Time of the Leaguepedia fetch, from data/pro/raw/manifest.json. Fixed per snapshot so builds repeat byte for byte. */
  fetchedAt: string;
  firstGame: string;
  lastGame: string;
  latestPatch: string;
  ddragonVersion: string;
  games: number;
  source: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
}

// ---------- Workspaces ----------

export interface Workspace {
  /** "w_" plus 12 characters from [a-z0-9]. */
  id: string;
  team: TeamRef;
  /** Five players in ROLES order. */
  players: Player[];
  /** Saved scrim games, imported and played from plans. */
  scrimGames: number;
  /** Champion cells saved without a champion. */
  unresolvedCells: number;
  lastOpponent: TeamRef | null;
  latestPlanId: string | null;
  createdAt: string;
}

export interface CreateWorkspaceRequest {
  /** Defaults to "cloud9". */
  teamSlug?: string;
}

export interface CreateWorkspaceResponse {
  workspace: Workspace;
  sampleSheet: { name: string; text: string };
}

export interface WorkspaceResponse {
  workspace: Workspace;
  lastImport: { text: string; fixes: CellFix[] } | null;
  /** The plan named by workspace.latestPlanId, with playedAt set on played blocks. null when there is none. */
  latestPlan: Plan | null;
}

// ---------- Import ----------

export type ColumnKind = "date" | "partner" | "side" | "result" | Role | "ignored";

export interface DetectedColumn {
  /** 0-based column index in the pasted text. */
  index: number;
  header: string;
  kind: ColumnKind;
}

/** ok = matched an alias, fixed = set by a CellFix, flagged = needs a choice, empty = no text. */
export type CellState = "ok" | "fixed" | "flagged" | "empty";

export interface ParsedCell {
  role: Role;
  /** Cell text as pasted, trimmed. */
  raw: string;
  /** Resolved champion id, null when flagged or empty. */
  championId: string | null;
  state: CellState;
  /** Up to 3 champion ids, best first. Empty unless state is "flagged". */
  suggestions: string[];
}

export interface ParsedRow {
  /** 1-based line number in the pasted text. */
  row: number;
  /** "2026-12-14", or null when the date is missing or unreadable. */
  playedOn: string | null;
  partner: string | null;
  side: Side | null;
  result: GameResult | null;
  /** Five cells in ROLES order. */
  cells: ParsedCell[];
}

export interface CellFix {
  row: number;
  role: Role;
  championId: string;
}

export interface ImportPreviewRequest {
  text: string;
  fixes: CellFix[];
}

export interface ImportPreview {
  columns: DetectedColumn[];
  rows: ParsedRow[];
  /** Rows with at least one champion cell. */
  games: number;
  /** Cells in state "flagged". */
  flagged: number;
  /** Line numbers that are not games: blank lines, notes, repeated header rows. */
  skippedRows: number[];
}

export interface SaveScrimsRequest {
  text: string;
  fixes: CellFix[];
}

export interface SaveScrimsResponse {
  workspace: Workspace;
  saved: number;
  unresolvedCells: number;
}

// ---------- Opponents ----------

export interface OpponentSummary {
  team: TeamRef;
  games: number;
  series: number;
  lastPlayed: string;
  /** Series against the workspace team in the snapshot. */
  seriesVsUs: number;
}

export interface OpponentsResponse {
  team: TeamRef;
  /** Sorted by seriesVsUs, then lastPlayed, both descending. */
  opponents: OpponentSummary[];
  snapshot: SnapshotInfo;
}

/** count games out of "of" games. */
export interface Rate {
  championId: string;
  count: number;
  of: number;
}

export interface RolePicks {
  role: Role;
  /** The player who played this role most in games with this game number. */
  player: string;
  /** Top 3 by count. */
  picks: Rate[];
}

export interface GameTendency {
  game: GameNumber;
  /** Games with this game number in the sample. */
  games: number;
  /** Top 6 bans by count. */
  bans: Rate[];
  /** Five entries in ROLES order. */
  picks: RolePicks[];
}

export interface TeamTendencies {
  team: TeamRef;
  series: number;
  games: number;
  firstGame: string;
  lastGame: string;
  tournaments: string[];
  /** Game numbers 1 to 5. A game number with no games is left out. */
  byGame: GameTendency[];
}

export interface OpponentTendencies extends TeamTendencies {
  snapshot: SnapshotInfo;
}

// ---------- Coverage ----------

export interface ChampionCell {
  championId: string;
  /** Forecast probability that the player plays this champion in this game, 0 to 1, 2 decimals. */
  p: number;
  /** Official games of this player on this champion in this role in the snapshot. */
  officialGames: number;
  scrimGames: number;
  scrimWins: number;
  scrimLosses: number;
  status: RehearsalStatus;
}

export interface CoverageCell {
  role: Role;
  game: GameNumber;
  /** p >= LIKELY_PICK_THRESHOLD, at most MAX_CHAMPIONS_PER_CELL, p descending. May be empty. */
  champions: ChampionCell[];
}

export interface CoverageMap {
  workspaceId: string;
  team: TeamRef;
  opponent: TeamRef;
  format: SeriesFormat;
  players: Player[];
  threshold: number;
  /** Distinct (role, champion) pairs that appear in any cell. */
  likelyPicks: number;
  /** Of those, pairs with status "none". This is the focal number on the Map screen. */
  unrehearsed: number;
  /** Of those, pairs with status "thin". */
  thin: number;
  /** Roles x games in ROLES order, then game order. 25 cells for bo5, 15 for bo3. */
  cells: CoverageCell[];
  simulations: number;
  seed: number;
  snapshot: SnapshotInfo;
}

// ---------- Plans ----------

export interface PlanBlockInput {
  /** Day label from the day keys, "Mon" to "Sun". Unique within a plan. */
  label: string;
  /** Scrim games in the block, 1 to 6. */
  games: number;
}

export interface CreatePlanRequest {
  opponentSlug: string;
  format: SeriesFormat;
  /** 1 to 7 blocks, in the order they will be played. */
  blocks: PlanBlockInput[];
}

/** unrehearsed = first scrim game on it, thin = it had 1 or 2, comfort = filler from the player's official pool. */
export type PickReason = "unrehearsed" | "thin" | "comfort";

export interface PlannedPick {
  role: Role;
  championId: string;
  reason: PickReason;
  /** Highest forecast probability of this pick in any game of the format. 0 for comfort picks. */
  p: number;
  /** Game numbers where this pick is a likely pick. Empty for comfort picks. */
  forecastGames: GameNumber[];
}

export interface PlannedGame {
  /** 0-based index inside the block. */
  index: number;
  /** Five picks in ROLES order. */
  picks: PlannedPick[];
}

export interface PlanBlock {
  /** 0-based index inside the plan. */
  index: number;
  label: string;
  games: PlannedGame[];
  playedAt: string | null;
}

export interface LeftOverPick {
  role: Role;
  championId: string;
  p: number;
}

export interface Plan {
  /** "p_" plus 12 characters from [a-z0-9]. */
  id: string;
  workspaceId: string;
  opponent: TeamRef;
  format: SeriesFormat;
  createdAt: string;
  blocks: PlanBlock[];
  /** CoverageMap.unrehearsed when the plan was made. */
  unrehearsedBefore: number;
  /** Projected unrehearsed count after every block is played. */
  unrehearsedAfter: number;
  /** Likely picks still at zero scrim games after the plan, p descending. */
  leftOver: LeftOverPick[];
}

export interface MarkPlayedRequest {
  /** One entry per game in the block, in order. null when the result was not kept. */
  results: (GameResult | null)[];
}

export interface MarkPlayedResponse {
  plan: Plan;
  coverage: CoverageMap;
}

// ---------- Misc ----------

export interface HealthResponse {
  ok: true;
}

export interface ChampionsResponse {
  ddragonVersion: string;
  champions: Champion[];
}

// ---------- Engine output files (written by engine/, read by lib/server/snapshot.ts) ----------

export interface ChampionPoolEntry {
  championId: string;
  games: number;
  wins: number;
}

export interface RolePool {
  role: Role;
  /** Games descending. */
  champions: ChampionPoolEntry[];
}

export interface SnapshotTeam {
  team: TeamRef;
  /** Latest roster: per role, the player in that role in the team's most recent game. ROLES order. */
  players: Player[];
  /** Official games of the latest roster player per role, ROLES order. */
  pools: RolePool[];
  games: number;
  series: number;
  lastPlayed: string;
}

export interface ForecastChampion {
  championId: string;
  /** 3 decimals. Only p >= 0.02 is stored. */
  p: number;
}

export interface ForecastGame {
  game: GameNumber;
  champions: ForecastChampion[];
}

export interface ForecastRole {
  role: Role;
  /** Games 1 to 5. */
  games: ForecastGame[];
}

export interface SnapshotForecast {
  /** Slug of the team whose players are forecast. */
  team: string;
  /** Slug of the opponent. */
  opponent: string;
  simulations: number;
  seed: number;
  /** Five entries in ROLES order. */
  roles: ForecastRole[];
}

export interface HeadToHead {
  team: string;
  opponent: string;
  series: number;
}

export interface Snapshot {
  info: SnapshotInfo;
  teams: SnapshotTeam[];
  tendencies: TeamTendencies[];
  forecasts: SnapshotForecast[];
  headToHead: HeadToHead[];
}

export interface ChampionsFile {
  ddragonVersion: string;
  champions: Champion[];
}
