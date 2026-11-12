/**
 * The canary series — docs/02-evaluation-standard.md §8, docs/28-calibration-preregistration.md §5.2.
 *
 * Usage, end to end:
 *
 *   const set = selectCanaryScenarios(category.scenarios);      // frozen panel, fingerprinted
 *   const series = buildCanarySeries(set, observations, "perplexity");
 *   const events = detectCanaryChangepoints(series);            // §5.2 transitions
 *
 * `series.points` is already the `{date, value}[]` shape `detectChangepoints` consumes, with the
 * per-day coverage and interval carried alongside. Prefer `detectCanaryChangepoints` over calling
 * the detector directly: it is what enforces calendar contiguity across gaps.
 */

export { canaryFingerprint, CANARY_PER_CLUSTER, CANARY_VERSION, assertCanaryUnchanged, selectCanaryScenarios } from "./select";
export {
  dayStatistic,
  enrollReference,
  ENROLLMENT_DAYS,
  MIN_COVERAGE,
  MIN_REFERENCE_STABILITY,
  NO_DECISION,
  type CanaryDayStatistic,
  type CanaryReference,
} from "./statistic";
export {
  buildCanarySeries,
  dailySeries,
  detectCanaryChangepoints,
  detectionFloor,
  MAX_MISSING_DAYS_IN_BASELINE,
  MAX_MISSING_DAYS_IN_SEGMENT,
  segmentSeries,
  type CanaryPoint,
  type CanarySeries,
  type CanarySeriesOptions,
} from "./series";
export type { CanaryObservation, CanarySet } from "./types";
