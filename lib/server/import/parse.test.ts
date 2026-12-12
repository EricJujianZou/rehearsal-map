import { beforeAll, describe, expect, it } from "vitest";
import { fixtureChampions } from "@/tests/api/fixtures/champions";
import { fixtureSampleSheet } from "@/tests/api/fixtures/sample";
import { fixtureSnapshot } from "@/tests/api/fixtures/snapshot";
import { HttpError } from "../http";
import { aliasIndex, isChampion, setSnapshotData } from "../snapshot";
import { detectDelimiter, parseImport, readFixes, readRecords, type ParseOptions } from "./parse";

let opts: ParseOptions;
beforeAll(() => {
  setSnapshotData({ snapshot: fixtureSnapshot, champions: fixtureChampions });
  opts = { index: aliasIndex(), isChampion, today: "2026-12-12" };
});

const cells = (text: string, row: number) =>
  parseImport(text, [], opts).preview.rows.find((r) => r.row === row)!.cells;

function expectHttpError(fn: () => unknown, status: number, code: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(HttpError);
    expect((e as HttpError).status).toBe(status);
    expect((e as HttpError).code).toBe(code);
    return;
  }
  throw new Error("expected an HttpError");
}

describe("sample sheet fixture", () => {
  it("parses to 5 games, 3 flagged cells and 2 skipped lines", () => {
    const { preview } = parseImport(fixtureSampleSheet, [], opts);
    expect(preview.games).toBe(5);
    expect(preview.flagged).toBe(3);
    expect(preview.skippedRows).toEqual([5, 6]);
    expect(preview.rows.map((r) => r.row)).toEqual([2, 3, 4, 7, 8]);
  });

  it("detects the columns of the contract example", () => {
    const { preview } = parseImport(fixtureSampleSheet, [], opts);
    expect(preview.columns).toEqual([
      { index: 0, header: "Date", kind: "date" },
      { index: 1, header: "Partner", kind: "partner" },
      { index: 2, header: "Side", kind: "side" },
      { index: 3, header: "Result", kind: "result" },
      { index: 4, header: "Top", kind: "top" },
      { index: 5, header: "Jungle", kind: "jungle" },
      { index: 6, header: "Mid", kind: "mid" },
      { index: 7, header: "ADC", kind: "bot" },
      { index: 8, header: "Support", kind: "support" },
      { index: 9, header: "Notes", kind: "ignored" },
    ]);
  });

  it("matches the contract example for line 3", () => {
    const row = parseImport(fixtureSampleSheet, [], opts).preview.rows[1];
    expect(row).toEqual({
      row: 3,
      playedOn: "2025-12-14",
      partner: "FlyQuest",
      side: "red",
      result: "loss",
      cells: [
        { role: "top", raw: "Ksante", championId: "KSante", state: "ok", suggestions: [] },
        { role: "jungle", raw: "Sejuanni", championId: null, state: "flagged", suggestions: ["Sejuani"] },
        { role: "mid", raw: "TF", championId: "TwistedFate", state: "ok", suggestions: [] },
        { role: "bot", raw: "MF", championId: "MissFortune", state: "ok", suggestions: [] },
        { role: "support", raw: "Naut/Rell", championId: null, state: "flagged", suggestions: ["Nautilus", "Rell"] },
      ],
    });
  });
});

describe("delimiters", () => {
  const rows = ["Top,Jungle,Mid,Bot,Support", "Rumble,J4,Azir,Varus,Rell"];

  it("uses tab when any line has a tab", () => {
    expect(detectDelimiter("a,b,c\nd\te")).toBe("\t");
    const { preview } = parseImport(rows.join("\n").replace(/,/g, "\t"), [], opts);
    expect(preview.games).toBe(1);
    expect(preview.rows[0].cells.map((c) => c.championId)).toEqual(["Rumble", "JarvanIV", "Azir", "Varus", "Rell"]);
  });

  it("uses a comma by default", () => {
    expect(detectDelimiter(rows.join("\n"))).toBe(",");
    const { preview } = parseImport(rows.join("\n"), [], opts);
    expect(preview.rows[0].cells.map((c) => c.championId)).toEqual(["Rumble", "JarvanIV", "Azir", "Varus", "Rell"]);
  });

  it("uses a semicolon when the first 5 lines have more of them than commas", () => {
    const text = "Date;Top;Jungle;Mid;Bot;Support;Notes\n14 Dec;Rumble;Vi;Azir;Varus;Rell;one, two";
    expect(detectDelimiter(text)).toBe(";");
    const { preview } = parseImport(text, [], opts);
    expect(preview.rows[0].playedOn).toBe("2025-12-14");
    expect(preview.rows[0].cells.map((c) => c.championId)).toEqual(["Rumble", "Vi", "Azir", "Varus", "Rell"]);
  });

  it("reads double-quoted CSV fields with commas, quotes and line breaks", () => {
    expect(readRecords('a,"b, c","say ""hi""",d\n"x\ny",z', ",")).toEqual([
      { line: 1, fields: ["a", "b, c", 'say "hi"', "d"] },
      { line: 2, fields: ["x\ny", "z"] },
    ]);
    const text = 'Partner,Top,Jungle,Mid,Bot,Support,Notes\n"Team Liquid, Academy","Rumble",J4,Azir,Varus,Rell,"long\nnote"\nFlyQuest,Gnar,Vi,Azir,Varus,Rell,';
    const { preview } = parseImport(text, [], opts);
    expect(preview.rows.map((r) => [r.row, r.partner])).toEqual([
      [2, "Team Liquid, Academy"],
      [4, "FlyQuest"],
    ]);
    expect(preview.rows[0].cells[0].championId).toBe("Rumble");
  });

  it("keeps a quote that never closes as text", () => {
    expect(readRecords('a,"b\nc,d', ",")).toEqual([
      { line: 1, fields: ["a", '"b'] },
      { line: 2, fields: ["c", "d"] },
    ]);
  });
});

