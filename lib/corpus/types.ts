/**
 * Canonical corpus types.
 *
 * These mirror the record contract in docs/02-evaluation-standard.md §4 and the Rust scoring
 * primitives in engine/src/lib.rs. When live provider adapters replace the generator, these types
 * survive unchanged — only the producer is swapped.
 *
 * THE CATEGORY AXIS. The file is in three parts, and the split is the point:
 *
 *   1. THE INSTRUMENT — platform temperament, the evaluation record, the funnel stages, the
 *      outcome taxonomy. Category-agnostic. One copy, forever.
 *   2. CATEGORY VOCABULARIES — one block per category. A category declares its own facets; it
 *      never inherits another's. A width requirement is a fact about running shoes, a form factor
 *      is a fact about headphones, and neither is a fact about buying.
 *   3. THE BINDINGS — `Width`, `Surface`, `UseCase`… resolve to the PILOT category's vocabulary,
 *      because the published v1 API and ~30 routes name those slots. They are footwear's names,
 *      scoped to footwear, not a universal vocabulary a second category is obliged to adopt.
 *
 * That third part is why adding a category is additive: nothing already published has to move.
 */

/* ============================================================================================== */
/* 1. THE INSTRUMENT — category-agnostic                                                          */
/* ============================================================================================== */

/** Every category the instrument has run. The pilot is `running-shoes`. */
export type CategoryId = "running-shoes" | "wireless-headphones";

export type PlatformId = "chatgpt" | "gemini" | "claude" | "perplexity" | "copilot";

/** Category-general: every purchase has a clock, whatever is being bought. */
export type Urgency = "researching" | "buying-this-week" | "available-today";

export type Outcome = "decision" | "no-decision" | "provider-failure";

/**
 * Reason codes that mean the same thing on any shelf. A category adds its own *fit* codes beside
 * these — what "fit" means is the one thing a category cannot share — and reuses these verbatim,
 * so `winReasons()` on beauty and on footwear are answering the same question about price.
 */
export type SharedReasonCode =
  | "value-price"
  | "evidence-reviews"
  | "evidence-specs"
  | "availability"
  | "style"
  | "brand-trust"
  | "durability";

/** Breach codes that mean the same thing on any shelf. */
export type SharedConstraintCode = "budget-exceeded" | "out-of-stock";

/**
 * Attributes every shelf has, whatever is on it: an identity, a brand, an asking price, how good
 * the documented record is, and how easy it is to actually buy. The evaluation kernel reads only
 * these; everything category-specific reaches it through the category's own `fit` function.
 */
export type ProductCore = {
  id: string;
  brandId: BrandId;
  name: string;
  /** Offer fact, not a permanent SKU attribute (docs/04-architecture.md, Identity and facts). */
  price: number;
  style: number;
  evidenceStrength: number;
  availability: number;
};

/** The part of a scenario the kernel reads. Facets live in the category's own scenario type. */
export type ScenarioCore = {
  id: string;
  urgency: Urgency;
  cluster: IntentClusterId;
  /** Stratum weight; every published metric is weight-aware. */
  weight: number;
  /** The rendered brand-neutral buyer situation. */
  prompt: string;
};

export type Brand = {
  id: BrandId;
  name: string;
  slug: string;
  /** Narrative position, shown on brand records. */
  position: string;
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
 *
 * `brandPrior` is the one category-scoped field: a prior over the brands on THIS category's shelf.
 * It is `Partial` here so that a footwear profile (six shoe brands) and a headphone profile (six
 * audio brands) are both assignable to `Platform`; each category declares its own with
 * `PlatformProfile<B>`, which restores exhaustiveness within that category.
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
  brandPrior: Partial<Record<BrandId, number>>;
  /** Higher → commits more readily → lower no-decision rate. */
  decisiveness: number;
  /** Higher → respects hard constraints more reliably. */
  constraintCare: number;
  /** Higher → less repeatable across equivalent runs. */
  volatility: number;
};

/**
 * A platform profile scoped to one category's brand set: every brand on that shelf must carry a
 * prior, and no brand from another shelf may appear. Assignable to `Platform` in both directions
 * of use, so the metrics layer never learns that categories exist.
 */
