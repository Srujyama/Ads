import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { CORPUS_SEED, METHOD_VERSION, buildCategoryCorpus, getCorpus } from "./generate";
import { runningShoes } from "./footwear";
import {
  HEADPHONE_BUDGET_CAP,
  headphoneProducts,
  wirelessHeadphones,
} from "./headphones";
import { headphonePlatforms } from "./headphones/platforms";
import { CATEGORY_IDS, DEFAULT_CATEGORY_ID, categories, categorySummaries } from "./registry";
import { choiceShares, isValidDecision, stageShares } from "../metrics/shares";
import type { HeadphoneProduct, HeadphoneScenario } from "./types";

const sha = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

/* ============================================================================================== */
/* THE PUBLISHED RECORD                                                                           */
/* ============================================================================================== */

/**
 * The running-shoes corpus is published. Opening a second category generalised the types, moved
 * the decision function into a shared kernel and made `getCorpus()` category-addressed — and NONE
 * of that was allowed to move a single shoe number.
 *
 * These digests were taken from the single-category generator that produced the published record,
 * before any of that work, by running the old code and the new code side by side. They are pinned
 * as literals rather than compared build-to-build on purpose: a test that only checks two fresh
 * builds against each other passes happily while both drift together.
 *
 * IF ONE OF THESE FAILS, the published record has moved. Revert; do not re-pin.
 */
const PILOT_EVALUATIONS_SHA =
  "a6db0407f8443fa99521864f6cb93702de3c1a1779d5fbc35ea00b06c5ac49f8";
const PILOT_SCENARIOS_SHA = "5be6651e40182e24c9d32a383254f96efd16bb0f1bac9c61d43aff04ab2e02c9";
const PILOT_PRODUCTS_SHA = "75604e77ba2b72d69d52ca82a264659179a1a719ee122e05e767c80c70275216";
const PILOT_PLATFORMS_SHA = "140d53a38e7bc7e9dd0d69d393c027c2606a2d8afd388336dffd6c807c21877f";

describe("the pilot corpus is byte-identical to the published record", () => {
  const corpus = getCorpus();

  it("reproduces the published evaluation stream exactly", () => {
    expect(sha(corpus.evaluations)).toBe(PILOT_EVALUATIONS_SHA);
    expect(corpus.evaluations).toHaveLength(9_630);
  });

  it("reproduces the published scenarios, shelf and platform table exactly", () => {
    expect(sha(corpus.scenarios)).toBe(PILOT_SCENARIOS_SHA);
    expect(sha(corpus.products)).toBe(PILOT_PRODUCTS_SHA);
    expect(sha(corpus.platforms)).toBe(PILOT_PLATFORMS_SHA);
  });

  it("keeps the published seed and method version", () => {
    expect(CORPUS_SEED).toBe(0x43484f53);
    expect(METHOD_VERSION).toBe("Pilot 0.4");
    expect(corpus.meta.seed).toBe(0x43484f53);
    expect(corpus.meta.version).toBe("Pilot 0.4");
    expect(corpus.meta.categorySlug).toBe("running-shoes");
  });

  it("is what `getCorpus()` returns with no argument, and what the default id returns", () => {
    expect(DEFAULT_CATEGORY_ID).toBe("running-shoes");
    expect(getCorpus("running-shoes")).toBe(corpus);
  });
});

/* ============================================================================================== */
/* THE REGISTRY                                                                                   */
/* ============================================================================================== */

describe("category registry", () => {
  it("carries both categories, pilot first", () => {
    expect(CATEGORY_IDS).toEqual(["running-shoes", "wireless-headphones"]);
    expect(categories[0]!.id).toBe(DEFAULT_CATEGORY_ID);
  });

  it("gives every category its own derived seed", () => {
    const seeds = categories.map((category) => category.seed);
    expect(new Set(seeds).size).toBe(seeds.length);
    expect(runningShoes.seed).toBe(CORPUS_SEED);
    expect(wirelessHeadphones.seed).not.toBe(CORPUS_SEED);
  });

  it("keeps brand, cluster and product ids globally unique across categories", () => {
    const brandIds = categories.flatMap((c) => c.brands.map((b) => b.id));
    const clusterIds = categories.flatMap((c) => c.clusters.map((x) => x.id));
    const productIds = categories.flatMap((c) => c.products.map((p) => p.id));
    const scenarioIds = categories.flatMap((c) => c.scenarios.map((s) => s.id));

    expect(new Set(brandIds).size).toBe(brandIds.length);
    expect(new Set(clusterIds).size).toBe(clusterIds.length);
    expect(new Set(productIds).size).toBe(productIds.length);
    expect(new Set(scenarioIds).size).toBe(scenarioIds.length);
  });

  it("reports a summary per category without inventing a status", () => {
    const summaries = categorySummaries();
    expect(summaries.map((s) => s.status)).toEqual(["live", "opening"]);
    for (const summary of summaries) {
      expect(summary.rationale.length).toBeGreaterThan(40);
      expect(summary.scenarioCount).toBeGreaterThan(0);
    }
  });
});

