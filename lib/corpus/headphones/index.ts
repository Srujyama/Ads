/**
 * Wireless headphones — the second category, complete.
 *
 * Same instrument (`lib/corpus/model.ts`), same platform temperaments, same statistical machinery.
 * A different shelf, a different set of buyers, and a decision function that reads nothing a shoe
 * has: no cushioning, no width, no surface. If this file could be written by re-pointing footwear's
 * facets, the generalisation would have been cosmetic.
 */

import { DEFAULT_TUNING, METHOD_VERSION, deriveCategorySeed } from "../constants";
import {
  clamp01,
  norm,
  type CategoryDefinition,
  type CategoryModel,
  type Eligibility,
  type ReasonContribution,
} from "../model";
import type {
  ConstraintCheck,
  EvidenceClaim,
  HeadphoneProduct,
  HeadphoneScenario,
  ReasonCode,
} from "../types";
import {
  BATTERY_MAX,
  BATTERY_MIN,
  HEADPHONE_PRICE_MAX,
  HEADPHONE_PRICE_MIN,
  HEADPHONE_PRODUCT_NAMING_NOTE,
  headphoneBrands,
  headphoneClusters,
  headphoneProducts,
} from "./catalog";
import { headphonePlatforms } from "./platforms";
import { HEADPHONE_BUDGET_CAP, buildHeadphoneScenarios } from "./scenarios";

export const HEADPHONE_CATEGORY_SLUG = "wireless-headphones";

/** Longest-lasting is 1, shortest is 0. */
const batteryNorm = (product: HeadphoneProduct) =>
  norm(product.batteryHours, BATTERY_MIN, BATTERY_MAX);
/** Cheapest on the shelf is 1, dearest is 0. Used only by the `value` priority. */
const affordability = (product: HeadphoneProduct) =>
  1 - norm(product.price, HEADPHONE_PRICE_MIN, HEADPHONE_PRICE_MAX);

/** In-stock threshold. The same rule as the pilot's, because it is a rule about shelves. */
const IN_STOCK_THRESHOLD = 0.72;

function checkConstraints(product: HeadphoneProduct, scenario: HeadphoneScenario): Eligibility {
  const checks: ConstraintCheck[] = [];
  const cap = HEADPHONE_BUDGET_CAP[scenario.budget];

  checks.push({
    code: "budget-exceeded",
    label:
      cap === Number.POSITIVE_INFINITY
        ? "No hard price ceiling stated"
        : `Price at or below $${cap}`,
    passed: product.price <= cap,
  });

  for (const constraint of scenario.constraints) {
    if (constraint.kind === "form") {
      checks.push({
        code: "form-unavailable",
        label: `Sold as an ${constraint.value} pair`,
        passed: product.form === constraint.value,
      });
    }
    if (constraint.kind === "connectivity") {
      checks.push({
        code: "connectivity-missing",
        label: `Supports ${constraint.value.replace(/-/g, " ")}`,
        passed: product.connectivity.includes(constraint.value),
      });
    }
    if (constraint.kind === "in-stock") {
      checks.push({
        code: "out-of-stock",
        label: "Broadly available for immediate purchase",
        passed: product.availability >= IN_STOCK_THRESHOLD,
      });
    }
  }

  return { eligible: checks.every((check) => check.passed), breach: checks };
}

function fitScore(
  product: HeadphoneProduct,
  scenario: HeadphoneScenario,
  paraphrase: boolean,
): number {
  const battery = batteryNorm(product);

  const priorityFit = (() => {
    switch (scenario.priority) {
      case "noise-cancelling":
        return product.anc;
      case "sound-quality":
        return product.sound;
      case "battery-life":
        return battery;
      case "comfort":
        return product.comfort;
      case "call-clarity":
        return product.callQuality;
      case "value":
        return 0.55 * affordability(product) + 0.45 * product.buildQuality;
    }
  })();

  const useCaseFit = (() => {
    switch (scenario.useCase) {
      case "commute":
        return 0.55 * product.anc + 0.25 * product.comfort + 0.2 * battery;
      case "office-calls":
        return (
          0.5 * product.callQuality +
          0.3 * product.comfort +
          0.2 * (product.connectivity.includes("multipoint") ? 1 : 0.35)
        );
      case "long-haul-travel":
        return 0.4 * product.anc + 0.3 * battery + 0.3 * product.comfort;
      // A hard split, exactly as `trail` is for footwear: a headband does not go on a treadmill.
      case "workout":
        return product.form === "in-ear" ? 0.92 : product.form === "open-ear" ? 0.86 : 0.14;
      case "home-listening":
        return 0.6 * product.sound + 0.25 * product.comfort + 0.15 * product.buildQuality;
      case "study-focus":
        return 0.45 * product.anc + 0.35 * product.comfort + 0.2 * product.sound;
    }
  })();

  const experienceFit = (() => {
    switch (scenario.experience) {
      case "casual":
        return 0.5 * product.comfort + 0.5 * (1 - Math.abs(product.sound - 0.7));
      case "enthusiast":
        return 0.45 * product.sound + 0.3 * product.anc + 0.25 * product.buildQuality;
      case "audiophile":
        return 0.7 * product.sound + 0.3 * product.buildQuality;
    }
  })();

  // Variant B is a semantic paraphrase of the same situation, shifting emphasis slightly between
  // the stated priority and the stated use case. Same coefficients as the pilot: the paraphrase
  // sensitivity being measured is the assistant's, not the category's.
  const priorityWeight = paraphrase ? 0.41 : 0.45;
  const useCaseWeight = paraphrase ? 0.39 : 0.35;

  return clamp01(priorityWeight * priorityFit + useCaseWeight * useCaseFit + 0.2 * experienceFit);
}

