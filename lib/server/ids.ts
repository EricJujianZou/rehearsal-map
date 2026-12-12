// Random ids and server times.
import { randomBytes } from "node:crypto";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** prefix plus 12 characters from [a-z0-9], from crypto.randomBytes without modulo bias. */
export function randomId(prefix: string, length = 12): string {
  let out = prefix;
  while (out.length < prefix.length + length) {
    for (const byte of randomBytes(length * 2)) {
      // 252 = 7 * 36: bytes at or above it would bias the first characters.
      if (byte >= 252) continue;
      out += ALPHABET[byte % 36];
      if (out.length === prefix.length + length) break;
    }
  }
  return out;
}

/** ISO 8601 UTC time without milliseconds, for example "2027-01-06T17:02:11Z". */
export function nowIso(date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/** Server date in UTC, "YYYY-MM-DD". */
export function todayUtc(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
