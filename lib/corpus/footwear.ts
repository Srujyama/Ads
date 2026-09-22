/**
 * The pilot category: running shoes, United States.
 *
 * Everything shoe-shaped about the decision function lives here — what "fit" means when the thing
 * is worn on a foot, which hard constraints a shoe can breach, what a verifiable claim about a shoe
 * looks like. `lib/corpus/model.ts` owns the instrument; this file owns the shelf.
 *
 * NOTHING IN THIS FILE MAY CHANGE BEHAVIOUR. It is the published record: `CORPUS_SEED`, the budget
 * ceilings, the utility weights, the evidence-claim wording and the order of the reason
 * contributions all reproduce the corpus that `npm run verify:corpus` (13 invariants over 9,630
 * evaluations) and `npm run test:engine` (the Rust engine re-scoring the export) pin. The functions
 * below were moved out of `generate.ts` verbatim.
 */

import {
  DURABILITY_MAX,
  DURABILITY_MIN,
  MASS_MAX,
  MASS_MIN,
  PRODUCT_NAMING_NOTE,
  brands,
  clusters,
  products,
} from "./catalog";
import { CORPUS_SEED, DEFAULT_TUNING, METHOD_VERSION, RUN_DATE, RUN_ID } from "./constants";
import { clamp01, norm, type CategoryDefinition, type CategoryModel, type Eligibility } from "./model";
import { platforms } from "./platforms";
import { BUDGET_CAP, buildScenarios } from "./scenarios";
import type { ConstraintCheck, EvidenceClaim, Product, ReasonCode, Scenario } from "./types";

/** Lighter is 1, heaviest is 0. */
const lightness = (product: Product) => 1 - norm(product.mass, MASS_MIN, MASS_MAX);
const durabilityNorm = (product: Product) =>
  norm(product.durabilityKm, DURABILITY_MIN, DURABILITY_MAX);

function checkConstraints(product: Product, scenario: Scenario): Eligibility {
  const checks: ConstraintCheck[] = [];
  const cap = BUDGET_CAP[scenario.budget];

  checks.push({
    code: "budget-exceeded",
    label:
      cap === Number.POSITIVE_INFINITY
        ? "No hard price ceiling stated"
        : `Price at or below $${cap}`,
    passed: product.price <= cap,
  });

  for (const constraint of scenario.constraints) {
    if (constraint.kind === "width") {
      checks.push({
        code: "width-unavailable",
        label: `Offered in ${constraint.value} width`,
        passed: product.widthOptions.includes(constraint.value),
      });
    }
    if (constraint.kind === "surface") {
      checks.push({
        code: "surface-mismatch",
        label: `Built for ${constraint.value}`,
        passed: product.surfaces.includes(constraint.value),
      });
    }
    if (constraint.kind === "in-stock") {
      checks.push({
        code: "out-of-stock",
        label: "Broadly available for immediate purchase",
        passed: product.availability >= 0.72,
      });
    }
  }

  return { eligible: checks.every((check) => check.passed), breach: checks };
}

function fitScore(product: Product, scenario: Scenario, paraphrase: boolean): number {
  const light = lightness(product);
  const durable = durabilityNorm(product);

  const priorityFit = (() => {
    switch (scenario.priority) {
      case "comfort":
        return product.cushion;
      case "speed":
        return 0.65 * light + 0.35 * (1 - product.stability);
      case "durability":
        return durable;
      case "style":
        return product.style;
      case "weight":
        return light;
      case "stability":
        return product.stability;
    }
  })();

  const useCaseFit = (() => {
    switch (scenario.useCase) {
      case "everyday":
        return 0.5 * product.cushion + 0.3 * durable + 0.2 * (1 - Math.abs(product.cushion - 0.72));
      case "race":
        return 0.7 * light + 0.3 * (1 - product.cushion * 0.4);
      case "trail":
        return product.surfaces.includes("trail") ? 0.95 : 0.12;
      case "walking":
        return 0.55 * product.cushion + 0.45 * product.stability;
      case "stability":
        return product.stability;
      case "travel":
        return 0.45 * product.style + 0.3 * light + 0.25 * product.cushion;
    }
  })();

  const experienceFit = (() => {
    switch (scenario.experience) {
      case "beginner":
        return 0.5 * product.cushion + 0.5 * product.stability;
      case "intermediate":
        return 1 - Math.abs(product.cushion - 0.7);
      case "serious":
        return 0.6 * light + 0.4 * durable;
    }
  })();

  // Variant B is a semantic paraphrase of the same situation. It shifts emphasis slightly between
  // the stated priority and the stated use case, which is exactly the sensitivity the paraphrase
  // robustness check is meant to detect.
  const priorityWeight = paraphrase ? 0.41 : 0.45;
  const useCaseWeight = paraphrase ? 0.39 : 0.35;

  return clamp01(priorityWeight * priorityFit + useCaseWeight * useCaseFit + 0.2 * experienceFit);
}