describe("header row", () => {
  const game = "Rumble\tJ4\tAzir\tVarus\tRell";

  it("is found on line 2", () => {
    const { preview } = parseImport(`C9 scrims week 50\nTop\tJungle\tMid\tADC\tSupport\n${game}`, [], opts);
    expect(preview.rows.map((r) => r.row)).toEqual([3]);
  });

  it("is found on line 3, counting only non-empty lines", () => {
    const { preview } = parseImport(`C9 scrims\n\nweek 50\n\nT\tJG\tM\tB\tS\n${game}`, [], opts);
    expect(preview.columns.map((c) => c.kind)).toEqual(["top", "jungle", "mid", "bot", "support"]);
    expect(preview.rows.map((r) => r.row)).toEqual([6]);
  });

  it("is not looked for past the first 3 non-empty lines", () => {
    expectHttpError(() => parseImport(`a\nb\nc\nTop\tJungle\tMid\n${game}`, [], opts), 400, "bad_request");
  });

  it("needs 3 role columns", () => {
    expectHttpError(() => parseImport(`Date\tTop\tJungle\tNotes\n1/1\tRumble\tVi\tx`, [], opts), 400, "bad_request");
  });

  it("matches headers case-insensitively on letters only and keeps the first column of a kind", () => {
    const { preview } = parseImport("W/L\tScrim Partner\tTOP\tjg.\tMid Lane\tad\tSupp\tTop\n1\tFQ\tRumble\tVi\tAzir\tVarus\tRell\tGnar", [], opts);
    expect(preview.columns.map((c) => c.kind)).toEqual(["result", "partner", "top", "jungle", "mid", "bot", "support", "ignored"]);
    expect(preview.rows[0].result).toBe("win");
    expect(preview.rows[0].cells[0].championId).toBe("Rumble");
  });
});

describe("rows", () => {
  it("skips blank lines, repeated headers and lines with every role cell empty", () => {
    const text = "Date\tTop\tJungle\tMid\tADC\tSupport\n12/1\tRumble\tVi\tAzir\tVarus\tRell\n\nWeek 2\nDate\tTop\tJungle\tMid\tADC\tSupport\n12/2\t-\tx\t\t-\t\n12/3\tGnar\t\tAzir\tVarus\tRell";
    const { preview } = parseImport(text, [], opts);
    expect(preview.skippedRows).toEqual([3, 4, 5, 6]);
    expect(preview.rows.map((r) => r.row)).toEqual([2, 7]);
    expect(preview.rows[1].cells[1]).toEqual({ role: "jungle", raw: "", championId: null, state: "empty", suggestions: [] });
  });

  it("does not count line breaks at the end of the text as lines", () => {
    const { preview } = parseImport("Top,Jungle,Mid\nRumble,Vi,Azir\n\n\n", [], opts);
    expect(preview.skippedRows).toEqual([]);
    expect(preview.games).toBe(1);
  });

  it("reads side and result", () => {
    const text = [
      "Side\tResult\tTop\tJungle\tMid",
      "Blue\tW\tRumble\tVi\tAzir",
      "b\twin\tRumble\tVi\tAzir",
      "RED\twon\tRumble\tVi\tAzir",
      "r\t1\tRumble\tVi\tAzir",
      "purple\tL\tRumble\tVi\tAzir",
      "\tloss\tRumble\tVi\tAzir",
      "\tlost\tRumble\tVi\tAzir",
      "\t0\tRumble\tVi\tAzir",
      "\tdraw\tRumble\tVi\tAzir",
    ].join("\n");
    const { preview } = parseImport(text, [], opts);
    expect(preview.rows.map((r) => r.side)).toEqual(["blue", "blue", "red", "red", null, null, null, null, null]);
    expect(preview.rows.map((r) => r.result)).toEqual(["win", "win", "win", "win", "loss", "loss", "loss", "loss", null]);
  });

  it("fills missing roles and short lines with empty cells", () => {
    const { preview } = parseImport("Top,Jungle,Mid,Notes\nRumble", [], opts);
    expect(preview.rows[0].cells.map((c) => c.state)).toEqual(["ok", "empty", "empty", "empty", "empty"]);
  });
});