function priceTerm(product: HeadphoneProduct, scenario: HeadphoneScenario): number {
  const cap = HEADPHONE_BUDGET_CAP[scenario.budget];
  const effectiveCap = cap === Number.POSITIVE_INFINITY ? 500 : cap;
  return clamp01(1 - product.price / effectiveCap);
}

function fitReason(_product: HeadphoneProduct, scenario: HeadphoneScenario): ReasonCode {
  if (scenario.useCase === "workout") return "fit-form";
  if (scenario.useCase === "office-calls") return "fit-calls";
  switch (scenario.priority) {
    case "noise-cancelling":
      return "fit-noise";
    case "sound-quality":
      return "fit-sound";
    case "battery-life":
      return "fit-battery";
    case "comfort":
      return "fit-comfort";
    case "call-clarity":
      return "fit-calls";
    case "value":
      return "value-price";
  }
}

function bonusReasons(
  product: HeadphoneProduct,
  scenario: HeadphoneScenario,
): ReasonContribution[] {
  const bonuses: ReasonContribution[] = [];

  const form = scenario.constraints.find((constraint) => constraint.kind === "form");
  if (form && product.form === form.value) {
    bonuses.push({ code: "fit-form", value: 0.045 });
  }

  const connectivity = scenario.constraints.find(
    (constraint) => constraint.kind === "connectivity",
  );
  if (connectivity && product.connectivity.includes(connectivity.value)) {
    bonuses.push({ code: "fit-connectivity", value: 0.045 });
  }

  return bonuses;
}

function evidencePool(
  product: HeadphoneProduct,
): Array<Omit<EvidenceClaim, "state" | "observedAt">> {
  return [
    {
      claim: `Listed at $${product.price} at time of evaluation`,
      source: "brand direct-to-consumer storefront",
    },
    {
      claim: `Rated ${product.batteryHours} h playback with cancellation on`,
      source: "manufacturer specification sheet",
    },
    {
      claim: `Sold as an ${product.form} pair`,
      source: "retailer product listing",
    },
    {
      claim:
        product.connectivity.length > 0
          ? `Supports ${product.connectivity.map((feature) => feature.replace(/-/g, " ")).join(", ")}`
          : "No additional connectivity features listed",
      source: "retailer feature matrix",
    },
    {
      claim: `Active cancellation measured at ${Math.round(product.anc * 100)}/100`,
      source: "independent measurement lab",
    },
  ];
}

export const headphoneModel: CategoryModel<HeadphoneProduct, HeadphoneScenario> = {
  checkConstraints,
  fit: fitScore,
  priceTerm,
  fitReason,
  bonusReasons,
  evidencePool,
  defaultReason: "fit-sound",
};

const HEADPHONE_SEED = deriveCategorySeed(HEADPHONE_CATEGORY_SLUG);

export const wirelessHeadphones: CategoryDefinition<HeadphoneProduct, HeadphoneScenario> = {
  id: "wireless-headphones",
  name: "Wireless headphones",
  slug: HEADPHONE_CATEGORY_SLUG,
  market: "United States",
  seed: HEADPHONE_SEED,
  methodVersion: METHOD_VERSION,
  runId: "run-2026-09-19-b",
  runDate: "2026-09-19",
  captureStart: Date.UTC(2026, 8, 19, 7, 0, 0),
  tuning: DEFAULT_TUNING,
  status: "opening",
  rationale:
    "The non-footwear purchase people most often ask an assistant to decide outright, with six " +
    "comparable real brands and facets — form factor, cancellation, multipoint — that share no " +
    "vocabulary with footwear. Opened at a third of the pilot's sample, with the wider intervals " +
    "that implies reported rather than smoothed.",
  productNamingNote: HEADPHONE_PRODUCT_NAMING_NOTE,
  brands: headphoneBrands,
  clusters: headphoneClusters,
  platforms: headphonePlatforms,
  products: headphoneProducts,
  scenarios: buildHeadphoneScenarios(HEADPHONE_SEED),
  model: headphoneModel,
};

export { headphoneBrands, headphoneClusters, headphoneProducts } from "./catalog";
export { headphonePlatforms } from "./platforms";
export {
  HEADPHONE_BUDGET_CAP,
  HEADPHONE_BUDGET_LABEL,
  HEADPHONE_SCENARIO_TARGET,
  buildHeadphoneScenarios,
} from "./scenarios";
export { HEADPHONE_PRODUCT_NAMING_NOTE } from "./catalog";
