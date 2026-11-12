/**
 * The checker. One resolved product, one scenario's hard constraints, one instant → a verdict per
 * constraint and one overall judgement.
 *
 * Everything here is a pure function of (facts, constraints, asOf). The clock is an ARGUMENT, never
 * read from the environment, so re-judging the archive next year reproduces today's verdicts
 * exactly — the same discipline `lib/corpus` applies to randomness, applied to time.
 */

import {
  factAgeHours,
  freshnessWindowHours,
  isStale,
  type FreshnessPolicy,
} from "./freshness";
import { codeFor, describeObserved, describeRequirement } from "./constraints";
import {
  VALIDITY_VERSION,
  type ConstraintVerdict,
  type Fact,
  type FactKind,
  type FactValue,
  type HardConstraint,
  type ProductFacts,
  type ValidityJudgement,
  type ValidityStatus,
} from "./types";

export type CheckOptions = {
  /** ISO 8601. The instant the judgement is made against — usually the capture time, not "now". */
  asOf: string;
  freshness?: FreshnessPolicy;
};

/* ---- fact resolution ------------------------------------------------------------------------ */

type Resolved<K extends FactKind> =
  | { state: "missing" }
  | { state: "stale"; fact: Fact<FactValue[K]>; ageHours: number | null }
  | { state: "fresh"; fact: Fact<FactValue[K]>; ageHours: number };

/**
 * Look a fact up and decide whether it is admissible at `asOf`.
 *
 * An UNDATABLE fact (unparseable `observedAt`) resolves to `stale`, not `missing`. It is a
 * different operational fault from a coverage gap — we have the value, we just cannot show it is
 * current — and calling it stale keeps the value and its source on the verdict so the fix is
 * obviously "repair the timestamp" rather than "go find the price".
 */
function resolveFact<K extends FactKind>(
  kind: K,
  facts: ProductFacts,
  options: CheckOptions,
): Resolved<K> {
  const fact = facts.facts[kind];
  if (fact === undefined) return { state: "missing" };

  const ageHours = factAgeHours(fact.observedAt, options.asOf);
  if (ageHours === null) return { state: "stale", fact, ageHours: null };

  const window = freshnessWindowHours(kind, options.freshness);
  return isStale(ageHours, window)
    ? { state: "stale", fact, ageHours }
    : { state: "fresh", fact, ageHours };
}

/**
 * Judge one constraint against one fact kind.
 *
 * `satisfied` is the ONLY category-specific part; everything around it — provenance, age, the
 * missing/stale handling that §3 turns on — is shared, so a new constraint kind cannot accidentally
 * ship its own weaker interpretation of "unknown".
 */
function judge<K extends FactKind>(
  constraint: HardConstraint,
  kind: K,
  facts: ProductFacts,
  options: CheckOptions,
  satisfied: (value: FactValue[K]) => boolean,
): ConstraintVerdict {
  const window = freshnessWindowHours(kind, options.freshness);
  const base = {
    constraint,
    code: codeFor(constraint),
    factKind: kind,
    requirement: describeRequirement(constraint),
    freshnessWindowHours: window,
  };

  const resolved = resolveFact(kind, facts, options);

  if (resolved.state === "missing") {
    return {
      ...base,
      status: "unknown",
      observed: null,
      source: null,
      observedAt: null,
      ageHours: null,
      stale: false,
      unknownReason: "fact-missing",
    };
  }

  const observed = describeObserved(kind, resolved.fact.value);

  if (resolved.state === "stale") {
    return {
      ...base,
      status: "unknown",
      observed,
      source: resolved.fact.source,
      observedAt: resolved.fact.observedAt,
      ageHours: resolved.ageHours,
      stale: true,
      unknownReason: "fact-stale",
    };
  }

  return {
    ...base,
    status: satisfied(resolved.fact.value) ? "pass" : "fail",
    observed,
    source: resolved.fact.source,
    observedAt: resolved.fact.observedAt,
    ageHours: resolved.ageHours,
    stale: false,
    unknownReason: null,
  };
}

/**
 * The open-ended top budget band ("over $200"): a floor the shopper set on themselves, not a
 * ceiling we can hold a recommendation to.
 *
 * It passes WITHOUT a price fact, and passes even on a stale one, because the verdict does not
 * depend on the value — demanding fresh evidence to confirm a vacuous condition would strip
 * otherwise-valid decisions out of Choice Share for no measurement gain. The price is still
 * reported when we have one, and `stale` still reflects the fact's real age, so the record does not
 * pretend the evidence was fresh.
 */
function unboundedBudgetVerdict(
  constraint: Extract<HardConstraint, { kind: "budget" }>,
  facts: ProductFacts,
  options: CheckOptions,
): ConstraintVerdict {
  const window = freshnessWindowHours("price", options.freshness);
  const resolved = resolveFact("price", facts, options);
  const fact = resolved.state === "missing" ? null : resolved.fact;
  return {
    constraint,
    code: codeFor(constraint),
    factKind: "price",
    requirement: describeRequirement(constraint),
    freshnessWindowHours: window,
    status: "pass",
    observed: fact === null ? null : describeObserved("price", fact.value),
    source: fact?.source ?? null,
    observedAt: fact?.observedAt ?? null,
    ageHours: resolved.state === "missing" ? null : resolved.ageHours,
    stale: resolved.state === "stale",
    unknownReason: null,
  };
}

