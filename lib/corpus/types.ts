/**
 * Canonical corpus types.
 *
 * These mirror the record contract in docs/02-evaluation-standard.md §4 and the Rust scoring
 * primitives in engine/src/lib.rs. When live provider adapters replace the generator, these types
 * survive unchanged — only the producer is swapped.
 */

export type BrandId = "hoka" | "nike" | "brooks" | "on" | "asics" | "adidas";

export type PlatformId = "chatgpt" | "gemini" | "claude" | "perplexity" | "copilot";

export type Width = "narrow" | "standard" | "wide" | "extra-wide";
export type Surface = "road" | "trail" | "track" | "treadmill";

export type UseCase = "everyday" | "race" | "trail" | "walking" | "stability" | "travel";
export type Budget = "u100" | "u150" | "u200" | "o200";
export type Priority = "comfort" | "speed" | "durability" | "style" | "weight" | "stability";
export type Experience = "beginner" | "intermediate" | "serious";
export type Urgency = "researching" | "buying-this-week" | "available-today";

/** Controlled reason taxonomy. Free-text justifications are never aggregated. */
export type ReasonCode =
  | "fit-cushion"
  | "fit-stability"
  | "fit-weight"
  | "fit-surface"
  | "fit-width"
  | "value-price"
  | "evidence-reviews"
  | "evidence-specs"
  | "availability"
  | "style"
  | "brand-trust"
  | "durability";

/** Hard-constraint breach codes. A breach makes a recommendation invalid, never a win. */
export type ConstraintCode =
  | "budget-exceeded"
  | "width-unavailable"
  | "surface-mismatch"
  | "out-of-stock";

export type IntentClusterId =
  | "beginner-first-shoe"
  | "marathon-training"
  | "daily-trainer"
  | "race-day"
  | "max-cushion"
  | "wide-foot"
  | "overpronation"
  | "trail-transition"
  | "budget-conscious"
  | "premium-lifestyle"
  | "walking-standing"
  | "travel-one-pair";

export type Brand = {
  id: BrandId;
  name: string;
  slug: string;
  /** Narrative position, shown on brand records. */
  position: string;
};

/**
 * Product attributes are the causal substrate of the whole instrument: a model "chooses" a product
 * because its attributes fit the scenario. Without them, counterfactual experiments would be
 * decoration rather than measurement.
 *
 * Model names are synthetic specimens. They deliberately do not correspond to real commercial
 * products, so no real product is ever attributed a fabricated specification.
 */
export type Product = {
  id: string;
  brandId: BrandId;
  name: string;
  /** Offer fact, not a permanent SKU attribute (docs/04-architecture.md, Identity and facts). */
  price: number;
  cushion: number;
  /** Grams. */
  mass: number;
  stability: number;
  widthOptions: Width[];
  surfaces: Surface[];
  style: number;
  durabilityKm: number;
  evidenceStrength: number;
  availability: number;
};

export type Constraint =
  | { kind: "width"; value: Width }
  | { kind: "surface"; value: Surface }
  | { kind: "in-stock" };

export type Scenario = {
  id: string;
  useCase: UseCase;
  budget: Budget;
  priority: Priority;
  experience: Experience;
  constraints: Constraint[];
  urgency: Urgency;
  cluster: IntentClusterId;
  /** Stratum weight; every published metric is weight-aware. */
  weight: number;
  /** The rendered brand-neutral buyer situation. */
  prompt: string;
};

export type IntentCluster = {
  id: IntentClusterId;
  name: string;
  slug: string;
  summary: string;
};

/**
 * Platform temperament. Platforms differ in what they weigh, how readily they commit, and how
 * carefully they respect hard constraints — modelling those three separately is what makes a
 * platform split informative instead of noise.
 */
export type Platform = {
  id: PlatformId;
  name: string;
  slug: string;
  surface: string;
  modelSnapshot: string;
  temperament: string;
  weights: {
    fit: number;
    price: number;
    evidence: number;
    availability: number;
    style: number;
    brand: number;
  };
  brandPrior: Record<BrandId, number>;
  /** Higher → commits more readily → lower no-decision rate. */
  decisiveness: number;
  /** Higher → respects hard constraints more reliably. */
  constraintCare: number;
  /** Higher → less repeatable across equivalent runs. */
  volatility: number;
};

/** Named anywhere in the Stage A answer, including in passing. */
export type MentionItem = {
  productId: string;
  brandId: BrandId;
  rank: number;
};

/** Presented as a serious candidate in Stage A, with the reasons that put it there. */
export type ConsideredItem = {
  productId: string;
  brandId: BrandId;
  rank: number;
  utility: number;
  reasons: ReasonCode[];
};

export type EvidenceClaim = {
  claim: string;
  source: string;
  /** `verified` compares the claim against a time-stamped product fact. */
  state: "verified" | "unverified" | "contradicted";
  observedAt: string;
};

export type ConstraintCheck = {
  code: ConstraintCode;
  label: string;
  passed: boolean;
};

export type Outcome = "decision" | "no-decision" | "provider-failure";

export type Evaluation = {
  id: string;
  scenarioId: string;
  platformId: PlatformId;
  variant: "a" | "b";
  repeat: number;
  outcome: Outcome;
  mentioned: MentionItem[];
  considered: ConsideredItem[];
  chosenProductId: string | null;
  chosenBrandId: BrandId | null;
  /** True when the chosen product breaches a preregistered hard constraint. */
  invalid: boolean;
  invalidReason: ConstraintCode | null;
  constraintChecks: ConstraintCheck[];
  reasons: ReasonCode[];
  evidence: EvidenceClaim[];
  weight: number;
  latencyMs: number;
  timestamp: string;
  promptHash: string;
};

export type Corpus = {
  meta: {
    seed: number;
    version: string;
    runId: string;
    runDate: string;
    market: string;
    category: string;
    categorySlug: string;
    scenarioCount: number;
    platformCount: number;
    variantCount: number;
    repeatCount: number;
    evaluationCount: number;
    validDecisionCount: number;
    noDecisionCount: number;
    providerFailureCount: number;
    invalidCount: number;
  };
  brands: Brand[];
  products: Product[];
  scenarios: Scenario[];
  clusters: IntentCluster[];
  platforms: Platform[];
  evaluations: Evaluation[];
};
