import { describe, expect, it } from "vitest";
import { parseDate } from "./dates";

const today = "2026-12-12";

describe("parseDate", () => {
  it("reads YYYY-MM-DD", () => {
    expect(parseDate("2026-12-15", today)).toBe("2026-12-15");
    expect(parseDate("2026-2-3", today)).toBe("2026-02-03");
  });

  it("reads slash dates month first, with 2 or 4 digit years", () => {
    expect(parseDate("12/1/26", today)).toBe("2026-12-01");
    expect(parseDate("3/4/2025", today)).toBe("2025-03-04");
  });

  it("reads month names before or after the day", () => {
    expect(parseDate("Dec 10", today)).toBe("2026-12-10");
    expect(parseDate("10 Dec", today)).toBe("2026-12-10");
    expect(parseDate("december 1st", today)).toBe("2026-12-01");
    expect(parseDate("Nov. 30", today)).toBe("2026-11-30");
  });

  it("gives a date without a year the latest year on or before the server date", () => {
    expect(parseDate("12/12", today)).toBe("2026-12-12");
    expect(parseDate("12/14", today)).toBe("2025-12-14");
    expect(parseDate("Dec 14", today)).toBe("2025-12-14");
    expect(parseDate("1/5", today)).toBe("2026-01-05");
    expect(parseDate("2/29", today)).toBe("2024-02-29");
  });

  it("gives null for empty or unreadable text and impossible dates", () => {
    for (const t of ["", "  ", "soon", "13/1", "2/30/2026", "2026-13-01", "Foo 3", "32 Dec"]) {
      expect(parseDate(t, today)).toBeNull();
    }
  });

  it("defaults to the server date", () => {
    expect(parseDate("1/1")).toMatch(/^\d{4}-01-01$/);
  });
});
