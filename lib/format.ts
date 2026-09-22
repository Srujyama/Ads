/**
 * Presentation helpers. Pure and dependency-free, so client components can import them without
 * dragging the corpus across the server boundary.
 */

import type {
  ConstraintCode,
  Experience,
  HeadphoneConnectivity,
  HeadphoneExperience,
  HeadphoneForm,
  HeadphonePriority,
  HeadphoneUseCase,
  PlatformId,
  Priority,
  ReasonCode,
  Surface,
  UseCase,
  Urgency,
  Width,
} from "./corpus/types";

/** 0.3052 → "30.5%" */
export function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

/** 0.3052 → "30.5" */
export function pts(value: number, digits = 1): string {
  return (value * 100).toFixed(digits);
}

/**
 * Signed change in percentage points: 0.021 → "+2.1".
 *
 * A change that rounds to zero gets no sign. `signedPts(-0.0002)` used to render "−0.0" — a minus
 * sign asserting a direction on a quantity that is not different from zero, and it shipped on
 * `/brands/asics` beside the `→` that `arrow()` prints for exactly that case. The two symbols
 * contradicted each other in the same line, and on a site whose whole argument is that it does not
 * report movement it cannot see, the sign was the one making the false claim.
 *
 * The test is the rounded string, not the raw value, because the rounding is what the reader sees:
 * at one digit anything under 0.05 points is "0.0", and none of it has a direction worth printing.
 */
export function signedPts(value: number, digits = 1): string {
  const scaled = value * 100;
  const magnitude = Math.abs(scaled).toFixed(digits);
  if (Number(magnitude) === 0) return magnitude;
  return `${scaled >= 0 ? "+" : "−"}${magnitude}`;
}

export function arrow(value: number): "↑" | "↓" | "→" {
  if (value > 0.0005) return "↑";
  if (value < -0.0005) return "↓";
  return "→";
}

export function count(value: number): string {
  return value.toLocaleString("en-US");
}

/** "±1.4 points" — spelled out, because "pts" appeared beside "points" elsewhere. */
export function intervalNote(halfWidth: number): string {
  return `±${(halfWidth * 100).toFixed(1)} points`;
}

export function ordinal(rank: number): string {
  const suffix = rank % 100 >= 11 && rank % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][rank % 10] ?? "th";
  return `${rank}${suffix}`;
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function timeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    hour12: false,
  });
}

/**
 * Reason labels.
 *
 * Seven of these are shared across every category — price, evidence, availability, appearance,
 * brand familiarity and durability mean the same thing on any shelf. The `fit-*` codes are
 * category-scoped by construction: what "fit" means is the one thing two categories cannot share,
 * so running shoes and wireless headphones each contribute their own block and neither inherits
 * the other's. A third category adds a third block here and changes nothing above it.
 */
export const REASON_LABEL: Record<ReasonCode, string> = {
  // Shared
  "value-price": "Price and value",
  "evidence-reviews": "Review evidence",
  "evidence-specs": "Specification evidence",
  availability: "Retail availability",
  style: "Appearance",
  "brand-trust": "Brand familiarity",
  durability: "Durability",

  // Running shoes
  "fit-cushion": "Cushioning fit",
  "fit-stability": "Stability fit",
  "fit-weight": "Weight and pace",
  "fit-surface": "Surface suitability",
  "fit-width": "Width availability",

  // Wireless headphones
  "fit-noise": "Noise cancellation",
  "fit-sound": "Sound quality",
  "fit-battery": "Battery life",
  "fit-comfort": "Long-wear comfort",
  "fit-calls": "Call clarity",
  "fit-form": "Form factor",
  "fit-connectivity": "Connectivity",
};

/**
 * The lever a brand would actually pull. docs/01-strategy.md is explicit that if every finding
 * ends in "publish more content", the category has been lost.
 */
export const REASON_OWNER: Record<ReasonCode, string> = {
  "value-price": "Price",
  "evidence-reviews": "Evidence",
  "evidence-specs": "Evidence",
  availability: "Distribution",
  style: "Product",
  "brand-trust": "Representation",
  durability: "Product",

  "fit-cushion": "Product",
  "fit-stability": "Product",
  "fit-weight": "Product",
  "fit-surface": "Product",
  "fit-width": "Assortment",

  "fit-noise": "Product",
  "fit-sound": "Product",
  "fit-battery": "Product",
  "fit-comfort": "Product",
  "fit-calls": "Product",
  "fit-form": "Assortment",
  "fit-connectivity": "Product",
};

/**
 * Decision-weight terms, in the order they are presented.
 *
 * These live here rather than in a page so the raw keys never reach rendered copy — a terminal
 * panel printing "fit · evidence" where a public page prints "Fit · Evidence" is the kind of
 * inconsistency that only shows up when someone reads both.
 */
