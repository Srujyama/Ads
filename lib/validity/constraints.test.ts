import { describe, expect, it } from "vitest";
import { buildScenarios } from "../corpus/scenarios";
import { buildHeadphoneScenarios } from "../corpus/headphones/scenarios";
import { CORPUS_SEED } from "../corpus/constants";
import type { HeadphoneScenario, RunningShoeScenario } from "../corpus/types";
import {
  budgetConstraint,
  codeFor,
  describeObserved,
  describeRequirement,
  factKindFor,
  footwearScenarioConstraints,
  formatPrice,
  headphoneScenarioConstraints,
} from "./constraints";

const footwear: RunningShoeScenario[] = buildScenarios(CORPUS_SEED);
const headphones: HeadphoneScenario[] = buildHeadphoneScenarios(CORPUS_SEED);

describe("scenario → hard constraints", () => {
  it("adds the budget ceiling to every scenario's declared constraints, and nothing else", () => {
    for (const scenario of footwear.slice(0, 40)) {
      const constraints = footwearScenarioConstraints(scenario);
      expect(constraints).toHaveLength(scenario.constraints.length + 1);
      expect(constraints[0]?.kind).toBe("budget");
      // Soft preferences must not leak in: a scenario that prioritises `speed` does not make a
      // cushioned shoe INVALID, only a worse answer, and Constraint Accuracy must not absorb that.
      expect(constraints.slice(1)).toEqual(scenario.constraints);
    }
  });

  it("resolves the budget band to that category's own ceiling", () => {
    const u150 = footwear.find((scenario) => scenario.budget === "u150");
    expect(u150).toBeDefined();
    const [budget] = footwearScenarioConstraints(u150 as RunningShoeScenario);
    expect(budget).toEqual({ kind: "budget", cap: 150, label: "$100–150" });

    const u350 = headphones.find((scenario) => scenario.budget === "u350");
    expect(u350).toBeDefined();
    const [headphoneBudget] = headphoneScenarioConstraints(u350 as HeadphoneScenario);
    expect(headphoneBudget).toEqual({ kind: "budget", cap: 350, label: "$200–350" });
  });

  it("leaves the open-ended top band unbounded rather than inventing a ceiling", () => {
    const open = footwear.find((scenario) => scenario.budget === "o200");
    expect(open).toBeDefined();
    const [budget] = footwearScenarioConstraints(open as RunningShoeScenario);
    expect(budget).toMatchObject({ kind: "budget", cap: Number.POSITIVE_INFINITY });
  });

  it("maps every constraint kind to exactly one fact kind and one published breach code", () => {
    expect(factKindFor(budgetConstraint(150, "$100–150"))).toBe("price");
    expect(factKindFor({ kind: "in-stock" })).toBe("in-stock");
    expect(factKindFor({ kind: "width", value: "wide" })).toBe("width-options");
    expect(factKindFor({ kind: "surface", value: "trail" })).toBe("surfaces");
    expect(factKindFor({ kind: "form", value: "in-ear" })).toBe("form");
    expect(factKindFor({ kind: "connectivity", value: "multipoint" })).toBe("connectivity");

    expect(codeFor(budgetConstraint(150, "$100–150"))).toBe("budget-exceeded");
    expect(codeFor({ kind: "in-stock" })).toBe("out-of-stock");
    expect(codeFor({ kind: "width", value: "wide" })).toBe("width-unavailable");
    expect(codeFor({ kind: "surface", value: "trail" })).toBe("surface-mismatch");
    expect(codeFor({ kind: "form", value: "in-ear" })).toBe("form-unavailable");
    expect(codeFor({ kind: "connectivity", value: "multipoint" })).toBe("connectivity-missing");
  });
});

describe("rendering, because a verdict nobody can read cannot be audited", () => {
  it("states the ceiling for a bounded budget and says so for an unbounded one", () => {
    expect(describeRequirement(budgetConstraint(150, "$100–150"))).toBe(
      "price at or below $150 ($100–150)",
    );
    expect(describeRequirement(budgetConstraint(Number.POSITIVE_INFINITY, "over $200"))).toBe(
      "no price ceiling (over $200)",
    );
  });

  it("formats prices without locale dependence", () => {
    expect(formatPrice(150)).toBe("$150");
    expect(formatPrice(164.499)).toBe("$164.50");
  });

  it("renders each observed fact kind", () => {
    expect(describeObserved("price", 164.5)).toBe("$164.50");
    expect(describeObserved("in-stock", false)).toBe("out of stock");
    expect(describeObserved("form", "over-ear")).toBe("over-ear");
    expect(describeObserved("width-options", ["standard", "wide"])).toBe("standard, wide");
    expect(describeObserved("connectivity", [])).toBe("none listed");
  });
});
