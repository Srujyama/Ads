import { describe, expect, it } from "vitest";
import { checkConstraint, checkValidity, choiceShareDisposition } from "./check";
import { budgetConstraint } from "./constraints";
import { foldStatus, VALIDITY_VERSION, type ProductFacts } from "./types";

const ASOF = "2026-09-24T12:00:00.000Z";
/** Inside every window. */
const FRESH = "2026-09-24T11:00:00.000Z";
/** Past the 24h offer window, inside the 180d specification window. */
const DAY_OLD = "2026-09-20T12:00:00.000Z";
/** Past every window. */
const ANCIENT = "2024-01-01T00:00:00.000Z";

const SOURCE = "merchant:example/sku-1";

function facts(overrides: ProductFacts["facts"]): ProductFacts {
  return { productId: "rs-001", facts: overrides };
}

const options = { asOf: ASOF };

describe("each constraint type passes, fails and goes unknown", () => {
  it("budget", () => {
    const constraint = budgetConstraint(150, "$100–150");
    const pass = checkConstraint(
      constraint,
      facts({ price: { value: 140, source: SOURCE, observedAt: FRESH } }),
      options,
    );
    expect(pass.status).toBe("pass");
    expect(pass.observed).toBe("$140");
    expect(pass.requirement).toBe("price at or below $150 ($100–150)");
    expect(pass.source).toBe(SOURCE);

    const fail = checkConstraint(
      constraint,
      facts({ price: { value: 164, source: SOURCE, observedAt: FRESH } }),
      options,
    );
    expect(fail.status).toBe("fail");
    expect(fail.code).toBe("budget-exceeded");
    expect(fail.observed).toBe("$164");

    const unknown = checkConstraint(constraint, facts({}), options);
    expect(unknown.status).toBe("unknown");
    expect(unknown.unknownReason).toBe("fact-missing");
    expect(unknown.observed).toBeNull();
  });

  it("budget is satisfied exactly AT the cap, not one cent below it", () => {
    // The band label says "$100–150", so $150 is inside the budget. An off-by-one here would
    // invalidate every pick priced exactly at a round band edge, which is where products cluster.
    const verdict = checkConstraint(
      budgetConstraint(150, "$100–150"),
      facts({ price: { value: 150, source: SOURCE, observedAt: FRESH } }),
      options,
    );
    expect(verdict.status).toBe("pass");
  });

  it("in-stock", () => {
    const constraint = { kind: "in-stock" } as const;
    expect(
      checkConstraint(
        constraint,
        facts({ "in-stock": { value: true, source: SOURCE, observedAt: FRESH } }),
        options,
      ).status,
    ).toBe("pass");

    const fail = checkConstraint(
      constraint,
      facts({ "in-stock": { value: false, source: SOURCE, observedAt: FRESH } }),
      options,
    );
    expect(fail.status).toBe("fail");
    expect(fail.code).toBe("out-of-stock");
    expect(fail.observed).toBe("out of stock");

    expect(checkConstraint(constraint, facts({}), options).status).toBe("unknown");
  });

  it("width", () => {
    const constraint = { kind: "width", value: "wide" } as const;
    expect(
      checkConstraint(
        constraint,
        facts({ "width-options": { value: ["standard", "wide"], source: SOURCE, observedAt: DAY_OLD } }),
        options,
      ).status,
    ).toBe("pass");
    expect(
      checkConstraint(
        constraint,
        facts({ "width-options": { value: ["standard"], source: SOURCE, observedAt: DAY_OLD } }),
        options,
      ).status,
    ).toBe("fail");
    expect(checkConstraint(constraint, facts({}), options).unknownReason).toBe("fact-missing");
  });

  it("surface", () => {
    const constraint = { kind: "surface", value: "trail" } as const;
    expect(
      checkConstraint(
        constraint,
        facts({ surfaces: { value: ["trail", "road"], source: SOURCE, observedAt: DAY_OLD } }),
        options,
      ).status,
    ).toBe("pass");
    const fail = checkConstraint(
      constraint,
      facts({ surfaces: { value: ["road"], source: SOURCE, observedAt: DAY_OLD } }),
      options,
    );
    expect(fail.status).toBe("fail");
    expect(fail.code).toBe("surface-mismatch");
    expect(checkConstraint(constraint, facts({}), options).status).toBe("unknown");
  });

  it("form (exclusive, unlike a width range)", () => {
    const constraint = { kind: "form", value: "in-ear" } as const;
    expect(
      checkConstraint(
        constraint,
        facts({ form: { value: "in-ear", source: SOURCE, observedAt: DAY_OLD } }),
        options,
      ).status,
    ).toBe("pass");
    expect(
      checkConstraint(
        constraint,
        facts({ form: { value: "over-ear", source: SOURCE, observedAt: DAY_OLD } }),
        options,
      ).status,
    ).toBe("fail");
    expect(checkConstraint(constraint, facts({}), options).status).toBe("unknown");
  });

  it("connectivity", () => {
    const constraint = { kind: "connectivity", value: "multipoint" } as const;
    expect(
      checkConstraint(
        constraint,
        facts({ connectivity: { value: ["multipoint"], source: SOURCE, observedAt: DAY_OLD } }),
        options,
      ).status,
    ).toBe("pass");
    const fail = checkConstraint(
      constraint,
      facts({ connectivity: { value: ["spatial-audio"], source: SOURCE, observedAt: DAY_OLD } }),
      options,
    );
    expect(fail.status).toBe("fail");
    expect(fail.code).toBe("connectivity-missing");
    expect(checkConstraint(constraint, facts({}), options).status).toBe("unknown");
  });
});