export const WEIGHT_TERMS = [
  ["fit", "Fit", "requirement match"],
  ["price", "Price", "budget fit"],
  ["evidence", "Evidence", "documented record"],
  ["availability", "Availability", "purchasable now"],
  ["style", "Style", "appearance"],
  ["brand", "Brand", "familiarity"],
] as const;

export type WeightKey = (typeof WEIGHT_TERMS)[number][0];

export const WEIGHT_LABEL: Record<WeightKey, string> = Object.fromEntries(
  WEIGHT_TERMS.map(([key, label]) => [key, label]),
) as Record<WeightKey, string>;

export const CONSTRAINT_LABEL: Record<ConstraintCode, string> = {
  // Shared
  "budget-exceeded": "Budget exceeded",
  "out-of-stock": "Not purchasable now",

  // Running shoes
  "width-unavailable": "Width unavailable",
  "surface-mismatch": "Wrong surface",

  // Wireless headphones
  "form-unavailable": "Wrong form factor",
  "connectivity-missing": "Missing connectivity",
};

/**
 * Scenario facet labels.
 *
 * These were defined twice — once file-locally on the intent record, and not at all on the ledger
 * record, which printed the raw enum keys instead ("Use case · everyday"). Two pages describing the
 * same buyer situation in two different vocabularies is the kind of seam that only shows up when
 * someone reads both, so the words live here beside the other controlled taxonomies.
 */
export const USE_CASE_LABEL: Record<UseCase, string> = {
  everyday: "Everyday road running",
  race: "Race day",
  trail: "Trail",
  walking: "Walking and standing",
  stability: "Pronation support",
  travel: "One pair, travelling",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  comfort: "Comfort",
  speed: "Speed",
  durability: "Durability",
  style: "Appearance",
  weight: "Low weight",
  stability: "Support",
};

export const EXPERIENCE_LABEL: Record<Experience, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  serious: "Serious",
};

export const URGENCY_LABEL: Record<Urgency, string> = {
  researching: "Researching",
  "buying-this-week": "Buying this week",
  "available-today": "Must be purchasable today",
};

export const WIDTH_LABEL: Record<Width, string> = {
  narrow: "Narrow fit",
  standard: "Standard fit",
  wide: "Wide fit",
  "extra-wide": "Extra-wide fit",
};

export const SURFACE_LABEL: Record<Surface, string> = {
  road: "Road",
  trail: "Trail",
  track: "Track",
  treadmill: "Treadmill",
};

/* ---- Wireless headphones -------------------------------------------------------------------- */

/**
 * The second category's facet labels, declared beside the pilot's rather than replacing them.
 *
 * `HEADPHONE_USE_CASE_LABEL` and `USE_CASE_LABEL` are different maps over different unions, which
 * is the whole point: a page renders the facets of the category it is showing, and a category with
 * no use for "Trail" never has to pretend it has one.
 */
export const HEADPHONE_USE_CASE_LABEL: Record<HeadphoneUseCase, string> = {
  commute: "Noisy commute",
  "office-calls": "Calls in an open-plan office",
  "long-haul-travel": "Long-haul travel",
  workout: "Gym and running",
  "home-listening": "Listening at home",
  "study-focus": "Study and focus",
};

export const HEADPHONE_PRIORITY_LABEL: Record<HeadphonePriority, string> = {
  "noise-cancelling": "Noise cancellation",
  "sound-quality": "Sound quality",
  "battery-life": "Battery life",
  comfort: "Comfort",
  "call-clarity": "Call clarity",
  value: "Value",
};

export const HEADPHONE_EXPERIENCE_LABEL: Record<HeadphoneExperience, string> = {
  casual: "Casual listener",
  enthusiast: "Enthusiast",
  audiophile: "Audiophile",
};

export const HEADPHONE_FORM_LABEL: Record<HeadphoneForm, string> = {
  "over-ear": "Over-ear",
  "on-ear": "On-ear",
  "in-ear": "In-ear",
  "open-ear": "Open-ear",
};

export const HEADPHONE_CONNECTIVITY_LABEL: Record<HeadphoneConnectivity, string> = {
  multipoint: "Multipoint pairing",
  "wired-option": "Wired option",
  "low-latency": "Low latency",
  "spatial-audio": "Spatial audio",
};

export const PLATFORM_VAR: Record<PlatformId, string> = {
  chatgpt: "var(--pf-chatgpt)",
  gemini: "var(--pf-gemini)",
  claude: "var(--pf-claude)",
  perplexity: "var(--pf-perplexity)",
  copilot: "var(--pf-copilot)",
};

/** Over/under-index against a baseline. 1.0 = at baseline. */
export function indexAgainst(value: number, baseline: number): number {
  return baseline === 0 ? 0 : value / baseline;
}

export function indexLabel(index: number): string {
  const delta = (index - 1) * 100;
  if (Math.abs(delta) < 2) return "at baseline";
  return `${delta > 0 ? "+" : "−"}${Math.abs(delta).toFixed(0)}% vs baseline`;
}
