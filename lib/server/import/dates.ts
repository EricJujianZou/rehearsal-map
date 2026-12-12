// Date cells (ARCH parser rule 5): YYYY-MM-DD, M/D, M/D/YY, M/D/YYYY, "Dec 14", "14 Dec".
// Slash dates are month first. A date without a year takes the latest year that puts it on or
// before `today`.
import { todayUtc } from "../ids";

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function iso(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2999 || month < 1 || month > 12 || day < 1) return null;
  if (day > daysInMonth(year, month)) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function withoutYear(month: number, day: number, today: string): string | null {
  const thisYear = Number(today.slice(0, 4));
  // Eight years back covers 29 February.
  for (let y = thisYear; y >= thisYear - 8; y--) {
    const d = iso(y, month, day);
    if (d && d <= today) return d;
  }
  return null;
}

/**
 * Reads a date cell. Returns "YYYY-MM-DD", or null when the text is empty or unreadable.
 * `today` is "YYYY-MM-DD" and defaults to the server date in UTC.
 */
export function parseDate(raw: string, today: string = todayUtc()): string | null {
  const s = raw.trim().replace(/\s+/g, " ");
  if (!s) return null;
  let m: RegExpMatchArray | null;

  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
    return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  }
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/))) {
    const month = Number(m[1]);
    const day = Number(m[2]);
    if (m[3] === undefined) return withoutYear(month, day, today);
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return iso(year, month, day);
  }
  // "Dec 14", "Dec. 14", "December 14th", optionally with ", 2026".
  if ((m = s.match(/^([A-Za-z]+)\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/))) {
    const month = MONTHS[m[1].toLowerCase()];
    if (!month) return null;
    const day = Number(m[2]);
    return m[3] ? iso(Number(m[3]), month, day) : withoutYear(month, day, today);
  }
  // "14 Dec", "14th December", optionally with " 2026".
  if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]+)\.?(?:,? (\d{4}))?$/))) {
    const month = MONTHS[m[2].toLowerCase()];
    if (!month) return null;
    const day = Number(m[1]);
    return m[3] ? iso(Number(m[3]), month, day) : withoutYear(month, day, today);
  }
  return null;
}