export type PlatformProfile<B extends BrandId> = Omit<Platform, "brandPrior"> & {
  brandPrior: Record<B, number>;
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

/**
 * The evaluation record. Fully category-agnostic: every identifier on it is an opaque key, which
 * is what lets `lib/metrics/**` score footwear and headphones with one implementation.
 */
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

export type CorpusMeta = {
  seed: number;
  version: string;
  runId: string;
  runDate: string;
  market: string;
  categoryId: CategoryId;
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

/**
 * A scored category.
 *
 * Generic over its product and scenario shapes, defaulted to the pilot's, so `getCorpus()` with no
 * argument is exactly the type it has always been and every existing consumer compiles untouched.
 * `getCorpus("wireless-headphones")` returns `AnyCorpus`, where the shelf is only guaranteed to
 * have the universal attributes — which is the honest type for "some category, not necessarily
 * this one".
 */
export type Corpus<P extends ProductCore = Product, S extends ScenarioCore = Scenario> = {
  meta: CorpusMeta;
  brands: Brand[];
  products: P[];
  scenarios: S[];
  clusters: IntentCluster[];
  platforms: Platform[];
  evaluations: Evaluation[];
};

/** Any category's corpus, read through the universal attributes only. */
export type AnyCorpus = Corpus<ProductCore, ScenarioCore>;

/* ============================================================================================== */
/* 2. CATEGORY VOCABULARIES — one block per category, never shared                                */
/* ============================================================================================== */

/* ---- 2a. Running shoes (pilot) --------------------------------------------------------------- */

export type RunningShoeBrandId = "hoka" | "nike" | "brooks" | "on" | "asics" | "adidas";

export type RunningShoeWidth = "narrow" | "standard" | "wide" | "extra-wide";
export type RunningShoeSurface = "road" | "trail" | "track" | "treadmill";
export type RunningShoeUseCase =
  | "everyday"
  | "race"
  | "trail"
  | "walking"
  | "stability"
  | "travel";
/** Price bands. Every category has them; these cut points are this category's shelf. */
export type RunningShoeBudget = "u100" | "u150" | "u200" | "o200";
export type RunningShoePriority =
  | "comfort"
  | "speed"
  | "durability"
  | "style"
  | "weight"
  | "stability";
export type RunningShoeExperience = "beginner" | "intermediate" | "serious";

export type RunningShoeClusterId =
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

/** What "fit" means for a shoe. Meaningless for anything you do not put on your foot. */
export type RunningShoeReasonCode =
  | "fit-cushion"
  | "fit-stability"
  | "fit-weight"
  | "fit-surface"
  | "fit-width";

export type RunningShoeConstraintCode = "width-unavailable" | "surface-mismatch";

/**
 * The running-shoe attribute block.
 *
 * `app/api/v1/openapi.json/route.ts` publishes these field names in the `Product` schema, so they
 * are a versioned public contract, not an implementation detail. A second category supplies its
 * own block rather than bending these — which is why `Product` below is an intersection and not a
 * bag of optional fields.
 */
export type RunningShoeAttributes = {
  cushion: number;
  /** Grams. */
  mass: number;
  stability: number;
  widthOptions: RunningShoeWidth[];
  surfaces: RunningShoeSurface[];
  durabilityKm: number;
};

export type RunningShoeConstraint =
  | { kind: "width"; value: RunningShoeWidth }
  | { kind: "surface"; value: RunningShoeSurface }
  | { kind: "in-stock" };

export type RunningShoeScenario = ScenarioCore & {
  useCase: RunningShoeUseCase;
  budget: RunningShoeBudget;
  priority: RunningShoePriority;
  experience: RunningShoeExperience;
  constraints: RunningShoeConstraint[];
  cluster: RunningShoeClusterId;
};

/* ---- 2b. Wireless headphones ----------------------------------------------------------------- */

export type HeadphoneBrandId = "sony" | "bose" | "apple" | "sennheiser" | "anker" | "jbl";

/** The physical fit slot. Exclusive — a pair is one form, unlike a shoe's width range. */
export type HeadphoneForm = "over-ear" | "on-ear" | "in-ear" | "open-ear";
/** The capability slot. Bluetooth is assumed; these are the features a shopper asks for by name. */
export type HeadphoneConnectivity = "multipoint" | "wired-option" | "low-latency" | "spatial-audio";
export type HeadphoneUseCase =
  | "commute"
  | "office-calls"
  | "long-haul-travel"
  | "workout"
  | "home-listening"
  | "study-focus";
/** This shelf's price bands. Headphones bracket higher and wider than shoes. */
export type HeadphoneBudget = "u100" | "u200" | "u350" | "o350";
export type HeadphonePriority =
  | "noise-cancelling"
  | "sound-quality"
  | "battery-life"
  | "comfort"
  | "call-clarity"
  | "value";
export type HeadphoneExperience = "casual" | "enthusiast" | "audiophile";

export type HeadphoneClusterId =
  | "noisy-commute"
  | "open-plan-calls"
  | "long-haul-flights"
  | "gym-and-running"
  | "critical-listening"
  | "study-focus"
  | "first-good-pair"
  | "budget-noise-cancelling"
  | "glasses-and-long-wear";

/** What "fit" means for a pair of headphones. No cushioning, no width, no surface. */
export type HeadphoneReasonCode =
  | "fit-noise"
  | "fit-sound"
  | "fit-battery"
  | "fit-comfort"
  | "fit-calls"
  | "fit-form"
  | "fit-connectivity";

export type HeadphoneConstraintCode = "form-unavailable" | "connectivity-missing";

export type HeadphoneAttributes = {
  /** One form per pair — the constraint is exclusive, not a range. */
  form: HeadphoneForm;
  /** Active noise cancellation, 0–1. */
  anc: number;
  /** Measured tonal accuracy and detail, 0–1. */
  sound: number;
  /** Rated playback with ANC on. */
  batteryHours: number;
  /** All-day wearability, 0–1. */
  comfort: number;
  /** Voice pickup in noise, 0–1. */
  callQuality: number;
  /** Materials, hinges and service life, 0–1. */
  buildQuality: number;
  connectivity: HeadphoneConnectivity[];
};

export type HeadphoneConstraint =
  | { kind: "form"; value: HeadphoneForm }
  | { kind: "connectivity"; value: HeadphoneConnectivity }
  | { kind: "in-stock" };

export type HeadphoneScenario = ScenarioCore & {
  useCase: HeadphoneUseCase;
  budget: HeadphoneBudget;
  priority: HeadphonePriority;
  experience: HeadphoneExperience;
  constraints: HeadphoneConstraint[];
  cluster: HeadphoneClusterId;
};

export type HeadphoneProduct = ProductCore & HeadphoneAttributes;

/* ============================================================================================== */
/* 3. THE BINDINGS — unions of category keys, and the pilot's facet names                         */
/* ============================================================================================== */

/**
 * Identifier unions across every category that has run.
 *
 * Brand and cluster ids are OPAQUE KEYS to everything downstream of the generator — `shares.ts`,
 * `substitution.ts` and the Rust engine never branch on a specific value — so a union here costs
 * nothing and lets one metrics implementation score both shelves. Facets are the opposite: they
 * are branched on, which is exactly why they are NOT unioned below.
 */
export type BrandId = RunningShoeBrandId | HeadphoneBrandId;
export type IntentClusterId = RunningShoeClusterId | HeadphoneClusterId;
export type ReasonCode = SharedReasonCode | RunningShoeReasonCode | HeadphoneReasonCode;
export type ConstraintCode =
  | SharedConstraintCode
  | RunningShoeConstraintCode
  | HeadphoneConstraintCode;

/**
 * The pilot's facet names, bound to the pilot's vocabulary.
 *
 * `Width` is running shoes' width and nothing else. It is exported under the bare name because
 * `lib/format.ts`, `app/brands/[slug]`, the v1 API schema and the ledger all name this slot, and
 * those are published surfaces. A second category does NOT re-point these — it declares
 * `HeadphoneForm` beside them, which is the whole difference between a generalised instrument and
 * a footwear instrument wearing a costume.
 */
export type Width = RunningShoeWidth;
export type Surface = RunningShoeSurface;
export type UseCase = RunningShoeUseCase;
export type Budget = RunningShoeBudget;
export type Priority = RunningShoePriority;
export type Experience = RunningShoeExperience;

/** Two category facets and one universal one: stock is a fact about any shelf. */
export type Constraint = RunningShoeConstraint;
export type Scenario = RunningShoeScenario;

/**
 * Product attributes are the causal substrate of the whole instrument: a model "chooses" a product
 * because its attributes fit the scenario. Without them, counterfactual experiments would be
 * decoration rather than measurement.
 *
 * Model names are synthetic specimens. They deliberately do not correspond to real commercial
 * products, so no real product is ever attributed a fabricated specification.
 */
export type Product = ProductCore & RunningShoeAttributes;
