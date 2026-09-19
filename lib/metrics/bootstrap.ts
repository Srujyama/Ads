import { Rng } from "../corpus/rng";

export type Interval = {
  lo: number;
  hi: number;
  halfWidth: number;
  /** Standard error implied by the interval, used for two-sample comparisons. */
  se: number;
};

export const DEFAULT_DRAWS = 480;

/**
 * Per-scenario totals. The bootstrap resamples these, never individual evaluations.
 *
 * docs/02-evaluation-standard.md §6: paraphrases and repeats of one scenario are not independent
 * consumers. Resampling evaluations directly would treat six runs of the same buyer situation as
 * six observations and shrink every interval to a decoration.
 */
export type ScenarioTotals = {
  scenarioId: string;
  /** Weighted valid decisions won, keyed by whatever grouping the caller is estimating. */
  wins: Map<string, number>;
  /** Weighted valid decisions in this scenario, the denominator contribution. */
  denominator: number;
};

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower]!;
  return sorted[lower]! + (position - lower) * (sorted[upper]! - sorted[lower]!);
}

/**
 * Cluster bootstrap over scenarios. Returns a 95% interval per key.
 *
 * Deterministic: same seed, same interval, so a published figure is reproducible from the method
 * version alone.
 */
export function clusterBootstrap(
  totals: ScenarioTotals[],
  keys: string[],
  seed: number,
  draws = DEFAULT_DRAWS,
): Map<string, Interval> {
  const result = new Map<string, Interval>();
  if (totals.length === 0) {
    for (const key of keys) result.set(key, { lo: 0, hi: 0, halfWidth: 0, se: 0 });
    return result;
  }

  const rng = new Rng(seed);
  const samples = new Map<string, number[]>(keys.map((key) => [key, []]));

  for (let draw = 0; draw < draws; draw += 1) {
    const wins = new Map<string, number>();
    let denominator = 0;

    for (let pick = 0; pick < totals.length; pick += 1) {
      const scenario = totals[Math.floor(rng.next() * totals.length)]!;
      denominator += scenario.denominator;
      for (const [key, value] of scenario.wins) {
        wins.set(key, (wins.get(key) ?? 0) + value);
      }
    }

    for (const key of keys) {
      samples.get(key)!.push(denominator === 0 ? 0 : (wins.get(key) ?? 0) / denominator);
    }
  }

  for (const key of keys) {
    const sorted = samples.get(key)!.sort((a, b) => a - b);
    const lo = percentile(sorted, 0.025);
    const hi = percentile(sorted, 0.975);
    result.set(key, { lo, hi, halfWidth: (hi - lo) / 2, se: (hi - lo) / 3.92 });
  }

  return result;
}

/** One scenario's contribution to a ratio metric. */
export type RatioCluster = { scenarioId: string; numerator: number; denominator: number };

/**
 * Cluster bootstrap for a ratio metric such as the no-decision or invalid-recommendation rate.
 *
 * Rates are published figures, so they carry the same interval obligation as shares do. Reporting a
 * bare rate beside a share that has an interval invites the reader to treat the rate as exact, which
 * is precisely the practice the design contract forbids.
 */
export function ratioBootstrap(
  clusters: RatioCluster[],
  seed: number,
  draws = DEFAULT_DRAWS,
): Interval {
  if (clusters.length === 0) return { lo: 0, hi: 0, halfWidth: 0, se: 0 };

  const rng = new Rng(seed);
  const samples: number[] = [];

  for (let draw = 0; draw < draws; draw += 1) {
    let numerator = 0;
    let denominator = 0;
    for (let pick = 0; pick < clusters.length; pick += 1) {
      const cluster = clusters[Math.floor(rng.next() * clusters.length)]!;
      numerator += cluster.numerator;
      denominator += cluster.denominator;
    }
    samples.push(denominator === 0 ? 0 : numerator / denominator);
  }

  samples.sort((a, b) => a - b);
  const lo = percentile(samples, 0.025);
  const hi = percentile(samples, 0.975);
  return { lo, hi, halfWidth: (hi - lo) / 2, se: (hi - lo) / 3.92 };
}

/**
 * Correlation between two consecutive weekly estimates.
 *
 * Every cycle re-runs the SAME scenario panel, so week-over-week estimates are paired, not
 * independent. Most scenario-level variation is common to both weeks and cancels in the
 * difference. Treating consecutive weeks as independent samples inflates the standard error of the
 * change by roughly 1.6x and would make the benchmark unable to detect any real movement at all.
 *
 * Deliberately conservative: a true fixed panel would correlate higher than this.
 */
const PANEL_CORRELATION = 0.8;

/**
 * Z-test for a change between two estimates measured on the same scenario panel.
 * Used for "is this mover real?" — a point delta alone is never allowed to imply movement.
 */
export function isSeparable(
  deltaAbs: number,
  seA: number,
  seB: number,
  correlation = PANEL_CORRELATION,
): boolean {
  const variance = seA * seA + seB * seB - 2 * correlation * seA * seB;
  const combined = Math.sqrt(Math.max(variance, 0));
  return combined > 0 && Math.abs(deltaAbs) > 1.96 * combined;
}

/** The smallest change this panel could call at 95%, in share points. Shown on the movers page. */
export function detectableChange(seA: number, seB: number, correlation = PANEL_CORRELATION): number {
  const variance = seA * seA + seB * seB - 2 * correlation * seA * seB;
  return 1.96 * Math.sqrt(Math.max(variance, 0));
}

/** Do two intervals overlap? Adjacent ranks that overlap are not separable at 95%. */
export function overlaps(a: Interval, b: Interval): boolean {
  return a.lo <= b.hi && b.lo <= a.hi;
}

/**
 * Effective sample size after accounting for clustering. Reported beside every published figure so
 * a reader can see how much independent information is actually behind it.
 */
export function effectiveSampleSize(observations: number, clusters: number, repeats: number): number {
  if (clusters === 0) return 0;
  const averageClusterSize = observations / clusters;
  // Kish design effect with an assumed modest intra-cluster correlation for repeated runs of one
  // buyer situation. Deliberately conservative.
  const icc = Math.min(0.55, 0.18 + 0.06 * repeats);
  const designEffect = 1 + (averageClusterSize - 1) * icc;
  return Math.round(observations / designEffect);
}
