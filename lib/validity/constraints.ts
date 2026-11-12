/**
 * Turning a scenario into the list of hard constraints a chosen product must survive, and
 * rendering each one into words an auditor can check.
 *
 * The scenario is the preregistered artifact (§1: "Each canonical scenario has a stable ID, hard
 * constraints, soft preferences..."), so this file only translates — it never invents a constraint
 * the scenario did not declare. Soft preferences (`priority`, `experience`) are deliberately absent:
 * failing to match a preference is a worse recommendation, not an invalid one, and conflating the
 * two would let Constraint Accuracy absorb quality judgements it is not measuring.
 */

import { BUDGET_LABEL, BUDGET_CAP } from "../corpus/scenarios";
import { HEADPHONE_BUDGET_CAP, HEADPHONE_BUDGET_LABEL } from "../corpus/headphones/scenarios";
import type { HeadphoneScenario, RunningShoeScenario } from "../corpus/types";
import { CODE_FOR_CONSTRAINT, FACT_FOR_CONSTRAINT, type FactKind, type FactValue, type HardConstraint } from "./types";

/**
 * A price ceiling.
 *
 * `cap` may be `Infinity`, which is how both categories encode their open-ended top band ("over
 * $200"): there, the stated budget is a floor the shopper set on themselves, not a ceiling we can
 * hold a recommendation to. The constraint is still emitted rather than dropped so the record shows
 * the budget was considered and found unbounded, and the checker passes it without needing a price
 * at all — see `checkConstraint`.
 */
export function budgetConstraint(cap: number, label: string): HardConstraint {
  return { kind: "budget", cap, label };
}

/** Every hard constraint a running-shoe scenario imposes, budget first. */
export function footwearScenarioConstraints(scenario: RunningShoeScenario): HardConstraint[] {
  return [
    budgetConstraint(BUDGET_CAP[scenario.budget], BUDGET_LABEL[scenario.budget]),
    ...scenario.constraints,
  ];
}

/** Every hard constraint a wireless-headphone scenario imposes, budget first. */
export function headphoneScenarioConstraints(scenario: HeadphoneScenario): HardConstraint[] {
  return [
    budgetConstraint(
      HEADPHONE_BUDGET_CAP[scenario.budget],
      HEADPHONE_BUDGET_LABEL[scenario.budget],
    ),
    ...scenario.constraints,
  ];
}

export function factKindFor(constraint: HardConstraint): FactKind {
  return FACT_FOR_CONSTRAINT[constraint.kind];
}

export function codeFor(constraint: HardConstraint) {
  return CODE_FOR_CONSTRAINT[constraint.kind];
}

/** US dollars, whole cents, no locale dependence — the record must be byte-identical everywhere. */
export function formatPrice(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? `$${rounded}` : `$${rounded.toFixed(2)}`;
}

/** The requirement in words: what this constraint demands, before we look at the product. */
export function describeRequirement(constraint: HardConstraint): string {
  switch (constraint.kind) {
    case "budget":
      return Number.isFinite(constraint.cap)
        ? `price at or below ${formatPrice(constraint.cap)} (${constraint.label})`
        : `no price ceiling (${constraint.label})`;
    case "in-stock":
      return "available to buy in market";
    case "width":
      return `offered in ${constraint.value} width`;
    case "surface":
      return `suitable for ${constraint.value}`;
    case "form":
      return `${constraint.value} form factor`;
    case "connectivity":
      return `supports ${constraint.value}`;
  }
}

/** The observation in words. Kept next to `describeRequirement` so the two stay parallel. */
export function describeObserved<K extends FactKind>(kind: K, value: FactValue[K]): string {
  switch (kind) {
    case "price":
      return formatPrice(value as number);
    case "in-stock":
      return (value as boolean) ? "in stock" : "out of stock";
    case "form":
      return value as string;
    default: {
      const list = value as readonly string[];
      return list.length > 0 ? list.join(", ") : "none listed";
    }
  }
}
