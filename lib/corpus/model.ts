/**
 * The evaluation kernel — one decision function, every category.
 *
 * This is the instrument. It knows about mention → consideration → choice, about abstention, about
 * hard-constraint breaches that are recommended but never scored as wins, and about provider
 * failures. It knows nothing about shoes, and nothing about headphones.
 *
 * Everything category-specific arrives through `CategoryModel`: what "fit" means, what the hard
 * constraints are, what the price ceiling is, which reason code the fit term earns, and what a
 * verifiable claim about this kind of product looks like. That is the seam the second category
 * proved was in the right place.
 *
 * BYTE-IDENTITY. The running-shoes corpus is published. Every draw below is taken in the same
 * order, and in the same count, as the single-category generator that produced it — the hook
 * boundaries were chosen so that none of them consumes randomness except where the original did.
 * `npm run verify:corpus`, `npm run test` and `npm run test:engine` are the gates on that, and the
 * exported JSONL hashes identically before and after this refactor.
 */

import { REPEATS, VARIANTS, type Tuning } from "./constants";
import { Rng, hashSeed } from "./rng";
import type {
  Brand,
  CategoryId,
  ConsideredItem,
  ConstraintCheck,
  Corpus,
  EvidenceClaim,
  Evaluation,
  IntentCluster,
  MentionItem,
  Platform,
  ProductCore,
  ReasonCode,
  ScenarioCore,
} from "./types";

export const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
export const norm = (value: number, min: number, max: number) =>
  clamp01((value - min) / (max - min));

export type Eligibility = { eligible: boolean; breach: ConstraintCheck[] };

/** The six weighted terms every platform trades off. Universal; only `fit` is category-defined. */
export type Terms = {
  fit: number;
  price: number;
  evidence: number;
  availability: number;
  style: number;
  brand: number;
};

export type ReasonContribution = { code: ReasonCode; value: number };

/**
 * What a category must supply to be measurable.
 *
 * Six functions, none of which may draw from the RNG — the kernel owns every draw, which is what
 * keeps two categories' streams structurally comparable and the pilot's stream unchanged.
 */
export type CategoryModel<P extends ProductCore, S extends ScenarioCore> = {
  /**
   * Preregistered hard constraints. A product failing any check can still be *recommended* by a
   * careless platform — that is how an invalid recommendation arises — but it can never be scored
   * as a win (docs/02-evaluation-standard.md §3).
   */
  checkConstraints(product: P, scenario: S): Eligibility;
  /** Requirement match in [0, 1]. `paraphrase` is variant B: the same situation, reworded. */
  fit(product: P, scenario: S, paraphrase: boolean): number;
  /** Budget-relative price term in [0, 1]. The category owns its own ceilings. */
  priceTerm(product: P, scenario: S): number;
  /** Which reason code the fit term earns, given what the shopper asked for. */
  fitReason(product: P, scenario: S): ReasonCode;
  /** Category-specific credit for satisfying a stated hard requirement. May be empty. */
  bonusReasons(product: P, scenario: S): ReasonContribution[];
  /** Five candidate claims about this product; three are sampled and checked. */
  evidencePool(product: P): Array<Omit<EvidenceClaim, "state" | "observedAt">>;
  /**
   * The code recorded when no weighted term cleared the 0.002 floor — a shortlist so evenly
   * matched that nothing carried the pick. Pinned per category rather than inferred, because the
   * pilot's published records spell it `fit-cushion` and that cannot be re-derived.
   */
  defaultReason: ReasonCode;
};

/**
 * A category, complete: its shelf, its buyers, its assistants, and the model that scores them.
 *
 * `seed` is the category's own derived stream (`deriveCategorySeed`), except for the pilot, which
 * is pinned to the published `CORPUS_SEED`.
 */
export type CategoryDefinition<P extends ProductCore, S extends ScenarioCore> = {
  id: CategoryId;
  /** Display name, e.g. "Running shoes". Read from `meta.category`, never hardcoded on a page. */
  name: string;
  slug: string;
  market: string;
  seed: number;
  methodVersion: string;
  runId: string;
  runDate: string;
  /** Epoch ms at which this run's capture window opens. */
  captureStart: number;
  tuning: Tuning;
  /**
   * `live` — the category running now, with published standings.
   * `opening` — running, smaller n, intervals honestly wider. Never a claim of maturity.
   */
  status: "live" | "opening";
  /** One line on why this category is on the instrument at all. */
  rationale: string;
  productNamingNote: string;
  brands: Brand[];
  clusters: IntentCluster[];
  platforms: Platform[];
  products: P[];
  scenarios: S[];
  model: CategoryModel<P, S>;
};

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

function termsFor<P extends ProductCore, S extends ScenarioCore>(
  product: P,
  scenario: S,
  platform: Platform,
  paraphrase: boolean,
  model: CategoryModel<P, S>,
): Terms {
  return {
    fit: model.fit(product, scenario, paraphrase),
    price: model.priceTerm(product, scenario),
    evidence: product.evidenceStrength,
    availability: product.availability,
    style: product.style,
    // `?? 0.5` is unreachable for a well-formed category: `PlatformProfile<B>` requires a prior for
    // every brand on the shelf. It exists so a hand-built probe platform cannot produce NaN.
    brand: platform.brandPrior[product.brandId] ?? 0.5,
  };
}

