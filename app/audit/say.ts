/**
 * How the log bench says its numbers: counts with commas, shares as a person says them, the days a
 * log covers, and money. Each one is read off the audit or off what the reader typed.
 */

export const count = (x: number) => x.toLocaleString("en-US");

/** "visit" or "visits", by the number in front of it. */
export const visits = (n: number) => (n === 1 ? "visit" : "visits");

/** A share the way lib/audit/report.ts writes it on the page you forward: "17.5%", "6.03%". */
export function share(part: number, whole: number): string {
  if (!whole) return "0%";
  const s = part / whole;
  return `${(s * 100).toFixed(s < 0.1 ? 2 : 1)}%`;
}

/** One agent's share of every visit in a log: "6.0%", or "under 0.1%" for a handful in a big log. */
export function slice(part: number, whole: number): string {
  if (!whole || !part) return "0%";
  const p = (part / whole) * 100;
  return p < 0.1 ? "under 0.1%" : `${p.toFixed(1)}%`;
}

export const usd = (x: number) => `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A toll as it is said: "8¢" under a dollar, "$1.20" from a dollar up. */
export const toll = (cents: number) => (cents < 100 ? `${Math.round(cents * 100) / 100}¢` : usd(cents / 100));

/** "an 8¢ toll", "a 12¢ toll": the article follows how the number is said. */
export const article = (said: string) => (/^\$?(8|11\b|18\b)/.test(said) ? "an" : "a");

/** A price typed by hand, with or without its $ or ¢: a number of zero or more, or null. */
export function typed(text: string): number | null {
  const t = text.replace(/[$¢,\s]/g, "");
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) && v >= 0 ? v : null;
}

/** The paths the reader typed, split on spaces, commas and new lines. */
export const patterns = (text: string) => text.split(/[\s,]+/).filter(Boolean);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ABBR = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

type Day = { y: number; m: number; d: number };

/**
 * The day a log's own time stamp names, as the log writes it: nginx and Apache "05/Dec/2026:10:02:11
 * +0000", ISO "2026-12-05T10:02:11Z", or seconds, milliseconds or nanoseconds since 1970 (UTC).
 * Null when it is none of these.
 */
function dayOf(stamp: string): Day | null {
  const t = stamp.trim().replace(/^\[/, "");
  let hit = /^(\d{1,2})\/([A-Za-z]{3})\/(\d{4})/.exec(t);
  if (hit) {
    const m = ABBR.indexOf(hit[2].toLowerCase());
    return m < 0 ? null : real({ y: Number(hit[3]), m, d: Number(hit[1]) });
  }
  hit = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (hit) return real({ y: Number(hit[1]), m: Number(hit[2]) - 1, d: Number(hit[3]) });
  if (/^\d{10,19}$/.test(t)) {
    const n = Number(t);
    const at = new Date(t.length <= 10 ? n * 1000 : t.length <= 13 ? n : n / 1e6);
    return Number.isNaN(at.getTime()) ? null : { y: at.getUTCFullYear(), m: at.getUTCMonth(), d: at.getUTCDate() };
  }
  return null;
}

const real = (x: Day): Day | null => (x.m >= 0 && x.m < 12 && x.d >= 1 && x.d <= 31 && x.y > 1990 ? x : null);
const order = (x: Day) => x.y * 10000 + x.m * 100 + x.d;

/**
 * The days a log covers, as said after "lines of access.log": "on December 5, 2026", "from
 * December 5 to 6, 2026", "from November 30 to December 6, 2026". Null when its times can't be read.
 */
export function days(from: string | null, to: string | null): string | null {
  const a = from ? dayOf(from) : null;
  const b = to ? dayOf(to) : null;
  if (!a) return null;
  if (!b || order(a) === order(b)) return `on ${MONTHS[a.m]} ${a.d}, ${a.y}`;
  const [first, last] = order(a) < order(b) ? [a, b] : [b, a];
  if (first.y !== last.y) return `from ${MONTHS[first.m]} ${first.d}, ${first.y} to ${MONTHS[last.m]} ${last.d}, ${last.y}`;
  if (first.m !== last.m) return `from ${MONTHS[first.m]} ${first.d} to ${MONTHS[last.m]} ${last.d}, ${last.y}`;
  return `from ${MONTHS[first.m]} ${first.d} to ${last.d}, ${last.y}`;
}
