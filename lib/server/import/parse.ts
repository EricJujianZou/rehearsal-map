// Pasted scrim sheet to ImportPreview (ARCH parser rules 1-8): delimiter, header row, rows, fixes.
import type {
  CellFix,
  ColumnKind,
  DetectedColumn,
  GameResult,
  ImportPreview,
  ParsedCell,
  ParsedRow,
  Role,
  Side,
} from "@/lib/types";
import { ROLES } from "@/lib/types";
import { HttpError, badRequest, isRecord } from "../http";
import { parseDate } from "./dates";
import { resolveCell, type AliasIndex } from "./resolve";

export const MAX_CHARS = 200_000;
export const MAX_LINES = 500;
export const NO_HEADER_MESSAGE = "No header row with 3 role columns in the first 3 lines";

export type Delimiter = "\t" | ";" | ",";

export interface SheetRecord {
  /** 1-based line number where the record starts. */
  line: number;
  fields: string[];
}

export interface ParseOptions {
  index: AliasIndex;
  /** True for a known champion id, for checking fixes. Defaults to every champion the alias table names. */
  isChampion?: (id: string) => boolean;
  /** "YYYY-MM-DD" used for dates without a year; defaults to the server date. */
  today?: string;
}

export interface RejectedFix {
  fix: CellFix;
  reason: string;
}

export interface ParseResult {
  preview: ImportPreview;
  /** Fixes that name a line that is not a game, or an unknown champion. */
  rejected: RejectedFix[];
}

const HEADER_KINDS: Record<string, ColumnKind> = {
  top: "top", toplane: "top", t: "top",
  jungle: "jungle", jg: "jungle", jng: "jungle", jgl: "jungle", j: "jungle",
  mid: "mid", middle: "mid", midlane: "mid", m: "mid",
  bot: "bot", adc: "bot", ad: "bot", bottom: "bot", marksman: "bot", b: "bot",
  support: "support", sup: "support", supp: "support", s: "support",
  date: "date", day: "date",
  partner: "partner", opponent: "partner", vs: "partner", team: "partner", against: "partner", scrimpartner: "partner",
  side: "side",
  result: "result", wl: "result", win: "result", outcome: "result",
};

export function headerKind(text: string): ColumnKind {
  return HEADER_KINDS[text.toLowerCase().replace(/[^a-z]/g, "")] ?? "ignored";
}

function isRole(kind: ColumnKind): kind is Role {
  return (ROLES as readonly string[]).includes(kind);
}

/** Distinct roles named by the fields of a line. */
function roleHeaderCount(fields: string[]): number {
  const roles = new Set<Role>();
  for (const f of fields) {
    const k = headerKind(f);
    if (isRole(k)) roles.add(k);
  }
  return roles.size;
}

function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

/** Tab when any line has a tab, else ";" when the first 5 lines have more ";" than ",", else ",". */
export function detectDelimiter(text: string): Delimiter {
  if (text.includes("\t")) return "\t";
  const head = splitLines(text).slice(0, 5).join("\n");
  const semis = head.split(";").length - 1;
  const commas = head.split(",").length - 1;
  return semis > commas ? ";" : ",";
}

/** Index of the quote that closes a quoted field opened before `from`, or -1 when it never closes cleanly. */
function closingQuote(text: string, from: number, delimiter: string): number {
  let j = from;
  for (;;) {
    const q = text.indexOf('"', j);
    if (q === -1) return -1;
    if (text[q + 1] === '"') {
      j = q + 2;
      continue;
    }
    const next = text[q + 1];
    if (next === undefined || next === delimiter || next === "\n" || next === "\r") return q;
    return -1;
  }
}

/**
 * Splits text into records. A field that starts with a double quote (after optional spaces) runs to
 * the matching quote, may hold delimiters and line breaks, and reads "" as one quote. A quote that
 * never closes cleanly is kept as text.
 */
export function readRecords(text: string, delimiter: Delimiter): SheetRecord[] {
  const out: SheetRecord[] = [];
  let fields: string[] = [];
  let field = "";
  let atFieldStart = true;
  let line = 1;
  let recordLine = 1;
  let i = 0;
  while (i < text.length) {
    if (atFieldStart) {
      atFieldStart = false;
      let k = i;
      while (text[k] === " ") k++;
      if (text[k] === '"') {
        const end = closingQuote(text, k + 1, delimiter);
        if (end !== -1) {
          const inner = text.slice(k + 1, end);
          field = inner.replace(/""/g, '"');
          line += (inner.match(/\r\n|\r|\n/g) ?? []).length;
          i = end + 1;
          continue;
        }
      }
    }
    const c = text[i];
    if (c === delimiter) {
      fields.push(field);
      field = "";
      atFieldStart = true;
      i++;
    } else if (c === "\n" || c === "\r") {
      fields.push(field);
      out.push({ line: recordLine, fields });
      fields = [];
      field = "";
      atFieldStart = true;
      i += c === "\r" && text[i + 1] === "\n" ? 2 : 1;
      line++;
      recordLine = line;
    } else {
      field += c;
      i++;
    }
  }
  fields.push(field);
  out.push({ line: recordLine, fields });
  return out;
}

const isBlank = (r: SheetRecord) => r.fields.every((f) => f.trim() === "");

