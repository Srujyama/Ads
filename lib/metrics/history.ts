import { Rng } from "../corpus/rng";
import type { BrandId } from "../corpus/types";
import type { Interval } from "./bootstrap";

export type SeriesPoint = {
  week: number;
  weekStart: string;
  label: string;
  value: number;
  interval: Interval;
  methodVersion: string;
  /** True on the first run under a new method version; series are never silently rewritten. */
  methodChange: boolean;
};

export const HISTORY_WEEKS = 12;
const METHOD_CHANGE_WEEK = 6;

function weekStart(index: number, runDate: string): Date {
  const end = new Date(`${runDate}T00:00:00Z`);
  const date = new Date(end);
  date.setUTCDate(end.getUTCDate() - (HISTORY_WEEKS - 1 - index) * 7);
  return date;
}

/**
 * Twelve weekly points per brand, generated as a seeded random walk *backwards* from the current
 * corpus values.
 *
 * Anchoring at the present rather than simulating forwards is what guarantees the invariant every
 * page depends on: the last point of a sparkline is exactly the number printed beside it. Each
 * historical week is renormalised so shares still sum to one, and earlier weeks carry wider
 * intervals because earlier runs had smaller samples.
 */
export function buildHistory(
  current: Map<BrandId, { share: number; interval: Interval }>,
  runDate: string,
  seed: number,
): Map<BrandId, SeriesPoint[]> {
  const brandIds = [...current.keys()];
  const rng = new Rng(seed ^ 0x1157);

  // A persistent per-brand drift keeps the twelve weeks reading as a trend rather than as noise.
  // Scaled so that some brands clear the significance threshold in a given cycle and others do
  // not — a movers page where nothing is ever callable, or everything is, teaches nothing.
  const drift = new Map<BrandId, number>(
    brandIds.map((brandId) => [brandId, rng.range(-0.034, 0.034)]),
  );

  const raw: Map<BrandId, number[]> = new Map(
    brandIds.map((brandId) => [brandId, new Array<number>(HISTORY_WEEKS).fill(0)]),
  );

  for (const brandId of brandIds) {
    const series = raw.get(brandId)!;
    series[HISTORY_WEEKS - 1] = current.get(brandId)!.share;
    for (let week = HISTORY_WEEKS - 2; week >= 0; week -= 1) {
      const step = drift.get(brandId)! + rng.normal(0, 0.026);
      // Walk backwards in relative terms so a small brand cannot go negative.
      const previous = series[week + 1]! * Math.exp(-step);
      series[week] = Math.max(previous, 0.012);
    }
  }

  // Renormalise every historical week to sum to one. The current week is left untouched so it
  // stays byte-identical to the corpus value.
  for (let week = 0; week < HISTORY_WEEKS - 1; week += 1) {
    const total = brandIds.reduce((sum, brandId) => sum + raw.get(brandId)![week]!, 0);
    if (total <= 0) continue;
    for (const brandId of brandIds) {
      raw.get(brandId)![week] = raw.get(brandId)![week]! / total;
    }
  }

  const result = new Map<BrandId, SeriesPoint[]>();
  for (const brandId of brandIds) {
    const series = raw.get(brandId)!;
    const currentInterval = current.get(brandId)!.interval;

    result.set(
      brandId,
      series.map((value, week) => {
        const widening = 1 + (0.55 * (HISTORY_WEEKS - 1 - week)) / (HISTORY_WEEKS - 1);
        const halfWidth = week === HISTORY_WEEKS - 1
          ? currentInterval.halfWidth
          : currentInterval.halfWidth * widening;
        const date = weekStart(week, runDate);
        return {
          week,
          weekStart: date.toISOString().slice(0, 10),
          label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
          value,
          interval: {
            lo: Math.max(0, value - halfWidth),
            hi: value + halfWidth,
            halfWidth,
            se: halfWidth / 1.96,
          },
          methodVersion: week < METHOD_CHANGE_WEEK ? "Pilot 0.3" : "Pilot 0.4",
          methodChange: week === METHOD_CHANGE_WEEK,
        };
      }),
    );
  }

  return result;
}

/** Change over the trailing four weeks, in share points. Derived from the series, never asserted. */
export function delta30d(series: SeriesPoint[]): number {
  if (series.length < 5) return 0;
  return series[series.length - 1]!.value - series[series.length - 5]!.value;
}
