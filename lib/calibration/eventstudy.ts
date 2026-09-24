import { hashSeed, Rng } from "../corpus/rng";

/**
 * THE PRE-REGISTERED ESTIMATOR — `docs/28-calibration-preregistration.md` §5.4.
 *
 * Difference-in-differences on log outcomes, treated versus control, pre versus post, with a
 * brand-clustered bootstrap over weeks.
 *
 * THE HONEST FRAMING, CARRIED IN THE CODE BECAUSE IT WILL OTHERWISE BE LOST IN A SLIDE: with two
 * or three partners this is a CASE STUDY, not an estimate. `effect` is descriptive. Two treated
 * brands cannot support a population effect size, and `underpowered` is returned so a caller
 * cannot quietly present one. What the design buys is that the shape of a positive result was
 * written down before the data arrived, so recognising one afterwards is not pattern-matching.
 *
 * Logs because the interesting quantity is proportional change — a 500-order brand and a
 * 50,000-order brand should contribute the same way — and because a ratio of ratios is what DiD
 * estimates on the log scale.
 */

export type WeeklyPoint = { week: string; value: number };

export type BrandSeries = {
  brandId: string;
  /** Assignment comes from OUR data and is frozen before outcomes are examined (§5.3). */
  arm: "treated" | "control";
  outcome: WeeklyPoint[];
};

export type EventStudyResult = {
  /** log(post/pre) for treated, minus the same for control. Positive = treated grew more. */
  effect: number;
  ci: { lo: number; hi: number };
  /** Share of bootstrap resamples on the opposite side of zero. Not a p-value; reported as-is. */
  crossesZero: number;
  treatedBrands: number;
  controlBrands: number;
  preWeeks: number;
  postWeeks: number;
  /** §5.4 — true whenever either arm has fewer than 3 brands. */
  underpowered: boolean;
  /** §6.3 — divergence in the pre-window. A failed pre-trend invalidates the event. */
  preTrend: { diverges: boolean; treatedSlope: number; controlSlope: number };
};

const LOG_FLOOR = 1e-9;
const ln = (value: number) => Math.log(Math.max(value, LOG_FLOOR));

function logRatio(points: WeeklyPoint[], eventWeek: string): number | null {
  const pre = points.filter((p) => p.week < eventWeek);
  const post = points.filter((p) => p.week >= eventWeek);
  if (!pre.length || !post.length) return null;
  const meanOf = (xs: WeeklyPoint[]) => xs.reduce((a, b) => a + ln(b.value), 0) / xs.length;
  return meanOf(post) - meanOf(pre);
}

/** OLS slope of log value on index — used only for the pre-trend test. */
function slope(points: WeeklyPoint[]): number {
  const n = points.length;
  if (n < 2) return 0;
  const xs = points.map((_, i) => i);
  const ys = points.map((p) => ln(p.value));
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

export function eventStudy({
  series,
  eventWeek,
  resamples = 10_000,
  preTrendTolerance = 0.02,
}: {
  series: BrandSeries[];
  eventWeek: string;
  resamples?: number;
  /** Pre-window slopes further apart than this fail §6.3 and invalidate the event. */
  preTrendTolerance?: number;
}): EventStudyResult {
  const treated = series.filter((s) => s.arm === "treated");
  const control = series.filter((s) => s.arm === "control");

  const armEffect = (arm: BrandSeries[]) => {
    const values = arm.map((s) => logRatio(s.outcome, eventWeek)).filter((v): v is number => v !== null);
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  };
  const effect = armEffect(treated) - armEffect(control);

  /* Pre-trend, §6.3: the arms must be moving together BEFORE the event, or the comparison is
     measuring a divergence that was already under way. */
  const preSlope = (arm: BrandSeries[]) => {
    const slopes = arm.map((s) => slope(s.outcome.filter((p) => p.week < eventWeek)));
    return slopes.length ? slopes.reduce((a, b) => a + b, 0) / slopes.length : 0;
  };
  const treatedSlope = preSlope(treated);
  const controlSlope = preSlope(control);

  /* Clustered on the BRAND, resampling brands with replacement: weeks within a brand are not
     independent observations, and treating them as such is how a design like this manufactures
     precision it does not have. */
  const rng = new Rng(hashSeed(`eventstudy:${eventWeek}:${series.map((s) => s.brandId).join(",")}`));
  const draws: number[] = [];
  for (let i = 0; i < resamples; i += 1) {
    const pick = (arm: BrandSeries[]) =>
      arm.length ? Array.from({ length: arm.length }, () => arm[Math.floor(rng.next() * arm.length)]!) : [];
    draws.push(armEffect(pick(treated)) - armEffect(pick(control)));
  }
  draws.sort((a, b) => a - b);
  const at = (q: number) => draws[Math.min(draws.length - 1, Math.max(0, Math.floor(q * draws.length)))] ?? 0;
  const crossesZero =
    effect >= 0
      ? draws.filter((d) => d < 0).length / (draws.length || 1)
      : draws.filter((d) => d > 0).length / (draws.length || 1);

  const preWeeks = Math.max(...series.map((s) => s.outcome.filter((p) => p.week < eventWeek).length), 0);
  const postWeeks = Math.max(...series.map((s) => s.outcome.filter((p) => p.week >= eventWeek).length), 0);

  return {
    effect,
    ci: { lo: at(0.025), hi: at(0.975) },
    crossesZero,
    treatedBrands: treated.length,
    controlBrands: control.length,
    preWeeks,
    postWeeks,
    underpowered: treated.length < 3 || control.length < 3,
    preTrend: {
      diverges: Math.abs(treatedSlope - controlSlope) > preTrendTolerance,
      treatedSlope,
      controlSlope,
    },
  };
}