export function parseSide(raw: string): Side | null {
  const s = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (s === "blue" || s === "b") return "blue";
  if (s === "red" || s === "r") return "red";
  return null;
}

export function parseResult(raw: string): GameResult | null {
  const s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s === "w" || s === "win" || s === "won" || s === "1") return "win";
  if (s === "l" || s === "loss" || s === "lost" || s === "0") return "loss";
  return null;
}

/** Checks the limits: empty text is 400, over 200,000 characters or 500 lines is 413. */
export function checkLimits(text: string): void {
  if (text.trim() === "") throw badRequest("The pasted text is empty");
  if (text.length > MAX_CHARS) {
    throw new HttpError(413, "too_large", `The pasted text is over ${MAX_CHARS.toLocaleString("en-US")} characters`);
  }
  if (splitLines(text.replace(/(\r\n|\r|\n)+$/, "")).length > MAX_LINES) {
    throw new HttpError(413, "too_large", `The pasted text is over ${MAX_LINES} lines`);
  }
}

/** Parses the sheet and applies the fixes. Throws HttpError for empty text, the limits and no header. */
export function parseImport(text: string, fixes: CellFix[], opts: ParseOptions): ParseResult {
  checkLimits(text);
  const delimiter = detectDelimiter(text);
  const records = readRecords(text, delimiter);
  // Line breaks at the end of the text are not lines of the sheet.
  while (records.length > 1 && isBlank(records[records.length - 1]) && records[records.length - 1].fields.length === 1) {
    records.pop();
  }

  const firstLines = records.filter((r) => !isBlank(r)).slice(0, 3);
  const header = firstLines.find((r) => roleHeaderCount(r.fields) >= 3);
  if (!header) throw badRequest(NO_HEADER_MESSAGE);

  const columns: DetectedColumn[] = [];
  const columnOf = new Map<ColumnKind, number>();
  header.fields.forEach((raw, index) => {
    let kind = headerKind(raw);
    if (kind !== "ignored" && columnOf.has(kind)) kind = "ignored";
    if (kind !== "ignored") columnOf.set(kind, index);
    columns.push({ index, header: raw.trim(), kind });
  });

  const cellText = (r: SheetRecord, kind: ColumnKind): string => {
    const idx = columnOf.get(kind);
    return idx === undefined ? "" : (r.fields[idx] ?? "").trim();
  };

  const rows: ParsedRow[] = [];
  const skippedRows: number[] = [];
  for (const r of records) {
    if (r.line <= header.line) continue;
    if (isBlank(r) || roleHeaderCount(r.fields) >= 3) {
      skippedRows.push(r.line);
      continue;
    }
    const cells: ParsedCell[] = ROLES.map((role) => {
      const raw = cellText(r, role);
      const res = resolveCell(raw, opts.index);
      return { role, raw, championId: res.championId, state: res.state, suggestions: res.suggestions };
    });
    if (cells.every((c) => c.state === "empty")) {
      skippedRows.push(r.line);
      continue;
    }
    const partner = cellText(r, "partner");
    rows.push({
      row: r.line,
      playedOn: parseDate(cellText(r, "date"), opts.today),
      partner: partner === "" ? null : partner,
      side: parseSide(cellText(r, "side")),
      result: parseResult(cellText(r, "result")),
      cells,
    });
  }

  const rejected: RejectedFix[] = [];
  const rowByLine = new Map(rows.map((r) => [r.row, r] as const));
  for (const fix of fixes) {
    const row = rowByLine.get(fix.row);
    if (!row) {
      rejected.push({ fix, reason: `Line ${fix.row} is not a game` });
      continue;
    }
    if (!isKnownChampion(fix.championId, opts)) {
      rejected.push({ fix, reason: `Unknown champion id ${fix.championId}` });
      continue;
    }
    const cell = row.cells.find((c) => c.role === fix.role)!;
    cell.championId = fix.championId;
    cell.state = "fixed";
    cell.suggestions = [];
  }

  const flagged = rows.reduce((n, r) => n + r.cells.filter((c) => c.state === "flagged").length, 0);
  return { preview: { columns, rows, games: rows.length, flagged, skippedRows }, rejected };
}

function isKnownChampion(id: string, opts: ParseOptions): boolean {
  if (opts.isChampion) return opts.isChampion(id);
  for (const v of opts.index.aliases.values()) if (v === id) return true;
  return false;
}

/** Reads `{text, fixes}` from a request body. A missing `fixes` is []. A wrong shape is 400. */
export function readImportBody(body: Record<string, unknown>): { text: string; fixes: CellFix[] } {
  if (typeof body.text !== "string") throw badRequest("text must be a string");
  return { text: body.text, fixes: readFixes(body.fixes) };
}

export function readFixes(value: unknown): CellFix[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw badRequest("fixes must be an array");
  return value.map((f, i) => {
    if (
      !isRecord(f) ||
      typeof f.row !== "number" ||
      !Number.isInteger(f.row) ||
      typeof f.role !== "string" ||
      !(ROLES as readonly string[]).includes(f.role) ||
      typeof f.championId !== "string"
    ) {
      throw badRequest(`fixes[${i}] must be {row: integer, role: one of ${ROLES.join(", ")}, championId: string}`);
    }
    return { row: f.row, role: f.role as Role, championId: f.championId };
  });
}
