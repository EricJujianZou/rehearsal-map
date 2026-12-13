// Checks on the committed engine output: the generated sample sheet and the hand-kept aliases
// resolve against the real data/pro/champions.json, as the demo story needs.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { aliasIndex, getSampleSheet, isChampion, setSnapshotData } from "../snapshot";
import { parseImport, type ParseOptions } from "./parse";
import { resolveCell } from "./resolve";

let opts: ParseOptions;
beforeAll(() => {
  setSnapshotData(null);
  opts = { index: aliasIndex(), isChampion, today: "2027-01-06" };
});

describe("committed sample sheet", () => {
  it("parses to 40 games, 3 flagged cells and 2 skipped lines", () => {
    const { name, text } = getSampleSheet();
    expect(name).toBe("sample-scrims.tsv");
    const { preview } = parseImport(text, [], opts);
    expect(preview.games).toBe(40);
    expect(preview.flagged).toBe(3);
    expect(preview.skippedRows).toHaveLength(2);
    expect(preview.columns.map((c) => c.kind)).toEqual([
      "date", "partner", "side", "result", "top", "jungle", "mid", "bot", "support", "ignored",
    ]);
  });

  it("flags exactly the three demo cells, each with the right first suggestion", () => {
    const { preview } = parseImport(getSampleSheet().text, [], opts);
    const flagged = preview.rows.flatMap((r) =>
      r.cells.filter((c) => c.state === "flagged").map((c) => ({ row: r.row, ...c })),
    );
    expect(flagged.map((c) => [c.role, c.raw, c.suggestions[0]])).toEqual(
      expect.arrayContaining([
        ["jungle", "Sejuanni", "Sejuani"],
        ["support", "Naut/Rell", "Nautilus"],
        ["mid", "Kas", "Kassadin"],
      ]),
    );
    expect(flagged.find((c) => c.raw === "Naut/Rell")!.suggestions).toEqual(["Nautilus", "Rell"]);
  });

  it("has every row dated, sided and scored, and leaves nothing flagged after the 3 fixes", () => {
    const { text } = getSampleSheet();
    const first = parseImport(text, [], opts).preview;
    const fixes = first.rows.flatMap((r) =>
      r.cells
        .filter((c) => c.state === "flagged")
        .map((c) => ({ row: r.row, role: c.role, championId: c.suggestions[0] })),
    );
    const { preview, rejected } = parseImport(text, fixes, opts);
    expect(rejected).toEqual([]);
    expect(preview.flagged).toBe(0);
    for (const r of preview.rows) {
      expect(r.playedOn).toMatch(/^2026-12-(1[4-9]|2\d)$/);
      expect(r.side).not.toBeNull();
      expect(r.result).not.toBeNull();
      expect(r.cells.every((c) => c.championId !== null)).toBe(true);
    }
  });
});

describe("engine/aliases.txt", () => {
  it("every alias resolves to its champion", () => {
    const lines = readFileSync(path.join(process.cwd(), "engine", "aliases.txt"), "utf8")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
    expect(lines.length).toBeGreaterThanOrEqual(19);
    for (const line of lines) {
      const [alias, id] = line.split("=").map((s) => s.trim());
      const res = resolveCell(alias, opts.index);
      expect({ alias, state: res.state, championId: res.championId }).toEqual({ alias, state: "ok", championId: id });
    }
  });
});
