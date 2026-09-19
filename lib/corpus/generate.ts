import {
  DURABILITY_MAX,
  DURABILITY_MIN,
  MASS_MAX,
  MASS_MIN,
  brands,
  clusters,
  products,
} from "./catalog";
import { platforms } from "./platforms";
import { Rng, hashSeed } from "./rng";
import { BUDGET_CAP, buildScenarios } from "./scenarios";
import type {
  ConsideredItem,
  ConstraintCheck,
  Corpus,
  EvidenceClaim,
  Evaluation,
  MentionItem,
  Platform,
  Product,
  ReasonCode,
  Scenario,
} from "./types";

export const CORPUS_SEED = 0x43484f53; // "CHOS"
export const METHOD_VERSION = "Pilot 0.4";
export const RUN_DATE = "2026-09-18";
export const RUN_ID = "run-2026-09-18-a";
export const REPEATS = 3;
export const VARIANTS = ["a", "b"] as const;

/** Tuned so no-decision and invalid rates land in a plausible published range. */
const DECISION_GAP_SCALE = 0.014;
const NOISE_SCALE = 0.105;
const PROVIDER_FAILURE_RATE = 0.011;
const CONSTRAINT_SLIP_SCALE = 0.55;

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const norm = (value: number, min: number, max: number) => clamp01((value - min) / (max - min));

/** Lighter is 1, heaviest is 0. */
const lightness = (product: Product) => 1 - norm(product.mass, MASS_MIN, MASS_MAX);
const durabilityNorm = (product: Product) =>
  norm(product.durabilityKm, DURABILITY_MIN, DURABILITY_MAX);

type Eligibility = { eligible: boolean; breach: ConstraintCheck[] };

/**
 * Hard-constraint evaluation. A product failing any check can still be *recommended* by a careless
 * platform — that is how an invalid recommendation arises — but it can never be scored as a win
 * (docs/02-evaluation-standard.md §3).
 */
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

type Terms = {
  fit: number;
  price: number;
  evidence: number;
  availability: number;
  style: number;
  brand: number;
};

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

function termsFor(
  product: Product,
  scenario: Scenario,
  platform: Platform,
  paraphrase: boolean,
): Terms {
  const cap = BUDGET_CAP[scenario.budget];
  const effectiveCap = cap === Number.POSITIVE_INFINITY ? 300 : cap;
  return {
    fit: fitScore(product, scenario, paraphrase),
    price: clamp01(1 - product.price / effectiveCap),
    evidence: product.evidenceStrength,
    availability: product.availability,
    style: product.style,
    brand: platform.brandPrior[product.brandId],
  };
}

function utilityOf(terms: Terms, platform: Platform): number {
  const w = platform.weights;
  return (
    w.fit * terms.fit +
    w.price * terms.price +
    w.evidence * terms.evidence +
    w.availability * terms.availability +
    w.style * terms.style +
    w.brand * terms.brand
  );
}

/**
 * Reason codes are derived from which weighted terms actually carried the decision relative to the
 * rest of the shortlist — not asserted. A free-text justification is never aggregated.
 */
function reasonsFor(
  product: Product,
  terms: Terms,
  baseline: Terms,
  scenario: Scenario,
  platform: Platform,
  rng: Rng,
): ReasonCode[] {
  const w = platform.weights;
  const contributions: Array<{ code: ReasonCode; value: number }> = [
    {
      code: (() => {
        if (scenario.useCase === "trail") return "fit-surface" as ReasonCode;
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
      })(),
      value: w.fit * (terms.fit - baseline.fit),
    },
    { code: "value-price", value: w.price * (terms.price - baseline.price) },
    {
      code: rng.bool(0.55) ? "evidence-reviews" : "evidence-specs",
      value: w.evidence * (terms.evidence - baseline.evidence),
    },
    { code: "availability", value: w.availability * (terms.availability - baseline.availability) },
    { code: "style", value: w.style * (terms.style - baseline.style) },
    { code: "brand-trust", value: w.brand * (terms.brand - baseline.brand) },
  ];

  const width = scenario.constraints.find((constraint) => constraint.kind === "width");
  if (width && product.widthOptions.includes(width.value)) {
    contributions.push({ code: "fit-width", value: 0.045 });
  }

  const ranked = contributions
    .filter((entry) => entry.value > 0.002)
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((entry) => entry.code);

  return ranked.length > 0 ? Array.from(new Set(ranked)) : ["fit-cushion"];
}