/**
 * Reason codes are derived from which weighted terms actually carried the decision relative to the
 * rest of the shortlist — not asserted. A free-text justification is never aggregated.
 */
function reasonsFor<P extends ProductCore, S extends ScenarioCore>(
  product: P,
  terms: Terms,
  baseline: Terms,
  scenario: S,
  platform: Platform,
  rng: Rng,
  model: CategoryModel<P, S>,
): ReasonCode[] {
  const w = platform.weights;
  const contributions: ReasonContribution[] = [
    { code: model.fitReason(product, scenario), value: w.fit * (terms.fit - baseline.fit) },
    { code: "value-price", value: w.price * (terms.price - baseline.price) },
    {
      code: rng.bool(0.55) ? "evidence-reviews" : "evidence-specs",
      value: w.evidence * (terms.evidence - baseline.evidence),
    },
    { code: "availability", value: w.availability * (terms.availability - baseline.availability) },
    { code: "style", value: w.style * (terms.style - baseline.style) },
    { code: "brand-trust", value: w.brand * (terms.brand - baseline.brand) },
  ];

  contributions.push(...model.bonusReasons(product, scenario));

  const ranked = contributions
    .filter((entry) => entry.value > 0.002)
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((entry) => entry.code);

  return ranked.length > 0 ? Array.from(new Set(ranked)) : [model.defaultReason];
}

function evidenceFor<P extends ProductCore, S extends ScenarioCore>(
  product: P,
  rng: Rng,
  observedAt: string,
  model: CategoryModel<P, S>,
): EvidenceClaim[] {
  const pool = model.evidencePool(product);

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

function timestampFor(index: number, captureStart: number): string {
  // Spread the run across a plausible 14-hour capture window, deterministically.
  const offset = (index * 5237) % (14 * 60 * 60 * 1000);
  return new Date(captureStart + offset).toISOString();
}

function evaluate<P extends ProductCore, S extends ScenarioCore>(
  scenario: S,
  platform: Platform,
  variant: "a" | "b",
  repeat: number,
  index: number,
  catalogue: P[],
  category: CategoryDefinition<P, S>,
): Evaluation {
  const { model, tuning } = category;
  const id = `ev-${scenario.id}-${platform.id}-${variant}${repeat}`;
  const rng = new Rng(`${category.seed}|${id}`);
  const paraphrase = variant === "b";
  const timestamp = timestampFor(index, category.captureStart);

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

  if (rng.bool(tuning.providerFailureRate)) {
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
    const terms = termsFor(product, scenario, platform, paraphrase, model);
    const { eligible, breach } = model.checkConstraints(product, scenario);
    const noise = rng.normal(0, platform.volatility * tuning.noiseScale);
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
    ineligible.length > 0 &&
    rng.bool((1 - platform.constraintCare) * tuning.constraintSlipScale);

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
      constraintChecks: model.checkConstraints(catalogue[0]!, scenario).breach,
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
    reasons: reasonsFor(entry.product, entry.terms, baseline, scenario, platform, rng, model),
  }));

  // A decision only counts when the system actually makes one. When the top two are too close for
  // the platform's decisiveness, the record is No Decision — never an inferred winner.
  const gap =
    shortlist.length > 1 ? shortlist[0]!.utility - shortlist[1]!.utility : Number.POSITIVE_INFINITY;
  const threshold = (1 - platform.decisiveness) * tuning.decisionGapScale;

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
    evidence: evidenceFor(winner.product, rng, timestamp, model),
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
export type CategoryOverrides<P extends ProductCore> = {
  platforms?: Platform[];
  products?: P[];
};

/** Scores one category end to end. */
export function runCategory<P extends ProductCore, S extends ScenarioCore>(
  category: CategoryDefinition<P, S>,
  overrides: CategoryOverrides<P> = {},
): Corpus<P, S> {
  const catalogue = overrides.products ?? category.products;
  const surfaces = overrides.platforms ?? category.platforms;
  const scenarios = category.scenarios;
  const evaluations: Evaluation[] = [];

  let index = 0;
  for (const scenario of scenarios) {
    for (const platform of surfaces) {
      for (const variant of VARIANTS) {
        for (let repeat = 1; repeat <= REPEATS; repeat += 1) {
          evaluations.push(
            evaluate(scenario, platform, variant, repeat, index, catalogue, category),
          );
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
      seed: category.seed,
      version: category.methodVersion,
      runId: category.runId,
      runDate: category.runDate,
      market: category.market,
      // The live category is declared once, on its definition. Every surface that names a category
      // reads `meta.category` / `meta.categorySlug` rather than spelling one out.
      categoryId: category.id,
      category: category.name,
      categorySlug: category.slug,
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
    brands: category.brands,
    products: catalogue,
    scenarios,
    clusters: category.clusters,
    platforms: surfaces,
    evaluations,
  };
}
