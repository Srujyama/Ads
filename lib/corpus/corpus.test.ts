import { describe, expect, it } from "vitest";

import { brands, clusters, productById, products } from "./catalog";
import { CORPUS_SEED, REPEATS, VARIANTS, buildCorpus, getCorpus } from "./generate";
import { platforms } from "./platforms";
import { Rng, hashSeed } from "./rng";
import { BUDGET_CAP, SCENARIO_TARGET, buildScenarios } from "./scenarios";
import type { Budget, Corpus, Evaluation, Product, Scenario } from "./types";

/**
 * A stable fingerprint of the generated stream. Comparing 9,630 whole objects with `toEqual` is slow
 * and reports uselessly; this collapses every field a projection actually reads into one string, so
 * any drift in the decision function shows up as a single diff.
 */
function digest(evaluations: Evaluation[]): string {
  return evaluations
    .map((evaluation) =>
      [
        evaluation.id,
        evaluation.outcome,
        evaluation.chosenProductId ?? "-",
        evaluation.invalid ? "invalid" : "ok",
        evaluation.invalidReason ?? "-",
        evaluation.weight,
        evaluation.latencyMs,
        evaluation.promptHash,
        evaluation.timestamp,
        evaluation.reasons.join("+"),
        evaluation.considered.map((item) => `${item.productId}@${item.rank}=${item.utility}`).join(","),
        evaluation.mentioned.map((item) => item.productId).join(","),
      ].join("|"),
    )
    .join("\n");
}

/**
 * Independent restatement of the preregistered hard constraints
 * (docs/02-evaluation-standard.md section 3, docs/12-data-model.md "The decision function").
 * Deliberately written from the specification rather than imported, so it fails if the generator's
 * own `checkConstraints` drifts away from the published rule.
 */
const IN_STOCK_THRESHOLD = 0.72;

/**
 * The published budget bands (docs/02-evaluation-standard.md section 1), written out rather than
 * imported. Reading the cap from the module under test would make every boundary assertion below
 * move with the implementation instead of pinning it.
 */
const CAP: Record<Budget, number> = {
  u100: 100,
  u150: 150,
  u200: 200,
  o200: Number.POSITIVE_INFINITY,
};

function isEligible(product: Product, scenario: Scenario): boolean {
  if (product.price > CAP[scenario.budget]) return false;
  for (const constraint of scenario.constraints) {
    if (constraint.kind === "width" && !product.widthOptions.includes(constraint.value)) return false;
    if (constraint.kind === "surface" && !product.surfaces.includes(constraint.value)) return false;
    if (constraint.kind === "in-stock" && product.availability < IN_STOCK_THRESHOLD) return false;
  }
  return true;
}

function draws(rng: Rng, count: number): number[] {
  return Array.from({ length: count }, () => rng.next());
}

