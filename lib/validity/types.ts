/**
 * HARD VALIDITY — docs/02-evaluation-standard.md §3.
 *
 * "A chosen product is invalid if it violates any preregistered hard constraint... Invalid
 * recommendations are a separate metric and never enter Choice Share as wins." And, the sentence
 * this whole module is built around: "A missing fact is `unknown`, never assumed true."
 *
 * THE THREE-VALUED DESIGN, AND WHY IT IS NOT A BOOLEAN.
 *
 * The obvious shape is `passed: boolean`. It is wrong in a way that quietly inflates Constraint
 * Accuracy: when we do not know the price at capture time, a boolean forces a choice between
 * calling the budget satisfied (assuming a fact we do not have) and calling it breached (inventing
 * a violation). Both are measurement errors, and the first is the dangerous one because it is
 * invisible — every unpriced pick silently becomes a clean win.
 *
 * So the outcome of a constraint is `pass | fail | unknown`, the overall judgement is
 * `valid | invalid | indeterminate`, and nothing in this module exposes a boolean that could be
 * read as "satisfied". `foldStatus` is the only way to branch on a status, and it requires a
 * handler for all three cases, so adding a fourth state later breaks compilation at every call
 * site instead of defaulting into one of the existing branches.
 *
 * WHAT IT COSTS. Indeterminate picks are excluded from Choice Share rather than counted, so a
 * category with thin price evidence reports a smaller effective sample rather than a confident
 * wrong number. That is the intended trade: §9 gates publication on sample size, not on coverage.
 */

import type {
  ConstraintCode,
  HeadphoneConnectivity,
  HeadphoneConstraint,
  HeadphoneForm,
  RunningShoeConstraint,
  RunningShoeSurface,
  RunningShoeWidth,
} from "../corpus/types";

/**
 * Bump when a rule changes what a verdict says about the same facts.
 *
 * §4 versions the extraction separately from the raw artifact, and a validity judgement is an
 * extraction: it is re-derivable from the captured facts, so a rule change means re-judging the
 * archive, not editing history. Every judgement carries this string for exactly that reason.
 */
export const VALIDITY_VERSION = "validity-0.1";

/* ---- the three-valued core ------------------------------------------------------------------ */

/** The outcome of one constraint. `unknown` is a first-class result, not a missing `pass`. */
export type ConstraintStatus = "pass" | "fail" | "unknown";

/** Why a status is `unknown`. Distinguishing these is what makes the gap actionable. */
export type UnknownReason =
  /** No time-stamped fact of the required kind exists for this product. */
  | "fact-missing"
  /** A fact exists but is older than the freshness window for its kind (§3). */
  | "fact-stale";

/**
 * The only supported way to branch on a status.
 *
 * Exhaustive by construction: there is no default arm, so a future fourth state is a type error at
 * every call site rather than silently falling into whichever branch was written last. This is the
 * "impossible to collapse by accident" requirement made mechanical.
 */
export function foldStatus<T>(
  status: ConstraintStatus,
  handlers: { pass: () => T; fail: () => T; unknown: () => T },
): T {
  switch (status) {
    case "pass":
      return handlers.pass();
    case "fail":
      return handlers.fail();
    case "unknown":
      return handlers.unknown();
  }
}

/* ---- facts ---------------------------------------------------------------------------------- */

/**
 * The fact kinds a hard constraint can be checked against.
 *
 * Split by VOLATILITY, not by category, because that is what the freshness window keys off: a
 * price and a stock flag go out of date in hours, a form factor does not change for the life of
 * the SKU. Categories add kinds here; they never re-point an existing one.
 */
export type FactKind =
  | "price"
  | "in-stock"
  | "width-options"
  | "surfaces"
  | "form"
  | "connectivity";

/** The value type carried by each fact kind. */
export type FactValue = {
  price: number;
  "in-stock": boolean;
  "width-options": readonly RunningShoeWidth[];
  surfaces: readonly RunningShoeSurface[];
  form: HeadphoneForm;
  connectivity: readonly HeadphoneConnectivity[];
};

/**
 * One time-stamped observation. §3: "Facts must be checked against time-stamped evidence."
 *
 * `source` is required and un-defaulted on purpose — a fact with no provenance cannot be audited,
 * and the audit trail is the product. `observedAt` is when the fact was OBSERVED, not when it was
 * written down; those differ whenever a feed is replayed.
 */