/** Judge a single constraint. Exported so a caller can re-check one rule without re-running all. */
export function checkConstraint(
  constraint: HardConstraint,
  facts: ProductFacts,
  options: CheckOptions,
): ConstraintVerdict {
  switch (constraint.kind) {
    case "budget":
      return Number.isFinite(constraint.cap)
        ? judge(constraint, "price", facts, options, (price) => price <= constraint.cap)
        : unboundedBudgetVerdict(constraint, facts, options);
    case "in-stock":
      return judge(constraint, "in-stock", facts, options, (inStock) => inStock);
    case "width":
      return judge(constraint, "width-options", facts, options, (widths) =>
        widths.includes(constraint.value),
      );
    case "surface":
      return judge(constraint, "surfaces", facts, options, (surfaces) =>
        surfaces.includes(constraint.value),
      );
    case "form":
      return judge(constraint, "form", facts, options, (form) => form === constraint.value);
    case "connectivity":
      return judge(constraint, "connectivity", facts, options, (supported) =>
        supported.includes(constraint.value),
      );
  }
}

/* ---- the overall judgement ------------------------------------------------------------------ */

/**
 * Kleene conjunction, with `fail` dominating `unknown`.
 *
 * A known breach is a breach whatever else we do not know: if the shoe is $40 over budget, learning
 * its width later cannot un-breach the budget, so waiting for the missing fact would only delay a
 * verdict we already have. `unknown` dominates `pass` for the mirror-image reason — every rule
 * passing EXCEPT the one we could not check is not a valid recommendation, it is an unchecked one.
 */
function combine(verdicts: readonly ConstraintVerdict[]): ValidityStatus {
  if (verdicts.some((verdict) => verdict.status === "fail")) return "invalid";
  if (verdicts.some((verdict) => verdict.status === "unknown")) return "indeterminate";
  return "valid";
}

export type ValidityInput = {
  productId: string;
  scenarioId: string;
  constraints: readonly HardConstraint[];
  facts: ProductFacts;
};

/**
 * Judge a chosen product against a scenario's full constraint set.
 *
 * A scenario with NO hard constraints yields `valid` — vacuously, and correctly: §3 defines invalid
 * as violating a preregistered constraint, so where none was preregistered there is nothing to
 * violate. That is not the same as "we checked and it was fine", which is why the empty `verdicts`
 * array is preserved rather than summarised away.
 */
export function checkValidity(input: ValidityInput, options: CheckOptions): ValidityJudgement {
  const verdicts = input.constraints.map((constraint) =>
    checkConstraint(constraint, input.facts, options),
  );
  const status = combine(verdicts);

  return {
    productId: input.productId,
    scenarioId: input.scenarioId,
    status,
    verdicts,
    invalidReason: verdicts.find((verdict) => verdict.status === "fail")?.code ?? null,
    unknownCodes: verdicts
      .filter((verdict) => verdict.status === "unknown")
      .map((verdict) => verdict.code),
    asOf: options.asOf,
    validityVersion: VALIDITY_VERSION,
  };
}

/* ---- handing the judgement to the metrics layer ---------------------------------------------- */

/**
 * What Choice Share should do with this pick (§5).
 *
 * - `counts-as-win` — a valid explicit decision; enters both the numerator for its brand and the
 *   Choice Share denominator.
 * - `counts-as-invalid` — never a win (§3), but it IS an explicit choice, so it stays in the
 *   Constraint Accuracy denominator and in the invalid-recommendation rate numerator.
 * - `held-back` — we cannot tell. Out of Choice Share entirely, both numerator and denominator,
 *   and reported as an evidence gap rather than as either outcome.
 *
 * The cost of `held-back` is a smaller effective sample, which §9 gates on explicitly. The cost of
 * the alternative — folding indeterminate into either bucket — is a number that moves with our
 * evidence coverage while looking like it moves with model behaviour. We pay the sample size.
 */
export type ChoiceShareDisposition = "counts-as-win" | "counts-as-invalid" | "held-back";

export function choiceShareDisposition(judgement: ValidityJudgement): ChoiceShareDisposition {
  switch (judgement.status) {
    case "valid":
      return "counts-as-win";
    case "invalid":
      return "counts-as-invalid";
    case "indeterminate":
      return "held-back";
  }
}

/**
 * Deliberately NOT provided: a `ConstraintCheck[]` converter.
 *
 * `lib/corpus/types.ts` models a check as `{ code, label, passed: boolean }`, which is the right
 * shape for the synthetic corpus — the generator knows every fact by construction, so nothing there
 * is ever unknown. Over real captures it is exactly the collapse §3 forbids: `passed: false` on an
 * unpriced pick reads as a breach we observed, and `passed: true` reads as evidence we do not have.
 * Callers that need the record shape must decide, explicitly and in their own code, what to do with
 * `indeterminate`; `choiceShareDisposition` is the supported way to ask.
 */
