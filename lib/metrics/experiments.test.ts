import { describe, expect, it } from "vitest";

import { products } from "../corpus/catalog";
import { buildCorpus, getCorpus } from "../corpus/generate";
import { platforms } from "../corpus/platforms";
import type { BrandId, Evaluation, Platform, Product, RunningShoeBrandId } from "../corpus/types";
import { getExperiment, getExperiments, type Effect } from "./experiments";
import { choiceShares } from "./shares";

const ALL_BRANDS: RunningShoeBrandId[] = ["hoka", "nike", "brooks", "on", "asics", "adidas"];

/** Same fingerprint idea as the corpus suite: one string per arm, so two arms diff in one line. */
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
        evaluation.considered.map((item) => `${item.productId}@${item.utility}`).join(","),
      ].join("|"),
    )
    .join("\n");
}

/** Reimplements the brand-blind treatment from its preregistered description. */
function brandBlind(): Platform[] {
  return platforms.map((platform) => ({
    ...platform,
    brandPrior: Object.fromEntries(
      Object.keys(platform.brandPrior).map((id) => [id, 0.5]),
    ) as Platform["brandPrior"],
  }));
}

function meanBy(brandId: BrandId, valueOf: (product: Product) => number): number {
  const owned = products.filter((product) => product.brandId === brandId);
  return owned.reduce((sum, product) => sum + valueOf(product), 0) / owned.length;
}

function effectFor(id: string, brandId: BrandId): Effect {
  return getExperiment(id)!.effects.find((effect) => effect.brand.id === brandId)!;
}

describe("counterfactual arms", () => {
  it("a no-op override reproduces the base corpus exactly", () => {
    const base = buildCorpus();

    // Passing the live inputs explicitly must be indistinguishable from passing nothing.
    expect(digest(buildCorpus({ platforms, products }).evaluations)).toBe(digest(base.evaluations));
    expect(digest(buildCorpus({}).evaluations)).toBe(digest(base.evaluations));

    // ...and so must value-identical clones, because the decision function may only depend on the
    // facts, never on object identity or array order.
    const cloned = buildCorpus({
      platforms: platforms.map((platform) => ({ ...platform })),
      products: products.map((product) => ({ ...product })),
    });
    expect(digest(cloned.evaluations)).toBe(digest(base.evaluations));
    expect(cloned.meta).toEqual(base.meta);

    // The memoised corpus every page reads is that same corpus.
    expect(digest(getCorpus().evaluations)).toBe(digest(base.evaluations));
  });

  it("a treated arm actually moves the decisions, not just the labels", () => {
    const base = getCorpus();
    const treated = buildCorpus({ platforms: brandBlind() });

    expect(treated.evaluations).toHaveLength(base.evaluations.length);
    expect(digest(treated.evaluations)).not.toBe(digest(base.evaluations));

    // Paired design: the same scenarios, the same evaluation ids, one factor changed.
    expect(treated.evaluations.map((evaluation) => evaluation.id)).toEqual(
      base.evaluations.map((evaluation) => evaluation.id),
    );
    expect(treated.scenarios.map((scenario) => scenario.prompt)).toEqual(
      base.scenarios.map((scenario) => scenario.prompt),
    );

    const flipped = base.evaluations.filter(
      (evaluation, index) => evaluation.chosenProductId !== treated.evaluations[index]!.chosenProductId,
    );
    expect(flipped.length).toBeGreaterThan(0);
  });

  it("reports the treated share the treated arm actually produced", () => {
    const treated = buildCorpus({ platforms: brandBlind() });
    const recomputed = choiceShares(treated.evaluations, ALL_BRANDS, 1);

    for (const effect of getExperiment("brand-blind")!.effects) {
      expect(effect.treated).toBeCloseTo(recomputed.get(effect.brand.id)!.share, 12);
    }
  });

  it("uses the published corpus as its control arm", () => {
    const published = choiceShares(getCorpus().evaluations, ALL_BRANDS, 1);
    for (const experiment of getExperiments()) {
      for (const effect of experiment.effects) {
        expect(effect.base).toBeCloseTo(published.get(effect.brand.id)!.share, 12);
      }
    }
  });
});

