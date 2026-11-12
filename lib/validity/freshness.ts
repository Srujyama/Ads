/**
 * FRESHNESS — docs/02-evaluation-standard.md §3: "Availability and price need shorter freshness
 * windows than stable specifications."
 *
 * A fact does not become false at a cliff edge; the window is a decision about what we are willing
 * to publish, not a claim about the world. We chose an explicit per-kind window over a single
 * global one because a single window has to be set to the most volatile fact, which would throw
 * away perfectly good specification evidence that has not changed in two years.
 *
 * A stale fact is NOT a failure. It becomes `unknown` with `unknownReason: "fact-stale"`, carrying
 * its observed value and age, because "we had a price and it aged out" and "we never had a price"
 * are different operational problems: the first is a refresh job, the second is a coverage gap.
 */

import type { FactKind } from "./types";

const HOURS_PER_DAY = 24;

/**
 * How long an observation of each fact kind stays admissible.
 *
 * Offer facts (price, stock) get 24h: a retailer can reprice overnight, and a budget verdict built
 * on last week's price is a guess wearing evidence's clothes. Specification facts get 180 days,
 * which is well inside a product generation — a SKU's form factor or width range changes when the
 * SKU is replaced, and a replacement is a new SKU with new facts, not an edit to this one.
 *
 * These are policy, so they are overridable per call (`FreshnessPolicy`) and recorded on every
 * verdict; a judgement never depends on a constant a reader cannot see.
 */
export const DEFAULT_FRESHNESS_HOURS: Record<FactKind, number> = {
  price: 24,
  "in-stock": 24,
  "width-options": 180 * HOURS_PER_DAY,
  surfaces: 180 * HOURS_PER_DAY,
  form: 180 * HOURS_PER_DAY,
  connectivity: 180 * HOURS_PER_DAY,
};

export type FreshnessPolicy = Partial<Record<FactKind, number>>;

export function freshnessWindowHours(kind: FactKind, policy: FreshnessPolicy = {}): number {
  const override = policy[kind];
  return override === undefined ? DEFAULT_FRESHNESS_HOURS[kind] : override;
}

const MS_PER_HOUR = 3_600_000;

/**
 * Age of an observation at `asOf`, in hours.
 *
 * Returns null when either timestamp is unparseable, which callers must treat as `unknown` rather
 * than as age zero — an undatable fact is exactly the "missing fact" §3 refuses to assume true.
 *
 * A fact observed AFTER `asOf` clamps to 0 rather than going negative. Small negatives are normal
 * (clock skew between a merchant feed and our capture host) and a negative age would make the
 * window comparison meaningless. A fact from the far future is still fresh under this rule; that is
 * accepted, because inventing a second threshold for "implausibly future" would be an unreviewed
 * rule, and skew is caught upstream in capture QC.
 */
export function factAgeHours(observedAt: string, asOf: string): number | null {
  const observed = Date.parse(observedAt);
  const now = Date.parse(asOf);
  if (Number.isNaN(observed) || Number.isNaN(now)) return null;
  return Math.max(0, (now - observed) / MS_PER_HOUR);
}

/** A fact is stale once its age exceeds its window. Exactly at the window it is still fresh. */
export function isStale(ageHours: number, windowHours: number): boolean {
  return ageHours > windowHours;
}
