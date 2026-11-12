import {
  BASELINE_DAYS,
  daysBetween,
  detectChangepoints,
  MERGE_WINDOW_DAYS,
  PERSISTENCE_DAYS,
  type Changepoint,
  type DailyPoint,
} from "../calibration/changepoint";
import { DEFAULT_DRAWS, ratioBootstrap } from "../metrics/bootstrap";
import { hashSeed } from "../corpus/rng";
import {
  dayStatistic,
  enrollReference,
  ENROLLMENT_DAYS,
  MIN_COVERAGE,
  type CanaryReference,
} from "./statistic";
import type { CanaryObservation, CanarySet } from "./types";

/**
 * THE DAILY CANARY SERIES — the input `lib/calibration/changepoint.ts` has always wanted and
 * nothing produced. `docs/28` §5.2 makes a canary changepoint one of the three ways a model
 * transition is established, so this file is the trigger for the calibration study.
 *
 * GAPS ARE GAPS. A day the canary did not run, or ran with too little of the panel reporting, emits
 * NO POINT. It is never interpolated and never carried forward. Interpolation would manufacture
 * exactly the smoothness the detector is scanning for: a straight line drawn across an outage
 * lands three synthetic points at a level the model never produced, and if the outage brackets a
 * real transition the interpolated ramp satisfies the 3-day persistence rule on its own.
 *
 * Because `detectChangepoints` indexes points rather than dates, dropping a day would silently
 * staple two non-adjacent windows together — a 14-point "baseline" spanning six calendar weeks
 * compared against three days from the far side of an outage. So detection here runs per
 * CONTIGUOUS SEGMENT, and candidate transitions are re-checked against the calendar afterwards.
 * §5.2 says "3 consecutive days" and this is where that word is enforced.
 */

/** One missing day inside a segment is tolerated; more starts a new segment. */
export const MAX_MISSING_DAYS_IN_SEGMENT = 1;
/** A baseline window may be short by at most this many calendar days before it is not a baseline. */
export const MAX_MISSING_DAYS_IN_BASELINE = 2;

export type CanaryPoint = DailyPoint & {
  /** Share of the reference panel that reported. Always >= MIN_COVERAGE, or there is no point. */
  coverage: number;
  attempts: number;
  matches: number;
  /** Half-width of this day's 95% scenario-clustered interval. The floor is derived from these. */
  halfWidth: number;
};

export type CanarySeries = {
  provider: string;
  version: string;
  fingerprint: string;
  reference: CanaryReference;
  /** Sorted by date, enrollment days excluded, gap days absent. */
  points: CanaryPoint[];
  /** Calendar days inside the series' span with no point, listed rather than filled. */
  gaps: string[];
  /** The floor a shift must clear, from the measurement's own interval. See `detectionFloor`. */
  detectionFloor: number;
};

export type CanarySeriesOptions = {
  enrollmentDays?: number;
  minCoverage?: number;
  draws?: number;
};

const DAY_MS = 86_400_000;

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Median. Same reason as `changepoint.ts`: one bad day must not set a threshold for a whole study. */
function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * THE DETECTION FLOOR, FROM THE MEASUREMENT AND NOT FROM TASTE.
 *
 * §5.3 sets the threshold for calling a movement real at the 95% interval half-width, so that is
 * what this is: the typical half-width of a single day's agreement rate, bootstrapped over the
 * panel's scenarios (never over individual repeats — §6, repeats of one buyer situation are not
 * independent consumers).
 *
 * Single-DAY rather than the noise of the actual comparison, and that is deliberately conservative.
 * The detector compares a 3-day median against a 14-day median; the 14-day side is far better
 * estimated, so the 3-day side sets the scale, and a median of three draws has a standard error
 * near two-thirds of a single draw's. The floor is therefore roughly 1.5x wider than the shift it
 * strictly needs to clear. Missing a marginal transition costs the study one event; inventing one
 * costs it its credibility, and §8's "too few events" branch is survivable where a phantom shock
 * is not.
 *
 * Median across days rather than mean, so a thin-coverage day with a wide interval cannot raise the
 * bar for the entire study.
 */
export function detectionFloor(points: readonly CanaryPoint[]): number {
  return median(points.map((point) => point.halfWidth));
}

/**
 * Build the daily series for one provider.
 *
 * The enrollment days are NOT emitted. The reference is the modal choice over exactly those days,
 * so agreement measured on them is biased upward by construction — a winner's curse — and that
 * bias unwinds over the following fortnight as a slow downward step, which is the shape the
 * detector is looking for. Paying seven days of lead time at instrument start is much cheaper than
 * explaining a transition that is really the reference settling.
 */
