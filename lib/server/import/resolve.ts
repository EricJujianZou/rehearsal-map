// Champion cells: aliases, Damerau-Levenshtein and prefix candidates (ARCH parser rule 7).

/** Lower case letters and digits only, accents removed: "Kai'Sa" becomes "kaisa". */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Alphabetical order for champion ids that does not depend on the server locale. */
export function compareIds(a: string, b: string): number {
  const la = a.toLowerCase();
  const lb = b.toLowerCase();
  if (la !== lb) return la < lb ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export interface AliasIndex {
  /** Normalized alias to champion id. */
  aliases: ReadonlyMap<string, string>;
  /** Official games per champion across the snapshot, for ranking candidates. */
  officialGames: ReadonlyMap<string, number>;
}

export interface CellResolution {
  championId: string | null;
  state: "ok" | "flagged" | "empty";
  suggestions: string[];
}

const EMPTY_TEXT = new Set(["", "-", "x", "–", "—"]);
const MAX_SUGGESTIONS = 3;

export function resolveCell(raw: string, index: AliasIndex): CellResolution {
  const text = raw.trim();
  if (EMPTY_TEXT.has(text.toLowerCase())) return { championId: null, state: "empty", suggestions: [] };

  if (/[/,+]/.test(text)) {
    const suggestions: string[] = [];
    for (const part of text.split(/[/,+]/)) {
      const n = normalize(part);
      if (n === "") continue;
      const id = index.aliases.get(n) ?? candidates(n, index)[0];
      if (id && !suggestions.includes(id)) suggestions.push(id);
    }
    return { championId: null, state: "flagged", suggestions: suggestions.slice(0, MAX_SUGGESTIONS) };
  }

  const n = normalize(text);
  const exact = n === "" ? undefined : index.aliases.get(n);
  if (exact) return { championId: exact, state: "ok", suggestions: [] };
  return {
    championId: null,
    state: "flagged",
    suggestions: n === "" ? [] : candidates(n, index).slice(0, MAX_SUGGESTIONS),
  };
}

/**
 * Champions whose aliases are within distance 2 of the text (1 when it has 4 characters or fewer),
 * or start with the text (3 characters or more). Closest first; a prefix-only match ranks after every
 * distance match. Ties go to more official games, then champion id.
 */
export function candidates(n: string, index: AliasIndex): string[] {
  const maxDist = n.length <= 4 ? 1 : 2;
  const prefixScore = maxDist + 1;
  const best = new Map<string, number>();
  for (const [alias, id] of index.aliases) {
    let score = Infinity;
    if (Math.abs(alias.length - n.length) <= maxDist) {
      const d = osaDistance(n, alias);
      if (d <= maxDist) score = d;
    }
    if (score === Infinity && n.length >= 3 && alias.startsWith(n)) score = prefixScore;
    if (score === Infinity) continue;
    const prev = best.get(id);
    if (prev === undefined || score < prev) best.set(id, score);
  }
  const games = (id: string) => index.officialGames.get(id) ?? 0;
  return [...best.entries()]
    .sort((a, b) => a[1] - b[1] || games(b[0]) - games(a[0]) || compareIds(a[0], b[0]))
    .map(([id]) => id);
}

/** Damerau-Levenshtein distance, optimal string alignment variant (adjacent swaps count 1). */
export function osaDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) d[i][0] = i;
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, d[i - 2][j - 2] + 1);
      }
      d[i][j] = v;
    }
  }
  return d[a.length][b.length];
}