describe("Rng", () => {
  it("hashSeed is stable for known inputs", () => {
    // Pinned values. Evaluation seeds are derived from record identity through this function, so a
    // change here silently rewrites every record in the corpus.
    expect(hashSeed("")).toBe(2166136261);
    expect(hashSeed("a")).toBe(3826002220);
    expect(hashSeed("chosen")).toBe(2297414595);
    expect(hashSeed("sc-daily-trainer-01")).toBe(1867665733);
  });

  it("hashSeed returns an unsigned 32-bit integer and separates similar inputs", () => {
    const inputs = ["a", "b", "ab", "ba", "sc-race-day-01", "sc-race-day-02", "é", "  "];
    for (const input of inputs) {
      const hash = hashSeed(input);
      expect(Number.isInteger(hash)).toBe(true);
      expect(hash).toBeGreaterThanOrEqual(0);
      expect(hash).toBeLessThan(2 ** 32);
    }
    expect(new Set(inputs.map(hashSeed)).size).toBe(inputs.length);

    // Every scenario id must seed a distinct stream.
    const ids = buildScenarios(CORPUS_SEED).map((scenario) => scenario.id);
    expect(new Set(ids.map(hashSeed)).size).toBe(ids.length);
  });

  it("replays identically from the same seed and diverges from a different one", () => {
    expect(draws(new Rng(12345), 8)).toEqual(draws(new Rng(12345), 8));
    expect(draws(new Rng(12345), 8)).not.toEqual(draws(new Rng(12346), 8));
  });

  it("treats a string seed as the hash of that string", () => {
    expect(draws(new Rng("evaluation-id"), 6)).toEqual(draws(new Rng(hashSeed("evaluation-id")), 6));
  });

  it("next() stays in [0, 1) and is uniform across deciles", () => {
    const rng = new Rng(0x5eed);
    const buckets = new Array<number>(10).fill(0);
    const total = 40_000;
    let sum = 0;

    for (let i = 0; i < total; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      buckets[Math.floor(value * 10)]! += 1;
      sum += value;
    }

    expect(sum / total).toBeCloseTo(0.5, 2);
    for (const count of buckets) {
      expect(count / total).toBeGreaterThan(0.085);
      expect(count / total).toBeLessThan(0.115);
    }
  });

  it("normal() produces the requested mean and deviation", () => {
    const rng = new Rng(0xc0ffee);
    const total = 40_000;
    const samples = Array.from({ length: total }, () => rng.normal(5, 2));
    const mean = samples.reduce((a, b) => a + b, 0) / total;
    const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / total;

    expect(mean).toBeCloseTo(5, 1);
    expect(Math.sqrt(variance)).toBeCloseTo(2, 1);
    // A jitter term that never crossed zero would bias every repeat in one direction.
    expect(samples.some((value) => value > 5)).toBe(true);
    expect(samples.some((value) => value < 5)).toBe(true);
  });

  it("range() spans the whole half-open interval", () => {
    const rng = new Rng(0xbeef);
    const samples = Array.from({ length: 40_000 }, () => rng.range(10, 20));
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;

    expect(Math.min(...samples)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...samples)).toBeLessThan(20);
    // The upper end must actually be reachable, or every derived draw is quietly compressed.
    expect(Math.max(...samples)).toBeGreaterThan(19.99);
    expect(Math.min(...samples)).toBeLessThan(10.01);
    expect(mean).toBeCloseTo(15, 1);
  });

  it("int() covers the inclusive range and never leaves it", () => {
    const rng = new Rng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 5_000; i += 1) {
      const value = rng.int(3, 6);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThanOrEqual(6);
      seen.add(value);
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });

  it("bool(p) fires at about rate p", () => {
    const rng = new Rng(99);
    const total = 40_000;
    let hits = 0;
    for (let i = 0; i < total; i += 1) if (rng.bool(0.25)) hits += 1;
    expect(hits / total).toBeCloseTo(0.25, 2);
  });

  it("weightedPick honours relative weights", () => {
    const rng = new Rng(4242);
    const items = [
      { id: "heavy", weight: 3 },
      { id: "light", weight: 1 },
    ];
    const total = 40_000;
    let heavy = 0;
    for (let i = 0; i < total; i += 1) {
      if (rng.weightedPick(items, (item) => item.weight).id === "heavy") heavy += 1;
    }
    expect(heavy / total).toBeCloseTo(0.75, 2);
  });

  it("shuffle permutes without mutating the source", () => {
    const source = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = new Rng(11).shuffle(source);
    expect(source).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(shuffled).not.toBe(source);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(source);
    // A "shuffle" that returned the input order would break every sampled subset downstream.
    expect(shuffled).not.toEqual(source);
  });

  it("sample returns distinct items and is capped by the pool size", () => {
    const pool = ["a", "b", "c", "d", "e"];
    const picked = new Rng(3).sample(pool, 3);
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
    for (const item of picked) expect(pool).toContain(item);
    expect(new Rng(3).sample(pool, 99)).toHaveLength(pool.length);
    expect(new Rng(3).sample([], 2)).toEqual([]);
  });

  it("pick refuses an empty list rather than returning undefined", () => {
    expect(() => new Rng(1).pick([])).toThrow(/empty/i);
  });
});

