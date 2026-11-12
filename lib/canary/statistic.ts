import type { RatioCluster } from "../metrics/bootstrap";
import type { CanaryObservation, CanarySet } from "./types";

/**
 * THE CANARY STATISTIC — one number, per provider, per day.
 *
 * WHAT IT IS. The share of canary decisions that match a FROZEN reference choice for their
 * scenario: `matches / usable attempts`, over the panel, on that day. The reference is the modal
 * Stage-B choice observed during a 7-day enrollment window and never recomputed.
 *
 * WHY NOT A TOP-1 SHARE. A top-1 share (say, the panel-wide share of the most-chosen product) is
 * blind to any rearrangement that preserves the leader's total. Two assistants that swap what they
 * recommend in eight of twelve clusters can report the same top-1 share.
 *
 * WHY NOT A DAY-OVER-DAY DISTANCE. A distance to YESTERDAY is the most sensitive of the three and
 * the one that cannot be used here: it is a difference series, so a genuine model swap produces a
 * single large spike that returns to zero the next day. §5.2 requires the shift to persist three
 * consecutive days, and a spike-and-revert is precisely what that rule is written to discard. The
 * detector wants a LEVEL; agreement-against-a-fixed-reference is a level and a day-over-day
 * distance is not.
 *
 * WHAT AGREEMENT IS INSENSITIVE TO — say it plainly, because someone will over-read this series:
 *   - everything below rank 1. A provider that rewrites its entire shortlist but keeps the same
 *     final pick per scenario registers no movement at all.
 *   - direction and identity. The statistic says "different", never "worse", and never which brand
 *     gained. Attribution is the benchmark's job, on the full 320-scenario panel.
 *   - change in the excluded scenarios (see `unstable` below), which are never re-admitted.
 *   - prose, reasoning, citations, latency. This is a choice statistic.
 * And what it is deliberately sensitive to: an explicit no-decision counts as a DISAGREEMENT. An
 * assistant that used to commit and now hedges has changed, and that is the change we most expect
 * to see from a safety-tuned checkpoint.
 *
 * THE REFERENCE IS FROZEN, AND THAT IS THE WHOLE DESIGN. Re-deriving it on a rolling window would
 * move the target with the model: the series would return to ~1.0 a week after every transition and
 * the changepoint detector would see a blip instead of a step.
 */

/** Days used to establish the reference. Frozen; excluded from the emitted series (see below). */
export const ENROLLMENT_DAYS = 7;

/**
 * A scenario joins the panel only if one choice won STRICTLY MORE than this share of its
 * enrollment observations — at the pinned 0.5, a majority. An exact 50/50 split is excluded: which
 * of the two the mode happens to be is decided by a tie-break, and a reference chosen by tie-break
 * is not a reference.
 *
 * A scenario whose winner is a coin flip between two products contributes ~0.5 ± noise every day
 * forever, and that noise is in the detection floor for the whole panel — it costs sensitivity
 * everywhere to buy signal in one cell. The cost of excluding it, stated: the canary is blind to
 * behaviour change in the assistant's own least repeatable scenarios, which is a real blind spot
 * and the reason the weekly benchmark, not the canary, is what Choice Stability is measured on.
 */
export const MIN_REFERENCE_STABILITY = 0.5;

/** Below this share of the panel reporting, the day is a GAP, not a low value. See `series.ts`. */
export const MIN_COVERAGE = 0.8;

/** Reference value for a scenario the assistant reliably declines to decide. */
export const NO_DECISION = "\u0000no-decision";

export type CanaryReference = {
  version: string;
  fingerprint: string;
  provider: string;
  /** The enrollment days, sorted. Never emitted as series points. */
  enrollmentDays: string[];
  /** Scenario id -> frozen reference choice (a product id, or `NO_DECISION`). Key-sorted. */
  choices: Record<string, string>;
  /** Panel members with a usable reference, sorted. The statistic's denominator population. */
  panel: string[];
  /** Selected but never decided during enrollment — no reference could be formed. */
  unresolved: string[];
  /** Selected, decided, but with no majority choice: excluded per `MIN_REFERENCE_STABILITY`. */
  unstable: string[];
};

export type CanaryDayStatistic = {
  date: string;
  /** Agreement in [0, 1], or `null` when the day did not clear `MIN_COVERAGE`. */
  value: number | null;
  /** Panel scenarios that reported at least one usable observation, over `panel.length`. */
  coverage: number;
  /** Usable attempts behind the value. Reported unweighted: a sample size is a count. */
  attempts: number;
  matches: number;
  /** Per-scenario totals, the clusters the interval is bootstrapped over. */
  clusters: RatioCluster[];
};

const usable = (observation: CanaryObservation) => observation.providerFailure !== true;

const choiceKey = (observation: CanaryObservation) => observation.chosenProductId ?? NO_DECISION;