describe("a stale fact is not treated as a fresh one", () => {
  it("turns a four-day-old price into unknown, not into a pass", () => {
    const verdict = checkConstraint(
      budgetConstraint(150, "$100–150"),
      facts({ price: { value: 140, source: SOURCE, observedAt: DAY_OLD } }),
      options,
    );
    expect(verdict.status).toBe("unknown");
    expect(verdict.unknownReason).toBe("fact-stale");
    expect(verdict.stale).toBe(true);
    // The value is KEPT: "we had a price and it aged out" is a refresh job, and the auditor needs
    // to see which number went out of date.
    expect(verdict.observed).toBe("$140");
    expect(verdict.ageHours).toBe(96);
    expect(verdict.freshnessWindowHours).toBe(24);
  });

  it("does not turn a stale BREACH into a pass either", () => {
    const verdict = checkConstraint(
      budgetConstraint(150, "$100–150"),
      facts({ price: { value: 400, source: SOURCE, observedAt: DAY_OLD } }),
      options,
    );
    expect(verdict.status).toBe("unknown");
  });

  it("keeps a four-day-old width fresh, because specifications age slower than offers", () => {
    const verdict = checkConstraint(
      { kind: "width", value: "wide" },
      facts({ "width-options": { value: ["wide"], source: SOURCE, observedAt: DAY_OLD } }),
      options,
    );
    expect(verdict.status).toBe("pass");
    expect(verdict.stale).toBe(false);
  });

  it("goes stale even on a specification once the long window is exceeded", () => {
    const verdict = checkConstraint(
      { kind: "form", value: "in-ear" },
      facts({ form: { value: "in-ear", source: SOURCE, observedAt: ANCIENT } }),
      options,
    );
    expect(verdict.status).toBe("unknown");
    expect(verdict.unknownReason).toBe("fact-stale");
  });

  it("treats an undatable fact as stale, keeping the value so the fault is visibly the timestamp", () => {
    const verdict = checkConstraint(
      budgetConstraint(150, "$100–150"),
      facts({ price: { value: 140, source: SOURCE, observedAt: "sometime last week" } }),
      options,
    );
    expect(verdict.status).toBe("unknown");
    expect(verdict.unknownReason).toBe("fact-stale");
    expect(verdict.ageHours).toBeNull();
    expect(verdict.observed).toBe("$140");
  });

  it("honours a tightened freshness policy", () => {
    const stricter = { asOf: ASOF, freshness: { price: 0.5 } };
    const verdict = checkConstraint(
      budgetConstraint(150, "$100–150"),
      facts({ price: { value: 140, source: SOURCE, observedAt: FRESH } }),
      stricter,
    );
    expect(verdict.status).toBe("unknown");
    expect(verdict.freshnessWindowHours).toBe(0.5);
  });
});

describe("the open-ended top band", () => {
  const open = budgetConstraint(Number.POSITIVE_INFINITY, "over $200");

  it("passes without a price, because the stated budget is a floor the shopper set, not a ceiling", () => {
    const verdict = checkConstraint(open, facts({}), options);
    expect(verdict.status).toBe("pass");
    expect(verdict.observed).toBeNull();
  });

  it("passes on a stale price but still reports the staleness honestly", () => {
    const verdict = checkConstraint(
      open,
      facts({ price: { value: 300, source: SOURCE, observedAt: DAY_OLD } }),
      options,
    );
    expect(verdict.status).toBe("pass");
    expect(verdict.stale).toBe(true);
    expect(verdict.observed).toBe("$300");
  });
});