/* ============================================================================================== */
/* THE SECOND CATEGORY                                                                            */
/* ============================================================================================== */

describe("wireless headphones", () => {
  const corpus = getCorpus("wireless-headphones");
  const brandIds = corpus.brands.map((brand) => brand.id);
  const scenarios = corpus.scenarios as HeadphoneScenario[];
  const products = corpus.products as HeadphoneProduct[];

  it("memoises per category and never returns the pilot by accident", () => {
    expect(getCorpus("wireless-headphones")).toBe(corpus);
    expect(corpus).not.toBe(getCorpus());
    expect(corpus.meta.categoryId).toBe("wireless-headphones");
    expect(corpus.meta.category).toBe("Wireless headphones");
  });

  it("rebuilds identically from its own seed", () => {
    const first = buildCategoryCorpus("wireless-headphones");
    const second = buildCategoryCorpus("wireless-headphones");
    expect(first).not.toBe(second);
    expect(sha(first.evaluations)).toBe(sha(second.evaluations));
    expect(sha(first.evaluations)).toBe(sha(corpus.evaluations));
  });

  it("runs one evaluation per scenario x platform x variant x repeat", () => {
    expect(corpus.meta.evaluationCount).toBe(scenarios.length * 5 * 2 * 3);
    expect(corpus.evaluations).toHaveLength(corpus.meta.evaluationCount);
    expect(new Set(corpus.evaluations.map((e) => e.id)).size).toBe(corpus.meta.evaluationCount);
  });

  it("opens smaller than the pilot, and says so through its intervals rather than hiding it", () => {
    expect(scenarios.length).toBeLessThan(getCorpus().scenarios.length);
    expect(wirelessHeadphones.status).toBe("opening");

    const pilot = choiceShares(getCorpus().evaluations, getCorpus().brands.map((b) => b.id), 1);
    const opening = choiceShares(corpus.evaluations, brandIds, 1);
    const widest = (map: Map<string, { interval: { halfWidth: number } }>) =>
      Math.max(...[...map.values()].map((row) => row.interval.halfWidth));

    // Fewer scenarios, wider intervals. That relationship is the honesty of the instrument.
    expect(widest(opening)).toBeGreaterThan(widest(pilot));
  });

  /**
   * The point of the whole pass. Footwear's vocabulary must not appear anywhere in this category's
   * records — not in a scenario, not on a product, not in a reason code, not in a breach code.
   */
  it("inherits none of footwear's facets", () => {
    const footwearFacets = new Set([
      "narrow",
      "standard",
      "wide",
      "extra-wide",
      "road",
      "trail",
      "track",
      "treadmill",
      "everyday",
      "race",
      "walking",
      "stability",
      "travel",
      "beginner",
      "intermediate",
      "serious",
    ]);

    for (const scenario of scenarios) {
      expect(footwearFacets.has(scenario.useCase)).toBe(false);
      expect(footwearFacets.has(scenario.experience)).toBe(false);
      expect(footwearFacets.has(scenario.priority)).toBe(false);
      for (const constraint of scenario.constraints) {
        expect(["form", "connectivity", "in-stock"]).toContain(constraint.kind);
      }
    }

    for (const product of products) {
      expect(product).not.toHaveProperty("cushion");
      expect(product).not.toHaveProperty("mass");
      expect(product).not.toHaveProperty("widthOptions");
      expect(product).not.toHaveProperty("surfaces");
      expect(product).not.toHaveProperty("durabilityKm");
    }

    const shoeOnlyReasons = ["fit-cushion", "fit-stability", "fit-weight", "fit-surface", "fit-width"];
    const shoeOnlyBreaches = ["width-unavailable", "surface-mismatch"];
    for (const evaluation of corpus.evaluations) {
      for (const code of evaluation.reasons) expect(shoeOnlyReasons).not.toContain(code);
      for (const check of evaluation.constraintChecks) {
        expect(shoeOnlyBreaches).not.toContain(check.code);
      }
    }
  });

  it("has its own budget ceilings, and enforces them exactly", () => {
    expect(HEADPHONE_BUDGET_CAP).toEqual({
      u100: 100,
      u200: 200,
      u350: 350,
      o350: Number.POSITIVE_INFINITY,
    });

    const productById = new Map(products.map((product) => [product.id, product]));
    const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));

    let checked = 0;
    for (const evaluation of corpus.evaluations) {
      if (evaluation.outcome !== "decision") continue;
      const product = productById.get(evaluation.chosenProductId!)!;
      const scenario = scenarioById.get(evaluation.scenarioId)!;

      // Restated from the specification rather than imported, so it fails if the model drifts.
      let eligible = product.price <= HEADPHONE_BUDGET_CAP[scenario.budget];
      for (const constraint of scenario.constraints) {
        if (constraint.kind === "form" && product.form !== constraint.value) eligible = false;
        if (
          constraint.kind === "connectivity" &&
          !product.connectivity.includes(constraint.value)
        ) {
          eligible = false;
        }
        if (constraint.kind === "in-stock" && product.availability < 0.72) eligible = false;
      }

      expect(evaluation.invalid).toBe(!eligible);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(1_000);
  });

  it("never scores an invalid recommendation as a win", () => {
    const invalid = corpus.evaluations.filter((evaluation) => evaluation.invalid);
    expect(invalid.length).toBeGreaterThan(0);
    for (const evaluation of invalid) {
      expect(evaluation.outcome).toBe("decision");
      expect(isValidDecision(evaluation)).toBe(false);
      expect(evaluation.invalidReason).not.toBeNull();
      expect(["budget-exceeded", "form-unavailable", "connectivity-missing", "out-of-stock"]).toContain(
        evaluation.invalidReason,
      );
    }
  });

  it("abstains, fails and keeps the funnel nested, exactly as the pilot does", () => {
    expect(corpus.meta.noDecisionCount).toBeGreaterThan(0);
    expect(corpus.meta.providerFailureCount).toBeGreaterThan(0);

    for (const evaluation of corpus.evaluations) {
      if (evaluation.outcome === "no-decision") {
        expect(evaluation.chosenBrandId).toBeNull();
        expect(evaluation.reasons).toEqual([]);
      }
      if (evaluation.outcome === "provider-failure") {
        expect(evaluation.mentioned).toEqual([]);
        expect(evaluation.considered).toEqual([]);
      }
      const mentioned = new Set(evaluation.mentioned.map((item) => item.productId));
      for (const item of evaluation.considered) expect(mentioned.has(item.productId)).toBe(true);
    }
  });

  it("gives every brand a shelf, a prior on every platform, and at least one win", () => {
    expect(headphoneProducts).toHaveLength(25);
    for (const brandId of brandIds) {
      expect(headphoneProducts.some((product) => product.brandId === brandId)).toBe(true);
      for (const platform of headphonePlatforms) {
        expect(typeof platform.brandPrior[brandId as keyof typeof platform.brandPrior]).toBe(
          "number",
        );
      }
    }

    const shares = choiceShares(corpus.evaluations, brandIds, 1);
    const mention = stageShares(corpus.evaluations, brandIds, "mentioned");
    for (const brandId of brandIds) {
      expect(shares.get(brandId)!.count).toBeGreaterThan(0);
      // The funnel is nested per brand: you cannot be picked more often than you are named.
      expect(shares.get(brandId)!.share).toBeLessThanOrEqual(mention.get(brandId)!.share);
    }
    expect([...shares.values()].reduce((sum, row) => sum + row.share, 0)).toBeCloseTo(1, 10);
  });

  it("covers all four form factors and every platform", () => {
    expect(new Set(products.map((product) => product.form)).size).toBe(4);
    expect(new Set(corpus.evaluations.map((e) => e.platformId)).size).toBe(5);
  });

  it("reports the assistant, never the model version, for its commerce-joinable surface", () => {
    for (const platform of headphonePlatforms) {
      expect(platform.modelSnapshot).toMatch(/^observed-snapshot-/);
    }
  });
});