/**
 * Freeze the reference from the first `ENROLLMENT_DAYS` days present for this provider.
 *
 * Throws rather than degrading when there are not enough days. A reference frozen on two days is
 * not frozen on anything, and a canary that silently starts with a weak reference produces its
 * largest apparent transition in week two, from nothing but regression to the mean.
 */
export function enrollReference(
  set: CanarySet,
  observations: readonly CanaryObservation[],
  provider: string,
  enrollmentDays: number = ENROLLMENT_DAYS,
): CanaryReference {
  const members = new Set(set.scenarioIds);
  const mine = observations.filter(
    (o) => o.provider === provider && members.has(o.scenarioId) && usable(o),
  );

  const days = [...new Set(mine.map((o) => o.date))].sort();
  if (days.length < enrollmentDays) {
    throw new Error(
      `enrollReference(${provider}): ${days.length} days of canary data, need ${enrollmentDays}. ` +
        "Wait for enrollment rather than freezing a reference on a short window.",
    );
  }
  const window = new Set(days.slice(0, enrollmentDays));

  const tally = new Map<string, Map<string, number>>();
  for (const observation of mine) {
    if (!window.has(observation.date)) continue;
    const counts = tally.get(observation.scenarioId) ?? new Map<string, number>();
    const key = choiceKey(observation);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    tally.set(observation.scenarioId, counts);
  }

  const choices: Record<string, string> = {};
  const panel: string[] = [];
  const unresolved: string[] = [];
  const unstable: string[] = [];

  for (const scenarioId of [...set.scenarioIds].sort()) {
    const counts = tally.get(scenarioId);
    if (!counts || counts.size === 0) {
      unresolved.push(scenarioId);
      continue;
    }
    let total = 0;
    for (const count of counts.values()) total += count;

    /* Ties break on the choice id, not on iteration order: two providers seeing the same
       enrollment data must freeze the same reference regardless of capture order. */
    let best = "";
    let bestCount = -1;
    for (const key of [...counts.keys()].sort()) {
      const count = counts.get(key)!;
      if (count > bestCount) {
        best = key;
        bestCount = count;
      }
    }

    if (bestCount <= total * MIN_REFERENCE_STABILITY) {
      unstable.push(scenarioId);
      continue;
    }
    choices[scenarioId] = best;
    panel.push(scenarioId);
  }

  return {
    version: set.version,
    fingerprint: set.fingerprint,
    provider,
    enrollmentDays: days.slice(0, enrollmentDays),
    choices,
    panel,
    unresolved,
    unstable,
  };
}

/**
 * The statistic for one day.
 *
 * Pooled matches over pooled attempts, which under the fixed daily design (every panel scenario
 * run the same number of times) is identical to the mean of the per-scenario agreement rates. They
 * diverge only when a retry is lost, and then the pooled form is the one the interval in
 * `series.ts` is actually bootstrapping — keeping the point estimate and its interval defined on
 * the same quantity matters more here than the fractionally cleaner weighting.
 *
 * Note what is NOT applied: the stratum weights that every published figure carries. The panel is
 * equal-allocation by construction, and re-weighting it by cluster prevalence would hand the big
 * clusters the movement signal and make the canary progressively blinder toward the small ones.
 * The cost is that this number is not comparable to a published Share of Choice. It is not one.
 */
export function dayStatistic(
  reference: CanaryReference,
  observations: readonly CanaryObservation[],
  date: string,
  minCoverage: number = MIN_COVERAGE,
): CanaryDayStatistic {
  const scored = new Map<string, { matches: number; attempts: number }>();
  const inPanel = new Set(reference.panel);

  for (const observation of observations) {
    if (observation.date !== date) continue;
    if (observation.provider !== reference.provider) continue;
    if (!inPanel.has(observation.scenarioId)) continue;
    if (!usable(observation)) continue;

    const cell = scored.get(observation.scenarioId) ?? { matches: 0, attempts: 0 };
    cell.attempts += 1;
    if (choiceKey(observation) === reference.choices[observation.scenarioId]) cell.matches += 1;
    scored.set(observation.scenarioId, cell);
  }

  const clusters: RatioCluster[] = [...scored.keys()]
    .sort()
    .map((scenarioId) => ({
      scenarioId,
      numerator: scored.get(scenarioId)!.matches,
      denominator: scored.get(scenarioId)!.attempts,
    }));

  let matches = 0;
  let attempts = 0;
  for (const cluster of clusters) {
    matches += cluster.numerator;
    attempts += cluster.denominator;
  }

  const coverage = reference.panel.length === 0 ? 0 : clusters.length / reference.panel.length;
  const covered = coverage >= minCoverage && attempts > 0;

  return { date, value: covered ? matches / attempts : null, coverage, attempts, matches, clusters };
}
