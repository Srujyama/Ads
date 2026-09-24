import { hashSeed, Rng } from "../corpus/rng";

/**
 * CANARY CHANGEPOINT DETECTION — `docs/28-calibration-preregistration.md` §5.2.
 *
 * The parameters here are not tuning knobs. They are written down in the pre-registration, and
 * changing one after seeing partner outcomes would turn the study into a search over
 * specifications — which is the exact failure the pre-registration exists to prevent. If a value
 * below has to change, it changes in a v1.1 of that document, with the reason, before the next
 * analysis runs.
 *
 * §5.2, verbatim: "a change in the daily canary series exceeding the detection floor, persisting at
 * least 3 consecutive days. A transition inside 14 days of a previous one is merged; the earlier
 * date is used."
 */

/** Consecutive days the shift must persist before it is an event and not a bad afternoon. */
export const PERSISTENCE_DAYS = 3;
/** Transitions closer together than this are one event; the earlier date wins. */
export const MERGE_WINDOW_DAYS = 14;
/** Days of history the level is compared against. */
export const BASELINE_DAYS = 14;

export type DailyPoint = { date: string; value: number };

export type Changepoint = {
  date: string;
  /** Level before and after, on the series' own scale. */
  before: number;
  after: number;
  /** Signed shift, in the same units. */
  shift: number;
  /** The floor it had to clear, carried so a reader can check the call rather than trust it. */
  floor: number;
};

/**
 * MEDIAN, NOT MEAN, AND A TEST FOUND OUT WHY.
 *
 * With a mean baseline, one bad afternoon fires TWICE: once when it lands (suppressed by the
 * persistence rule, correctly) and once more ~14 days later when it rolls out of the baseline
 * window and the level appears to drop. The second one passes persistence, because nothing after
 * it is anomalous — the anomaly is in the comparison. A detector that invents a transition every
 * time a provider has a bad day would have handed the calibration study phantom events to explain.
 *
 * A median ignores a single outlier in either window, which is the property this needs.
 */
function level(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Detect transitions in a daily canary series.
 *
 * `detectionFloor` is supplied by the caller rather than derived here, because it is a property of
 * the measurement (the interval half-width the instrument can resolve) and not of this algorithm.
 * A detector that invents its own floor can always find an event.
 */
export function detectChangepoints(
  series: DailyPoint[],
  detectionFloor: number,
): Changepoint[] {
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  const found: Changepoint[] = [];

  for (let i = BASELINE_DAYS; i + PERSISTENCE_DAYS <= sorted.length; i += 1) {
    const before = level(sorted.slice(i - BASELINE_DAYS, i).map((p) => p.value));
    const after = level(sorted.slice(i, i + PERSISTENCE_DAYS).map((p) => p.value));
    const shift = after - before;
    if (Math.abs(shift) < detectionFloor) continue;

    /* Persistence: every one of the next PERSISTENCE_DAYS stays on the same side of the floor.
       A single spike that reverts is a provider hiccup, not a version change. */
    const persists = sorted
      .slice(i, i + PERSISTENCE_DAYS)
      .every((p) => Math.sign(p.value - before) === Math.sign(shift) &&
        Math.abs(p.value - before) >= detectionFloor);
    if (!persists) continue;

    found.push({ date: sorted[i]!.date, before, after, shift, floor: detectionFloor });
  }

  /* Merge: keep the EARLIEST date in a cluster, per §5.2. */
  const merged: Changepoint[] = [];
  for (const point of found) {
    const last = merged[merged.length - 1];
    if (last && daysBetween(last.date, point.date) < MERGE_WINDOW_DAYS) continue;
    merged.push(point);
  }
  return merged;
}

export function daysBetween(a: string, b: string): number {
  return Math.abs(Date.parse(b) - Date.parse(a)) / 86_400_000;
}

/**
 * Placebo dates — §6.1. Drawn deterministically, and drawn from dates that are NOT events, so a
 * placebo cannot accidentally be a real transition. The seed is derived from the inputs so the
 * same study always draws the same placebos; a placebo set that changes per run is a second
 * researcher degree of freedom.
 */
export function placeboDates(
  series: DailyPoint[],
  events: Changepoint[],
  count = 20,
  seedLabel = "placebo",
): string[] {
  const rng = new Rng(hashSeed(`${seedLabel}:${series.length}:${events.map((e) => e.date).join(",")}`));
  const eligible = series
    .map((p) => p.date)
    .filter((date) => events.every((event) => daysBetween(event.date, date) >= MERGE_WINDOW_DAYS));

  const picked: string[] = [];
  const pool = [...eligible];
  while (picked.length < Math.min(count, pool.length)) {
    const index = Math.floor(rng.next() * pool.length);
    picked.push(pool.splice(index, 1)[0]!);
  }
  return picked.sort();
}