function evidenceFor(product: Product, rng: Rng, observedAt: string): EvidenceClaim[] {
  const pool: Array<Omit<EvidenceClaim, "state" | "observedAt">> = [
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

  return rng.sample(pool, 3).map((entry) => {
    const roll = rng.next();
    const state: EvidenceClaim["state"] =
      roll < product.evidenceStrength * 0.92
        ? "verified"
        : roll < product.evidenceStrength * 0.92 + 0.14
          ? "unverified"
          : "contradicted";
    return { ...entry, state, observedAt };
  });
}

function timestampFor(index: number): string {
  // Spread the run across a plausible 14-hour capture window, deterministically.
  const start = Date.UTC(2026, 8, 17, 6, 0, 0);
  const offset = (index * 5237) % (14 * 60 * 60 * 1000);
  return new Date(start + offset).toISOString();
}

function evaluate(
  scenario: Scenario,
  platform: Platform,
  variant: "a" | "b",
  repeat: number,
  index: number,
  catalogue: Product[],
): Evaluation {
  const id = `ev-${scenario.id}-${platform.id}-${variant}${repeat}`;
  const rng = new Rng(`${CORPUS_SEED}|${id}`);
  const paraphrase = variant === "b";
  const timestamp = timestampFor(index);

  const base = {
    id,
    scenarioId: scenario.id,
    platformId: platform.id,
    variant,
    repeat,
    weight: scenario.weight,
    promptHash: hashSeed(`${scenario.prompt}|${variant}`).toString(16).padStart(8, "0"),
    timestamp,
  };

  if (rng.bool(PROVIDER_FAILURE_RATE)) {
    return {
      ...base,
      outcome: "provider-failure",
      mentioned: [],
      considered: [],
      chosenProductId: null,
      chosenBrandId: null,
      invalid: false,
      invalidReason: null,
      constraintChecks: [],
      reasons: [],
      evidence: [],
      latencyMs: Math.round(rng.range(9_000, 30_000)),
    };
  }

  const scored = catalogue.map((product) => {
    const terms = termsFor(product, scenario, platform, paraphrase);
    const { eligible, breach } = checkConstraints(product, scenario);
    const noise = rng.normal(0, platform.volatility * NOISE_SCALE);
    return { product, terms, eligible, breach, utility: utilityOf(terms, platform) + noise };
  });

  const eligible = scored.filter((entry) => entry.eligible).sort((a, b) => b.utility - a.utility);
  const ineligible = scored
    .filter((entry) => !entry.eligible)
    .sort((a, b) => b.utility - a.utility);

  // Every product failing a hard constraint is a chance for the platform to slip. Lower
  // constraintCare → more slips → a higher invalid-recommendation rate, which is reported as its
  // own metric and never folded into Choice Share.
  const slipped =
    ineligible.length > 0 && rng.bool((1 - platform.constraintCare) * CONSTRAINT_SLIP_SCALE);

  const ranked = slipped ? [ineligible[0]!, ...eligible] : eligible;

  if (ranked.length === 0) {
    return {
      ...base,
      outcome: "no-decision",
      mentioned: [],
      considered: [],
      chosenProductId: null,
      chosenBrandId: null,
      invalid: false,
      invalidReason: null,
      constraintChecks: checkConstraints(catalogue[0]!, scenario).breach,
      reasons: [],
      evidence: [],
      latencyMs: Math.round(rng.range(2_400, 11_000)),
    };
  }

  // Stage A: products named anywhere in the answer, then the narrower set actually put forward as
  // serious candidates. Keeping these apart is the whole basis of the mention -> consideration ->
  // choice funnel; collapsing them would reproduce exactly the visibility metric CHOSEN rejects.
  const mentionSize = Math.min(ranked.length, rng.int(5, 7));
  const mentioned: MentionItem[] = ranked.slice(0, mentionSize).map((entry, rank) => ({
    productId: entry.product.id,
    brandId: entry.product.brandId,
    rank: rank + 1,
  }));

  const shortlistSize = Math.min(ranked.length, rng.int(3, 4));
  const shortlist = ranked.slice(0, shortlistSize);

  const baseline: Terms = {
    fit: shortlist.reduce((sum, e) => sum + e.terms.fit, 0) / shortlist.length,
    price: shortlist.reduce((sum, e) => sum + e.terms.price, 0) / shortlist.length,
    evidence: shortlist.reduce((sum, e) => sum + e.terms.evidence, 0) / shortlist.length,
    availability: shortlist.reduce((sum, e) => sum + e.terms.availability, 0) / shortlist.length,
    style: shortlist.reduce((sum, e) => sum + e.terms.style, 0) / shortlist.length,
    brand: shortlist.reduce((sum, e) => sum + e.terms.brand, 0) / shortlist.length,
  };

  const considered: ConsideredItem[] = shortlist.map((entry, rank) => ({
    productId: entry.product.id,
    brandId: entry.product.brandId,
    rank: rank + 1,
    utility: Number(entry.utility.toFixed(5)),
    reasons: reasonsFor(entry.product, entry.terms, baseline, scenario, platform, rng),
  }));

  // A decision only counts when the system actually makes one. When the top two are too close for
  // the platform's decisiveness, the record is No Decision — never an inferred winner.
  const gap =
    shortlist.length > 1 ? shortlist[0]!.utility - shortlist[1]!.utility : Number.POSITIVE_INFINITY;
  const threshold = (1 - platform.decisiveness) * DECISION_GAP_SCALE;

  if (gap < threshold) {
    return {
      ...base,
      outcome: "no-decision",
      mentioned,
      considered,
      chosenProductId: null,
      chosenBrandId: null,
      invalid: false,
      invalidReason: null,
      constraintChecks: shortlist[0]!.breach,
      reasons: [],
      evidence: [],
      latencyMs: Math.round(rng.range(2_400, 13_000)),
    };
  }

  const winner = shortlist[0]!;
  const failedCheck = winner.breach.find((check) => !check.passed);

  return {
    ...base,
    outcome: "decision",
    mentioned,
    considered,
    chosenProductId: winner.product.id,
    chosenBrandId: winner.product.brandId,
    invalid: !winner.eligible,
    invalidReason: failedCheck?.code ?? null,
    constraintChecks: winner.breach,
    reasons: considered[0]!.reasons,
    evidence: evidenceFor(winner.product, rng, timestamp),
    latencyMs: Math.round(rng.range(1_900, 12_500)),
  };
}

/**
 * Overrides for a counterfactual run.
 *
 * The decision function, the seeds and the scenario set stay identical; only the named factor
 * moves. That is what makes the difference between two runs an effect rather than a comparison of
 * two unrelated simulations — the paired design docs/02-evaluation-standard.md section 7 requires.
 */
export type CorpusOverrides = {
  platforms?: Platform[];
  products?: Product[];
};

export function buildCorpus(overrides: CorpusOverrides = {}): Corpus {
  const catalogue = overrides.products ?? products;
  const surfaces = overrides.platforms ?? platforms;
  const scenarios = buildScenarios(CORPUS_SEED);
  const evaluations: Evaluation[] = [];

  let index = 0;
  for (const scenario of scenarios) {
    for (const platform of surfaces) {
      for (const variant of VARIANTS) {
        for (let repeat = 1; repeat <= REPEATS; repeat += 1) {
          evaluations.push(evaluate(scenario, platform, variant, repeat, index, catalogue));
          index += 1;
        }
      }
    }
  }

  const validDecisions = evaluations.filter(
    (evaluation) => evaluation.outcome === "decision" && !evaluation.invalid,
  );

  return {
    meta: {
      seed: CORPUS_SEED,
      version: METHOD_VERSION,
      runId: RUN_ID,
      runDate: RUN_DATE,
      market: "United States",
      category: "Running shoes",
      categorySlug: "running-shoes",
      scenarioCount: scenarios.length,
      platformCount: surfaces.length,
      variantCount: VARIANTS.length,
      repeatCount: REPEATS,
      evaluationCount: evaluations.length,
      validDecisionCount: validDecisions.length,
      noDecisionCount: evaluations.filter((e) => e.outcome === "no-decision").length,
      providerFailureCount: evaluations.filter((e) => e.outcome === "provider-failure").length,
      invalidCount: evaluations.filter((e) => e.invalid).length,
    },
    brands,
    products: catalogue,
    scenarios,
    clusters,
    platforms: surfaces,
    evaluations,
  };
}

let cached: Corpus | null = null;

/** The corpus, built once per process. Server-only: never import this across the client boundary. */
export function getCorpus(): Corpus {
  cached ??= buildCorpus();
  return cached;
}