describe("champion cells", () => {
  const sheet = (cell: string) => `Top\tJungle\tMid\tADC\tSupport\nRumble\tVi\t${cell}\tVarus\tRell`;
  const mid = (cell: string) => cells(sheet(cell), 2)[2];

  it("matches aliases exactly after normalizing", () => {
    expect(mid("Twisted Fate").championId).toBe("TwistedFate");
    expect(mid("tf").championId).toBe("TwistedFate");
    expect(mid("K'Sante").championId).toBe("KSante");
    expect(mid("ORI").state).toBe("ok");
  });

  it("treats -, x and nothing as empty", () => {
    for (const t of ["-", "x", "X", ""]) expect(mid(t).state).toBe("empty");
  });

  it("gives Naut/Rell two suggestions, and handles , and +", () => {
    expect(mid("Naut/Rell")).toMatchObject({ state: "flagged", championId: null, suggestions: ["Nautilus", "Rell"] });
    expect(mid("Azir, Orianna").suggestions).toEqual(["Azir", "Orianna"]);
    expect(mid("Vi+J4").suggestions).toEqual(["Vi", "JarvanIV"]);
  });

  it("suggests the champion for a misspelling", () => {
    expect(mid("Sejuanni")).toMatchObject({ state: "flagged", suggestions: ["Sejuani"] });
    expect(mid("Oriana").suggestions[0]).toBe("Orianna");
    expect(mid("Azri").suggestions[0]).toBe("Azir");
  });

  it("suggests the champion for a prefix of 3 letters or more", () => {
    expect(mid("Kas")).toMatchObject({ state: "flagged", suggestions: ["Kassadin"] });
    expect(mid("Twist").suggestions).toEqual(["TwistedFate"]);
    expect(mid("Ka").suggestions).not.toContain("Kassadin");
  });

  it("flags text with no candidate with no suggestions", () => {
    expect(mid("Zzzzzzz")).toMatchObject({ state: "flagged", championId: null, suggestions: [] });
  });
});

describe("fixes", () => {
  it("set state fixed and the champion, after parsing", () => {
    const { preview, rejected } = parseImport(
      fixtureSampleSheet,
      [
        { row: 3, role: "jungle", championId: "Sejuani" },
        { row: 2, role: "top", championId: "Gnar" },
      ],
      opts,
    );
    expect(rejected).toEqual([]);
    expect(preview.flagged).toBe(2);
    expect(preview.rows[1].cells[1]).toEqual({ role: "jungle", raw: "Sejuanni", championId: "Sejuani", state: "fixed", suggestions: [] });
    expect(preview.rows[0].cells[0]).toMatchObject({ raw: "Rumble", championId: "Gnar", state: "fixed" });
  });

  it("reports fixes for an unknown champion or a line that is not a game", () => {
    const { preview, rejected } = parseImport(
      fixtureSampleSheet,
      [
        { row: 3, role: "jungle", championId: "NotAChampion" },
        { row: 5, role: "top", championId: "Gnar" },
      ],
      opts,
    );
    expect(rejected.map((r) => r.fix.row)).toEqual([3, 5]);
    expect(preview.flagged).toBe(3);
  });

  it("must have the CellFix shape", () => {
    expect(readFixes(undefined)).toEqual([]);
    expectHttpError(() => readFixes({}), 400, "bad_request");
    expectHttpError(() => readFixes([{ row: 1.5, role: "top", championId: "Gnar" }]), 400, "bad_request");
    expectHttpError(() => readFixes([{ row: 1, role: "adc", championId: "Gnar" }]), 400, "bad_request");
  });
});

describe("limits", () => {
  it("rejects empty text with 400", () => {
    expectHttpError(() => parseImport("  \n ", [], opts), 400, "bad_request");
  });

  it("rejects text over 200,000 characters with 413", () => {
    expectHttpError(() => parseImport("Top,Jungle,Mid\n" + "x".repeat(200_000), [], opts), 413, "too_large");
  });

  it("rejects text over 500 lines with 413", () => {
    const header = "Top,Jungle,Mid";
    expect(() => parseImport([header, ...Array(499).fill("Rumble,Vi,Azir")].join("\n") + "\n", [], opts)).not.toThrow();
    expectHttpError(() => parseImport([header, ...Array(500).fill("Rumble,Vi,Azir")].join("\n"), [], opts), 413, "too_large");
  });
});