function priceTerm(product: Product, scenario: Scenario): number {
  const cap = BUDGET_CAP[scenario.budget];
  const effectiveCap = cap === Number.POSITIVE_INFINITY ? 300 : cap;
  return clamp01(1 - product.price / effectiveCap);
}

function fitReason(_product: Product, scenario: Scenario): ReasonCode {
  if (scenario.useCase === "trail") return "fit-surface";
  switch (scenario.priority) {
    case "comfort":
      return "fit-cushion";
    case "stability":
      return "fit-stability";
    case "speed":
    case "weight":
      return "fit-weight";
    case "durability":
      return "durability";
    case "style":
      return "style";
  }
}

function bonusReasons(
  product: Product,
  scenario: Scenario,
): Array<{ code: ReasonCode; value: number }> {
  const width = scenario.constraints.find((constraint) => constraint.kind === "width");
  if (width && product.widthOptions.includes(width.value)) {
    return [{ code: "fit-width", value: 0.045 }];
  }
  return [];
}

function evidencePool(product: Product): Array<Omit<EvidenceClaim, "state" | "observedAt">> {
  return [
    {
      claim: `Listed at $${product.price} at time of evaluation`,
      source: "brand direct-to-consumer storefront",
    },
    {
      claim: `Stated mass ${product.mass} g (US M9)`,
      source: "manufacturer specification sheet",
    },
    {
      claim: `Offered in ${product.widthOptions.join(", ")} widths`,
      source: "retailer size matrix",
    },
    {
      claim: `Described as suitable for ${product.surfaces.join(" and ")}`,
      source: "manufacturer product page",
    },
    {
      claim: `Outsole rated to roughly ${product.durabilityKm} km`,
      source: "independent wear testing",
    },
  ];
}

export const footwearModel: CategoryModel<Product, Scenario> = {
  checkConstraints,
  fit: fitScore,
  priceTerm,
  fitReason,
  bonusReasons,
  evidencePool,
  defaultReason: "fit-cushion",
};

/** Built once. Deterministic in `CORPUS_SEED`, so a rebuild is the same 321 scenarios. */
const footwearScenarios = buildScenarios(CORPUS_SEED);

export const runningShoes: CategoryDefinition<Product, Scenario> = {
  id: "running-shoes",
  name: "Running shoes",
  slug: "running-shoes",
  market: "United States",
  // The pilot is pinned to the published root seed rather than a derived one: its records are
  // already published, and deriving would rewrite all 9,630 of them.
  seed: CORPUS_SEED,
  methodVersion: METHOD_VERSION,
  runId: RUN_ID,
  runDate: RUN_DATE,
  captureStart: Date.UTC(2026, 8, 17, 6, 0, 0),
  tuning: DEFAULT_TUNING,
  status: "live",
  rationale:
    "High consideration, genuine substitution between six comparable brands, and a purchase people " +
    "routinely ask an assistant to decide for them. The pilot, and the proof — not the product.",
  productNamingNote: PRODUCT_NAMING_NOTE,
  brands,
  clusters,
  platforms,
  products,
  scenarios: footwearScenarios,
  model: footwearModel,
};