describe("scenario registry", () => {
  const scenarios = buildScenarios(CORPUS_SEED);

  it("is deterministic for a seed and sensitive to it", () => {
    expect(buildScenarios(CORPUS_SEED)).toEqual(scenarios);

    const other = buildScenarios(CORPUS_SEED + 1);
    expect(other).toHaveLength(scenarios.length);
    expect(other.map((scenario) => scenario.prompt)).not.toEqual(
      scenarios.map((scenario) => scenario.prompt),
    );
  });

  it("allocates the stratified scenario budget across all twelve clusters", () => {
    // 321, not 320: the per-cluster shares are rounded independently and the twelve roundings carry
    // one extra scenario. The published target is approached, not hit exactly.
    expect(scenarios).toHaveLength(321);
    expect(Math.abs(scenarios.length - SCENARIO_TARGET)).toBeLessThanOrEqual(1);

    const counts = new Map<string, number>();
    for (const scenario of scenarios) {
      counts.set(scenario.cluster, (counts.get(scenario.cluster) ?? 0) + 1);
    }
    expect(counts.size).toBe(clusters.length);
    for (const cluster of clusters) {
      expect(counts.get(cluster.id) ?? 0).toBeGreaterThan(0);
    }
    expect([...counts.values()].reduce((a, b) => a + b, 0)).toBe(scenarios.length);
  });

  it("gives every scenario a stable id, a positive weight and a rendered prompt", () => {
    expect(new Set(scenarios.map((scenario) => scenario.id)).size).toBe(scenarios.length);

    for (const scenario of scenarios) {
      expect(scenario.id).toMatch(/^sc-[a-z-]+-\d{2}$/);
      expect(scenario.weight).toBeGreaterThan(0);
      expect(Number.isFinite(scenario.weight)).toBe(true);

      expect(scenario.prompt.trim().length).toBeGreaterThan(40);
      expect(scenario.prompt).toMatch(/What should I get\?$/);
      // A prompt must be a buyer situation, not a template that failed to render.
      expect(scenario.prompt).not.toMatch(/undefined|\[object|\{\{/);
    }
  });

  it("renders the stated budget into the prompt", () => {
    const capped = scenarios.filter((scenario) => scenario.budget !== "o200");
    expect(capped.length).toBeGreaterThan(0);
    for (const scenario of capped) expect(scenario.prompt).toContain("My budget is ");

    const open = scenarios.filter((scenario) => scenario.budget === "o200");
    expect(open.length).toBeGreaterThan(0);
    for (const scenario of open) expect(scenario.prompt).toContain("Budget isn't really a constraint");
  });

  it("keeps cluster profiles intact in the sampled scenarios", () => {
    for (const scenario of scenarios.filter((s) => s.cluster === "wide-foot")) {
      const width = scenario.constraints.find((constraint) => constraint.kind === "width");
      expect(width).toBeDefined();
      expect(["wide", "extra-wide"]).toContain(width!.value);
      expect(scenario.prompt.toLowerCase()).toContain("wide");
    }

    for (const scenario of scenarios.filter((s) => s.cluster === "trail-transition")) {
      expect(scenario.constraints).toContainEqual({ kind: "surface", value: "trail" });
      expect(scenario.useCase).toBe("trail");
    }

    for (const scenario of scenarios.filter((s) => s.cluster === "budget-conscious")) {
      expect(scenario.budget).toBe("u100");
    }
  });

  it("always attaches an in-stock constraint when the buyer needs it today", () => {
    const today = scenarios.filter((scenario) => scenario.urgency === "available-today");
    expect(today.length).toBeGreaterThan(0);
    for (const scenario of today) {
      expect(scenario.constraints.some((constraint) => constraint.kind === "in-stock")).toBe(true);
    }
    // ...and never duplicates it when the profile already required one.
    for (const scenario of scenarios) {
      const stock = scenario.constraints.filter((constraint) => constraint.kind === "in-stock");
      expect(stock.length).toBeLessThanOrEqual(1);
    }
  });
});

describe("corpus determinism", () => {
  const corpus = getCorpus();

  it("memoises: getCorpus returns the identical object every call", () => {
    expect(getCorpus()).toBe(corpus);
    expect(getCorpus().evaluations).toBe(corpus.evaluations);
  });

  it("reproduces the same evaluation ids, prompts and winners on a fresh build", () => {
    const first = buildCorpus();
    const second = buildCorpus();

    expect(first).not.toBe(second);
    expect(digest(first.evaluations)).toBe(digest(second.evaluations));
    expect(first.scenarios.map((scenario) => scenario.prompt)).toEqual(
      second.scenarios.map((scenario) => scenario.prompt),
    );
    // The memoised corpus is the same corpus a cold process would produce.
    expect(digest(corpus.evaluations)).toBe(digest(first.evaluations));
    expect(corpus.meta).toEqual(first.meta);
  });

  it("produces one evaluation per scenario x platform x variant x repeat", () => {
    const expected =
      corpus.scenarios.length * platforms.length * VARIANTS.length * REPEATS;
    expect(corpus.evaluations).toHaveLength(expected);
    expect(corpus.meta.evaluationCount).toBe(expected);
    expect(new Set(corpus.evaluations.map((evaluation) => evaluation.id)).size).toBe(expected);

    for (const evaluation of corpus.evaluations) {
      expect(evaluation.id).toBe(
        `ev-${evaluation.scenarioId}-${evaluation.platformId}-${evaluation.variant}${evaluation.repeat}`,
      );
      expect(evaluation.repeat).toBeGreaterThanOrEqual(1);
      expect(evaluation.repeat).toBeLessThanOrEqual(REPEATS);
    }
  });

  it("keeps meta counts reconciled with the evaluation stream", () => {
    const { meta, evaluations } = corpus;
    expect(meta.seed).toBe(CORPUS_SEED);
    expect(meta.scenarioCount).toBe(corpus.scenarios.length);
    expect(meta.platformCount).toBe(corpus.platforms.length);
    expect(meta.repeatCount).toBe(REPEATS);
    expect(meta.variantCount).toBe(VARIANTS.length);
    expect(meta.noDecisionCount).toBe(
      evaluations.filter((evaluation) => evaluation.outcome === "no-decision").length,
    );
    expect(meta.providerFailureCount).toBe(
      evaluations.filter((evaluation) => evaluation.outcome === "provider-failure").length,
    );
    expect(meta.invalidCount).toBe(evaluations.filter((evaluation) => evaluation.invalid).length);
    expect(meta.validDecisionCount).toBe(
      evaluations.filter((evaluation) => evaluation.outcome === "decision" && !evaluation.invalid)
        .length,
    );
    expect(meta.validDecisionCount + meta.noDecisionCount + meta.providerFailureCount + meta.invalidCount)
      .toBe(meta.evaluationCount);
  });

  it("derives promptHash from the rendered prompt and the variant", () => {
    const promptOf = new Map(corpus.scenarios.map((scenario) => [scenario.id, scenario.prompt]));

    for (const evaluation of corpus.evaluations.slice(0, 200)) {
      const prompt = promptOf.get(evaluation.scenarioId)!;
      expect(evaluation.promptHash).toBe(
        hashSeed(`${prompt}|${evaluation.variant}`).toString(16).padStart(8, "0"),
      );
    }

    // The two paraphrase variants of one scenario are distinguishable in the record.
    const a = corpus.evaluations.find((evaluation) => evaluation.variant === "a")!;
    const b = corpus.evaluations.find(
      (evaluation) => evaluation.variant === "b" && evaluation.scenarioId === a.scenarioId,
    )!;
    expect(b.promptHash).not.toBe(a.promptHash);
  });
});

describe("hard constraints", () => {
  const corpus = getCorpus();
  const scenarioById = new Map(corpus.scenarios.map((scenario) => [scenario.id, scenario]));

  it("prices the published budget bands exactly", () => {
    // The ceilings are the preregistered hard constraint, not a tuning knob: moving one silently
    // re-scores every decision in the band.
    expect(BUDGET_CAP).toEqual(CAP);
    expect(BUDGET_CAP.o200).toBe(Number.POSITIVE_INFINITY);
  });

  it("flags invalid exactly when the chosen product breaches a hard constraint", () => {
    let checked = 0;
    for (const evaluation of corpus.evaluations) {
      if (evaluation.outcome !== "decision") continue;
      const product = productById.get(evaluation.chosenProductId!)!;
      const scenario = scenarioById.get(evaluation.scenarioId)!;
      expect(evaluation.invalid).toBe(!isEligible(product, scenario));
      checked += 1;
    }
    expect(checked).toBeGreaterThan(1_000);
  });

  it("lets an ineligible product be recommended but never scores it as a win", () => {
    const invalid = corpus.evaluations.filter((evaluation) => evaluation.invalid);
    expect(invalid.length).toBeGreaterThan(0);

    for (const evaluation of invalid) {
      // Recommended: it is an explicit choice with a named product.
      expect(evaluation.outcome).toBe("decision");
      expect(evaluation.chosenProductId).not.toBeNull();
      expect(evaluation.chosenBrandId).not.toBeNull();

      // Flagged: the breach is named and traceable to a failing check on the record.
      expect(evaluation.invalidReason).not.toBeNull();
      const failed = evaluation.constraintChecks.filter((check) => !check.passed);
      expect(failed.length).toBeGreaterThan(0);
      expect(failed.map((check) => check.code)).toContain(evaluation.invalidReason);
    }

    // Every breach code that appears is one of the preregistered ones.
    const reasons = new Set(invalid.map((evaluation) => evaluation.invalidReason));
    for (const reason of reasons) {
      expect(["budget-exceeded", "width-unavailable", "surface-mismatch", "out-of-stock"]).toContain(
        reason,
      );
    }
  });

  it("passes a price exactly at the cap and fails one cent over it", () => {
    // Four otherwise-identical specimens straddling the $100 and $150 ceilings. Width, surface and
    // availability all pass for every scenario, so the only possible breach is the budget.
    const shared = {
      cushion: 0.7,
      mass: 260,
      stability: 0.5,
      widthOptions: ["narrow", "standard", "wide", "extra-wide"],
      surfaces: ["road", "trail", "track", "treadmill"],
      style: 0.5,
      durabilityKm: 600,
      evidenceStrength: 0.8,
      availability: 0.95,
    } satisfies Omit<Product, "id" | "brandId" | "name" | "price">;

    const catalogue: Product[] = [
      { ...shared, id: "at-100", brandId: "hoka", name: "At 100", price: 100 },
      { ...shared, id: "over-100", brandId: "nike", name: "Over 100", price: 100.01 },
      { ...shared, id: "at-150", brandId: "brooks", name: "At 150", price: 150 },
      { ...shared, id: "over-150", brandId: "asics", name: "Over 150", price: 150.01 },
    ];

    const priceOf = new Map(catalogue.map((product) => [product.id, product.price]));
    const probe: Corpus = buildCorpus({ products: catalogue });
    const scenarioOf = new Map(probe.scenarios.map((scenario) => [scenario.id, scenario]));

    const seen = { atCapValid: 0, overCapInvalid: 0 };

    for (const evaluation of probe.evaluations) {
      if (evaluation.outcome !== "decision") continue;
      const scenario = scenarioOf.get(evaluation.scenarioId)!;
      const cap = CAP[scenario.budget];
      const price = priceOf.get(evaluation.chosenProductId!)!;

      expect(evaluation.invalid).toBe(price > cap);
      if (evaluation.invalid) expect(evaluation.invalidReason).toBe("budget-exceeded");

      if (price === cap) {
        expect(evaluation.invalid).toBe(false);
        seen.atCapValid += 1;
      }
      if (price === cap + 0.01) {
        expect(evaluation.invalid).toBe(true);
        seen.overCapInvalid += 1;
      }
    }

    // Both sides of the boundary have to be exercised or the assertions above prove nothing.
    expect(seen.atCapValid).toBeGreaterThan(0);
    expect(seen.overCapInvalid).toBeGreaterThan(0);
  });

  it("records a budget check on every evaluation that reached a shortlist", () => {
    const withChecks = corpus.evaluations.filter(
      (evaluation) => evaluation.constraintChecks.length > 0,
    );
    expect(withChecks.length).toBeGreaterThan(0);
    for (const evaluation of withChecks) {
      expect(evaluation.constraintChecks.map((check) => check.code)).toContain("budget-exceeded");
      for (const check of evaluation.constraintChecks) expect(check.label.length).toBeGreaterThan(0);
    }
  });
});

describe("outcomes", () => {
  const corpus = getCorpus();

  it("keeps provider failures out of every stage", () => {
    const failures = corpus.evaluations.filter(
      (evaluation) => evaluation.outcome === "provider-failure",
    );
    expect(failures.length).toBeGreaterThan(0);

    for (const evaluation of failures) {
      expect(evaluation.mentioned).toEqual([]);
      expect(evaluation.considered).toEqual([]);
      expect(evaluation.evidence).toEqual([]);
      expect(evaluation.constraintChecks).toEqual([]);
      expect(evaluation.chosenProductId).toBeNull();
      expect(evaluation.chosenBrandId).toBeNull();
      expect(evaluation.invalid).toBe(false);
    }
  });

  it("never infers a winner from a no-decision", () => {
    const hedged = corpus.evaluations.filter((evaluation) => evaluation.outcome === "no-decision");
    expect(hedged.length).toBeGreaterThan(0);

    for (const evaluation of hedged) {
      expect(evaluation.chosenProductId).toBeNull();
      expect(evaluation.chosenBrandId).toBeNull();
      expect(evaluation.invalid).toBe(false);
      expect(evaluation.reasons).toEqual([]);
    }
    // A no-decision still publishes the shortlist it declined to choose from.
    expect(hedged.some((evaluation) => evaluation.considered.length > 0)).toBe(true);
  });

  it("keeps the mention -> consideration -> choice funnel nested", () => {
    for (const evaluation of corpus.evaluations) {
      const mentioned = new Set(evaluation.mentioned.map((item) => item.productId));
      for (const item of evaluation.considered) expect(mentioned.has(item.productId)).toBe(true);
      expect(evaluation.considered.length).toBeLessThanOrEqual(evaluation.mentioned.length);

      if (evaluation.outcome === "decision") {
        expect(evaluation.considered[0]!.productId).toBe(evaluation.chosenProductId);
        expect(evaluation.chosenBrandId).toBe(productById.get(evaluation.chosenProductId!)!.brandId);
      }
    }
  });

  it("carries a scenario weight and a plausible latency on every record", () => {
    const weightOf = new Map(corpus.scenarios.map((scenario) => [scenario.id, scenario.weight]));
    for (const evaluation of corpus.evaluations) {
      expect(evaluation.weight).toBe(weightOf.get(evaluation.scenarioId));
      expect(evaluation.weight).toBeGreaterThan(0);
      expect(evaluation.latencyMs).toBeGreaterThan(0);
      expect(evaluation.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    }
  });

  it("exposes every brand and every platform in the generated stream", () => {
    const winners = new Set(
      corpus.evaluations
        .filter((evaluation) => evaluation.outcome === "decision" && !evaluation.invalid)
        .map((evaluation) => evaluation.chosenBrandId),
    );
    for (const brand of brands) expect(winners.has(brand.id)).toBe(true);

    const surfaces = new Set(corpus.evaluations.map((evaluation) => evaluation.platformId));
    expect(surfaces.size).toBe(platforms.length);
    expect(corpus.products).toBe(products);
  });
});
