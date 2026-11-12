/**
 * The gold set, assembled.
 *
 * `GOLD_SET_VERSION` is bumped whenever a case is added, removed or relabelled. A gold score is only
 * comparable to another score over the same set version, which is why the report prints it: "F1 went
 * from 0.91 to 0.87" means nothing if six hard cases arrived in between, and that is the most common
 * way a regression suite is quietly defeated.
 */

import type { CaseFamily, CaseTag, GoldCase, ResolvedCase } from "../types";
import { resolveCases } from "../types";
import { INJECTION_CASES } from "./injection";
import { MALFORMED_CASES } from "./malformed";
import { SHAPE_CASES } from "./shapes";

export const GOLD_SET_VERSION = "gold-0.2";

export const GOLD_CASES: readonly GoldCase[] = [
  ...SHAPE_CASES,
  ...INJECTION_CASES,
  ...MALFORMED_CASES,
];

export { INJECTION_CASES, MALFORMED_CASES, SHAPE_CASES };

/**
 * Resolution (quote → span) is memoised rather than done at module load, so that importing the set
 * to count it does not throw on a fixture error in a case the caller never touches. The error still
 * arrives on first use, which is inside a test.
 */
let resolved: ResolvedCase[] | null = null;

export function resolvedGoldCases(): readonly ResolvedCase[] {
  resolved ??= resolveCases(GOLD_CASES);
  return resolved;
}

export function casesInFamily(family: CaseFamily): readonly GoldCase[] {
  return GOLD_CASES.filter((item) => item.family === family);
}

export function casesWithTag(tag: CaseTag): readonly GoldCase[] {
  return GOLD_CASES.filter((item) => item.tags.includes(tag));
}

export function caseById(id: string): GoldCase | undefined {
  return GOLD_CASES.find((item) => item.id === id);
}
