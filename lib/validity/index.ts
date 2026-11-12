/**
 * Hard validity checking — docs/02-evaluation-standard.md §3.
 *
 * Give it a resolved product's time-stamped facts and a scenario's preregistered hard constraints;
 * get back a verdict per constraint (pass / fail / unknown, each carrying what was required, what
 * was observed, where from, and how old it was) and one overall judgement the metrics layer can act
 * on without re-deriving the rules.
 */

export {
  VALIDITY_VERSION,
  foldStatus,
  FACT_FOR_CONSTRAINT,
  CODE_FOR_CONSTRAINT,
  type ConstraintStatus,
  type ConstraintVerdict,
  type Fact,
  type FactKind,
  type FactValue,
  type HardConstraint,
  type ProductFacts,
  type UnknownReason,
  type ValidityJudgement,
  type ValidityStatus,
} from "./types";

export {
  DEFAULT_FRESHNESS_HOURS,
  factAgeHours,
  freshnessWindowHours,
  isStale,
  type FreshnessPolicy,
} from "./freshness";

export {
  budgetConstraint,
  codeFor,
  describeObserved,
  describeRequirement,
  factKindFor,
  footwearScenarioConstraints,
  formatPrice,
  headphoneScenarioConstraints,
} from "./constraints";

export {
  checkConstraint,
  checkValidity,
  choiceShareDisposition,
  type CheckOptions,
  type ChoiceShareDisposition,
  type ValidityInput,
} from "./check";