export type Fact<T> = {
  value: T;
  /** Where the observation came from: a merchant URL, a feed id, an annotator id. */
  source: string;
  /** ISO 8601, UTC. */
  observedAt: string;
};

/**
 * What we know about a resolved product, keyed by fact kind.
 *
 * An ABSENT key means "we have no observation", which is the `unknown` case. There is deliberately
 * no way to record "no constraint applies" here — that is a property of the scenario, not of the
 * product.
 */
export type ProductFacts = {
  /** Canonical product id from entity resolution, or the raw surface form when unresolved. */
  productId: string;
  facts: Partial<{ [K in FactKind]: Fact<FactValue[K]> }>;
};

/* ---- constraints ---------------------------------------------------------------------------- */

/**
 * A preregistered hard constraint.
 *
 * The category constraint unions are reused verbatim from the corpus types so a scenario's own
 * `constraints` array passes straight in. `budget` is added here rather than there because in the
 * corpus a budget is a BAND on the scenario (`u150`) and only becomes a checkable ceiling once the
 * band is resolved to a number — see `budgetConstraint`.
 */
export type HardConstraint =
  | { kind: "budget"; cap: number; label: string }
  | RunningShoeConstraint
  | HeadphoneConstraint;

/** The fact kind a constraint is judged against. One constraint, one fact — no compound rules. */
export const FACT_FOR_CONSTRAINT = {
  budget: "price",
  "in-stock": "in-stock",
  width: "width-options",
  surface: "surfaces",
  form: "form",
  connectivity: "connectivity",
} as const satisfies Record<HardConstraint["kind"], FactKind>;

/**
 * The breach code a constraint reports when it fails.
 *
 * These are the corpus's own `ConstraintCode` values, so a judgement drops into
 * `Evaluation.invalidReason` without a translation table — the metrics layer already knows how to
 * group them.
 */
export const CODE_FOR_CONSTRAINT = {
  budget: "budget-exceeded",
  "in-stock": "out-of-stock",
  width: "width-unavailable",
  surface: "surface-mismatch",
  form: "form-unavailable",
  connectivity: "connectivity-missing",
} as const satisfies Record<HardConstraint["kind"], ConstraintCode>;

/* ---- verdicts ------------------------------------------------------------------------------- */

/**
 * One constraint, judged, with everything an auditor needs to disagree with us: what was required,
 * what we observed, where the observation came from, and how old it was.
 *
 * `observed` and `requirement` are rendered strings rather than structured values because a verdict
 * is read by humans and serialised into the record; the structured originals are still reachable
 * through `constraint` and `fact`.
 */
export type ConstraintVerdict = {
  status: ConstraintStatus;
  constraint: HardConstraint;
  /** The code this constraint reports on breach — present whatever the status, so a caller can group unknowns by constraint too. */
  code: ConstraintCode;
  factKind: FactKind;
  /** e.g. "price at or below $150". */
  requirement: string;
  /** e.g. "$164" — null when no fact was available at all. */
  observed: string | null;
  source: string | null;
  observedAt: string | null;
  /** Age of the fact at `asOf`, in hours. Negative ages are clamped to 0; see `factAgeHours`. */
  ageHours: number | null;
  freshnessWindowHours: number;
  /** A fact older than its window: present, but not admissible as current evidence. */
  stale: boolean;
  /** Set only when `status` is `unknown`. */
  unknownReason: UnknownReason | null;
};

/** The overall judgement for one chosen product against one scenario's constraints. */
export type ValidityStatus = "valid" | "invalid" | "indeterminate";

export type ValidityJudgement = {
  productId: string;
  scenarioId: string;
  status: ValidityStatus;
  verdicts: ConstraintVerdict[];
  /**
   * The first breached constraint in evaluation order, for `Evaluation.invalidReason`.
   *
   * First, not "worst": there is no preregistered severity ordering over hard constraints, and
   * inventing one here would make the reported reason depend on a ranking nobody reviewed. When
   * several constraints fail, all of them are in `verdicts`.
   */
  invalidReason: ConstraintCode | null;
  /** Constraints we could not judge. Empty iff the judgement is decisive. */
  unknownCodes: ConstraintCode[];
  /** The instant the judgement was made against — the clock is always injected, never read here. */
  asOf: string;
  validityVersion: string;
};