export function buildCanarySeries(
  set: CanarySet,
  observations: readonly CanaryObservation[],
  provider: string,
  options: CanarySeriesOptions = {},
): CanarySeries {
  const enrollmentDayCount = options.enrollmentDays ?? ENROLLMENT_DAYS;
  const minCoverage = options.minCoverage ?? MIN_COVERAGE;
  const draws = options.draws ?? DEFAULT_DRAWS;

  const reference = enrollReference(set, observations, provider, enrollmentDayCount);
  const lastEnrollmentDay = reference.enrollmentDays[reference.enrollmentDays.length - 1]!;

  const members = new Set(set.scenarioIds);
  const mine = observations.filter(
    (o) => o.provider === provider && members.has(o.scenarioId) && o.date > lastEnrollmentDay,
  );

  const days = [...new Set(mine.map((o) => o.date))].sort();
  const points: CanaryPoint[] = [];
  const observed = new Set<string>();

  for (const date of days) {
    const stat = dayStatistic(reference, mine, date, minCoverage);
    if (stat.value === null) continue;

    /* The interval is seeded from the day's identity, not from call order, so re-deriving one day
       in isolation gives the same half-width it had inside a full backfill. */
    const seed = hashSeed(`canary:${set.fingerprint}:${provider}:${date}`);
    const interval = ratioBootstrap(stat.clusters, seed, draws);

    points.push({
      date,
      value: stat.value,
      coverage: stat.coverage,
      attempts: stat.attempts,
      matches: stat.matches,
      halfWidth: interval.halfWidth,
    });
    observed.add(date);
  }

  /* Gaps are enumerated across the emitted span only. Days before the first point are lead time,
     not a gap, and days after the last are simply the future. */
  const gaps: string[] = [];
  if (points.length > 1) {
    const last = points[points.length - 1]!.date;
    for (let date = points[0]!.date; date < last; date = addDays(date, 1)) {
      if (!observed.has(date)) gaps.push(date);
    }
  }

  return {
    provider,
    version: set.version,
    fingerprint: set.fingerprint,
    reference,
    points,
    gaps,
    detectionFloor: detectionFloor(points),
  };
}

/** The bare `{date, value}` series, exactly as `detectChangepoints` consumes it. */
export function dailySeries(series: CanarySeries): DailyPoint[] {
  return series.points.map((point) => ({ date: point.date, value: point.value }));
}

/**
 * Split into runs of days close enough to be one window.
 *
 * One missing day is tolerated inside a segment, because losing a fortnight of detection to a
 * single failed cron run is a worse failure than a baseline that spans fifteen calendar days
 * instead of fourteen. Anything longer starts a new segment, and a new segment needs its own full
 * baseline before it can report anything — which is the honest price of an outage.
 */
export function segmentSeries<T extends DailyPoint>(points: readonly T[]): T[][] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const segments: T[][] = [];
  let current: T[] = [];

  for (const point of sorted) {
    const previous = current[current.length - 1];
    if (previous && daysBetween(previous.date, point.date) > MAX_MISSING_DAYS_IN_SEGMENT + 1) {
      segments.push(current);
      current = [];
    }
    current.push(point);
  }
  if (current.length) segments.push(current);
  return segments;
}

/**
 * Does the calendar around this index actually support a §5.2 event?
 *
 * The persistence window must be three CONSECUTIVE days — that is the standard's own word, and a
 * "3-day" window assembled from days 10, 12 and 14 is a different claim. The baseline may be short
 * a couple of days without ceasing to be a fortnight's level.
 */
function windowIsSound(points: readonly DailyPoint[], index: number): boolean {
  if (index < BASELINE_DAYS || index + PERSISTENCE_DAYS > points.length) return false;

  for (let k = index; k < index + PERSISTENCE_DAYS - 1; k += 1) {
    if (daysBetween(points[k]!.date, points[k + 1]!.date) !== 1) return false;
  }
  /* Including the step from the last baseline day into the transition day: the level before and
     the level after have to be adjacent in time to be a before and an after. */
  const baselineSpan = daysBetween(points[index - BASELINE_DAYS]!.date, points[index]!.date);
  return baselineSpan <= BASELINE_DAYS + MAX_MISSING_DAYS_IN_BASELINE;
}

/**
 * Detect model transitions in a canary series.
 *
 * Per segment, then merged across segments on the §5.2 rule (inside 14 days is one event, earliest
 * date wins) — a transition must not be reported twice because an outage happened to fall in the
 * middle of it.
 */
export function detectCanaryChangepoints(
  series: CanarySeries,
  floor: number = series.detectionFloor,
): Changepoint[] {
  /* A floor of zero would make every rounding difference an event. An empty or single-day series
     has no floor to speak of, and the honest answer there is "no events", not "all of them". */
  if (!(floor > 0)) return [];

  const found: Changepoint[] = [];
  for (const segment of segmentSeries(series.points)) {
    const bare = segment.map((point) => ({ date: point.date, value: point.value }));
    for (const point of detectChangepoints(bare, floor)) {
      const index = bare.findIndex((p) => p.date === point.date);
      if (index >= 0 && windowIsSound(bare, index)) found.push(point);
    }
  }

  found.sort((a, b) => a.date.localeCompare(b.date));
  const merged: Changepoint[] = [];
  for (const point of found) {
    const last = merged[merged.length - 1];
    if (last && daysBetween(last.date, point.date) < MERGE_WINDOW_DAYS) continue;
    merged.push(point);
  }
  return merged;
}