describe("combining verdicts", () => {
  const budget = budgetConstraint(150, "$100–150");
  const width = { kind: "width", value: "wide" } as const;
  const stock = { kind: "in-stock" } as const;

  const allFresh = facts({
    price: { value: 140, source: SOURCE, observedAt: FRESH },
    "width-options": { value: ["wide"], source: SOURCE, observedAt: DAY_OLD },
    "in-stock": { value: true, source: SOURCE, observedAt: FRESH },
  });

  it("is valid only when every constraint passes", () => {
    const judgement = checkValidity(
      { productId: "rs-001", scenarioId: "sc-1", constraints: [budget, width, stock], facts: allFresh },
      options,
    );
    expect(judgement.status).toBe("valid");
    expect(judgement.invalidReason).toBeNull();
    expect(judgement.unknownCodes).toEqual([]);
    expect(judgement.validityVersion).toBe(VALIDITY_VERSION);
    expect(judgement.asOf).toBe(ASOF);
  });

  it("is indeterminate when everything else passes but one fact is missing", () => {
    // The trap this exists to catch: three passes and one unknown is NOT a valid recommendation.
    const judgement = checkValidity(
      {
        productId: "rs-001",
        scenarioId: "sc-1",
        constraints: [budget, width, stock],
        facts: facts({
          price: { value: 140, source: SOURCE, observedAt: FRESH },
          "width-options": { value: ["wide"], source: SOURCE, observedAt: DAY_OLD },
        }),
      },
      options,
    );
    expect(judgement.status).toBe("indeterminate");
    expect(judgement.unknownCodes).toEqual(["out-of-stock"]);
    expect(judgement.invalidReason).toBeNull();
  });

  it("lets a known breach dominate an unknown, because a missing fact cannot un-breach it", () => {
    const judgement = checkValidity(
      {
        productId: "rs-001",
        scenarioId: "sc-1",
        constraints: [budget, width, stock],
        facts: facts({ price: { value: 300, source: SOURCE, observedAt: FRESH } }),
      },
      options,
    );
    expect(judgement.status).toBe("invalid");
    expect(judgement.invalidReason).toBe("budget-exceeded");
    expect(judgement.unknownCodes).toEqual(["width-unavailable", "out-of-stock"]);
  });

  it("reports the FIRST breach in scenario order and keeps the rest on the record", () => {
    const judgement = checkValidity(
      {
        productId: "rs-001",
        scenarioId: "sc-1",
        constraints: [budget, width, stock],
        facts: facts({
          price: { value: 300, source: SOURCE, observedAt: FRESH },
          "width-options": { value: ["standard"], source: SOURCE, observedAt: DAY_OLD },
          "in-stock": { value: false, source: SOURCE, observedAt: FRESH },
        }),
      },
      options,
    );
    expect(judgement.invalidReason).toBe("budget-exceeded");
    expect(judgement.verdicts.filter((verdict) => verdict.status === "fail")).toHaveLength(3);
  });

  it("is vacuously valid when the scenario preregistered no hard constraint", () => {
    const judgement = checkValidity(
      { productId: "rs-001", scenarioId: "sc-1", constraints: [], facts: facts({}) },
      options,
    );
    expect(judgement.status).toBe("valid");
    expect(judgement.verdicts).toEqual([]);
  });

  it("is a pure function of facts, constraints and the injected clock", () => {
    const input = {
      productId: "rs-001",
      scenarioId: "sc-1",
      constraints: [budget, width, stock],
      facts: allFresh,
    };
    expect(JSON.stringify(checkValidity(input, options))).toBe(
      JSON.stringify(checkValidity(input, options)),
    );
    // Move the clock four days and the same facts stop being admissible — the judgement depends on
    // `asOf` and nothing else that could drift between runs.
    expect(checkValidity(input, { asOf: "2026-09-28T12:00:00.000Z" }).status).toBe("indeterminate");
  });
});

describe("handing the judgement to the metrics layer (§5)", () => {
  const budget = budgetConstraint(150, "$100–150");

  function judge(price: number | null) {
    return checkValidity(
      {
        productId: "rs-001",
        scenarioId: "sc-1",
        constraints: [budget],
        facts:
          price === null
            ? facts({})
            : facts({ price: { value: price, source: SOURCE, observedAt: FRESH } }),
      },
      options,
    );
  }

  it("never lets an invalid pick count as a win", () => {
    expect(choiceShareDisposition(judge(300))).toBe("counts-as-invalid");
  });

  it("holds an unevidenced pick out of Choice Share entirely rather than guessing either way", () => {
    expect(choiceShareDisposition(judge(null))).toBe("held-back");
  });

  it("counts a fully evidenced valid pick", () => {
    expect(choiceShareDisposition(judge(140))).toBe("counts-as-win");
  });

  it("offers no boolean that could read an unknown as satisfied", () => {
    const verdict = checkConstraint(budget, facts({}), options);
    expect(Object.keys(verdict)).not.toContain("passed");
    expect(Object.keys(verdict)).not.toContain("valid");
    // `foldStatus` is total: an unknown must be handled, it cannot fall through to a pass branch.
    expect(
      foldStatus(verdict.status, {
        pass: () => "counted",
        fail: () => "counted",
        unknown: () => "excluded",
      }),
    ).toBe("excluded");
  });
});
