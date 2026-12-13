// A small sample sheet in the shape of data/sample/sample-scrims.tsv: 5 games, a Notes column, mixed
// date formats, nicknames, one blank line (line 5), one repeated header (line 6) and exactly 3 cells
// that need a fix: Sejuanni (misspelling), Naut/Rell (two champions), Kas (prefix of Kassadin).
const HEADER = "Date\tPartner\tSide\tResult\tTop\tJungle\tMid\tADC\tSupport\tNotes";

export const fixtureSampleSheet = [
  HEADER,
  "12/14\tFlyQuest\tBlue\tW\tRumble\tJ4\tAzir\tVarus\tRell\tgood early",
  "12/14\tFlyQuest\tRed\tL\tKsante\tSejuanni\tTF\tMF\tNaut/Rell\tlost baron fight",
  "2026-12-15\tTeam Liquid\tBlue\tW\tGnar\tVi\tOri\tKaisa\tNautilus\t",
  "",
  HEADER,
  "Dec 16\tShopify Rebellion\tRed\tW\tRumble\tXin\tKas\tEz\tAlistar\t",
  "Dec 16\tShopify Rebellion\tBlue\tL\tKSante\tVi\tAzir\tVarus\tRell\tdraft diff",
].join("\n");

/** Fixes for the 3 flagged cells, with their first suggestions. */
export const fixtureSampleFixes = [
  { row: 3, role: "jungle" as const, championId: "Sejuani" },
  { row: 3, role: "support" as const, championId: "Nautilus" },
  { row: 7, role: "mid" as const, championId: "Kassadin" },
];