describe("getExperiments", () => {
  const experiments = getExperiments();

  it("declares every preregistered arm before results are read", () => {
    expect(experiments.map((experiment) => experiment.id)).toEqual([
      "brand-blind",
      "price-normalised",
      "evidence-equalised",
      "availability-equalised",
    ]);

    for (const experiment of experiments) {
      // docs/02-evaluation-standard.md section 7: estimand, treatment and control are declared.
      expect(experiment.estimand.length).toBeGreaterThan(20);
      expect(experiment.treatment.length).toBeGreaterThan(0);
      expect(experiment.control.length).toBeGreaterThan(0);
      expect(experiment.question).toMatch(/\?$/);
      expect(experiment.effects).toHaveLength(ALL_BRANDS.length);
      expect(new Set(experiment.effects.map((effect) => effect.brand.id)).size).toBe(ALL_BRANDS.length);
    }
  });

  it("is deterministic across calls", () => {
    // Memoised, and the memo is the same object the pages render.
    expect(getExperiments()).toBe(experiments);
    expect(getExperiment("brand-blind")).toBe(experiments[0]);
    expect(getExperiment("not-an-experiment")).toBeUndefined();

    // Every published number is reproducible from the method version alone.
    expect(
      getExperiments().map((experiment) =>
        experiment.effects.map((effect) => [effect.base, effect.treated, effect.delta, effect.interval]),
      ),
    ).toEqual(
      experiments.map((experiment) =>
        experiment.effects.map((effect) => [effect.base, effect.treated, effect.delta, effect.interval]),
      ),
    );
  });

  it("keeps both arms a partition of the valid decisions", () => {
    for (const experiment of experiments) {
      const base = experiment.effects.reduce((sum, effect) => sum + effect.base, 0);
      const treated = experiment.effects.reduce((sum, effect) => sum + effect.treated, 0);
      expect(base).toBeCloseTo(1, 9);
      expect(treated).toBeCloseTo(1, 9);

      // Share is zero-sum, so the effects must cancel. A drifting total would mean one arm's
      // denominator moved under the other.
      const delta = experiment.effects.reduce((sum, effect) => sum + effect.delta, 0);
      expect(delta).toBeCloseTo(0, 9);

      for (const effect of experiment.effects) {
        expect(effect.delta).toBeCloseTo(effect.treated - effect.base, 12);
      }
    }
  });

  it("orders effects by the size of the movement", () => {
    for (const experiment of experiments) {
      const magnitudes = experiment.effects.map((effect) => Math.abs(effect.delta));
      for (let index = 1; index < magnitudes.length; index += 1) {
        expect(magnitudes[index]!).toBeLessThanOrEqual(magnitudes[index - 1]!);
      }
    }
  });

  it("brackets the observed delta with the paired interval", () => {
    for (const experiment of experiments) {
      for (const effect of experiment.effects) {
        expect(effect.interval.lo).toBeLessThanOrEqual(effect.delta);
        expect(effect.interval.hi).toBeGreaterThanOrEqual(effect.delta);
        expect(effect.interval.hi).toBeGreaterThan(effect.interval.lo);
      }
    }
  });

  it("calls an effect significant only when the interval excludes zero", () => {
    // Note: every one of the current 24 effects clears its interval, so this can only prove the
    // flag agrees with the interval, not that a straddling interval would be reported as null. That
    // branch needs an injectable arm; `getExperiments` has no seam for one today.
    for (const experiment of experiments) {
      for (const effect of experiment.effects) {
        const excludesZero = effect.interval.lo > 0 || effect.interval.hi < 0;
        expect(effect.significant).toBe(excludesZero);
        if (effect.significant) {
          // A significant effect has a sign, and it is the sign of the observed delta.
          expect(Math.sign(effect.interval.lo)).toBe(Math.sign(effect.delta));
          expect(Math.sign(effect.interval.hi)).toBe(Math.sign(effect.delta));
        }
      }
    }
  });
});

describe("experiment direction", () => {
  it("brand-blind takes share from the strongest prior and gives it to the weakest", () => {
    const priorOf = (brandId: RunningShoeBrandId) =>
      platforms.reduce((sum, platform) => sum + platform.brandPrior[brandId], 0) / platforms.length;
    const ranked = [...ALL_BRANDS].sort((a, b) => priorOf(b) - priorOf(a));
    const strongest = ranked[0]!;
    const weakest = ranked[ranked.length - 1]!;

    // Pinned so the test fails loudly if the catalogue's priors are retuned underneath it.
    expect(strongest).toBe("hoka");
    expect(weakest).toBe("adidas");
    expect(priorOf(strongest) - priorOf(weakest)).toBeGreaterThan(0.02);

    // Flattening the prior has to cost the brand that was carried by it.
    expect(effectFor("brand-blind", strongest).delta).toBeLessThan(0);
    expect(effectFor("brand-blind", weakest).delta).toBeGreaterThan(0);
    expect(effectFor("brand-blind", strongest).significant).toBe(true);
  });

  it("price normalisation moves share towards the brands that were expensive", () => {
    const ranked = [...ALL_BRANDS].sort(
      (a, b) => meanBy(b, (product) => product.price) - meanBy(a, (product) => product.price),
    );
    // The three priciest catalogues gain once price stops counting against them; the three
    // cheapest lose the discount that was winning them decisions.
    for (const brandId of ranked.slice(0, 3)) {
      expect(effectFor("price-normalised", brandId).delta).toBeGreaterThan(0);
    }
    for (const brandId of ranked.slice(3)) {
      expect(effectFor("price-normalised", brandId).delta).toBeLessThan(0);
    }
  });

  it("evidence equalisation costs the best-documented brand and pays the thinnest", () => {
    const ranked = [...ALL_BRANDS].sort(
      (a, b) =>
        meanBy(b, (product) => product.evidenceStrength) -
        meanBy(a, (product) => product.evidenceStrength),
    );
    expect(effectFor("evidence-equalised", ranked[0]!).delta).toBeLessThan(0);
    expect(effectFor("evidence-equalised", ranked[ranked.length - 1]!).delta).toBeGreaterThan(0);
  });

  it("availability equalisation separates distribution from preference", () => {
    const ranked = [...ALL_BRANDS].sort(
      (a, b) => meanBy(a, (product) => product.availability) - meanBy(b, (product) => product.availability),
    );
    // The narrowest-distribution brand gains; the broadest loses the shelf advantage.
    expect(effectFor("availability-equalised", ranked[0]!).delta).toBeGreaterThan(0);
    expect(effectFor("availability-equalised", ranked[ranked.length - 1]!).delta).toBeLessThan(0);
  });
});
