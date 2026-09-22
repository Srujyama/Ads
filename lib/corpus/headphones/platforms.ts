import type { HeadphoneBrandId, PlatformProfile } from "../types";

/**
 * Platform temperaments, as observed on the wireless-headphone run.
 *
 * `weights`, `decisiveness`, `constraintCare` and `volatility` are carried over from the footwear
 * run UNCHANGED, and that is a finding rather than a shortcut: temperament is a property of the
 * assistant, not of the shelf, and holding it fixed is what makes a cross-category comparison mean
 * anything. Re-tuning it per category would make every difference between the two runs
 * uninterpretable — was it the category, or was it the knob we turned?
 *
 * `brandPrior` is the part that genuinely cannot carry over: these are different brands. Each
 * profile declares a prior for all six, enforced by `PlatformProfile<HeadphoneBrandId>`.
 *
 * `modelSnapshot` is an observed surface label, NOT a claim about the underlying model version.
 * docs/01-strategy.md forbids presenting platform-level attribution as model-version attribution.
 */
export const headphonePlatforms: PlatformProfile<HeadphoneBrandId>[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    slug: "chatgpt",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-09-2026",
    temperament:
      "Picks quickly, and leans on how familiar a brand is and how the product looks more than any other assistant here. The most decisive of the five, and the easiest to sway with a well-known name.",
    weights: { fit: 0.34, price: 0.12, evidence: 0.14, availability: 0.1, style: 0.14, brand: 0.16 },
    brandPrior: { sony: 0.6, bose: 0.555, apple: 0.635, sennheiser: 0.475, anker: 0.455, jbl: 0.5 },
    decisiveness: 0.82,
    constraintCare: 0.86,
    volatility: 0.26,
  },
  {
    id: "gemini",
    name: "Gemini",
    slug: "gemini",
    surface: "Consumer web, AI mode",
    modelSnapshot: "observed-snapshot-09-2026",
    temperament:
      "Leans on the published specification and on whether the pair is actually in stock. Declines to pick more often than it picks, which shows up as the second-highest no-answer rate.",
    weights: { fit: 0.32, price: 0.16, evidence: 0.22, availability: 0.12, style: 0.08, brand: 0.1 },
    brandPrior: { sony: 0.595, bose: 0.52, apple: 0.53, sennheiser: 0.565, anker: 0.5, jbl: 0.485 },
    decisiveness: 0.68,
    constraintCare: 0.9,
    volatility: 0.3,
  },
  {
    id: "claude",
    name: "Claude",
    slug: "claude",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-09-2026",
    temperament:
      "The assistant most likely to respect what the shopper actually asked for, and the most likely to give the same answer twice. Weighs the stated requirements above how familiar the brand is.",
    weights: { fit: 0.4, price: 0.14, evidence: 0.22, availability: 0.08, style: 0.06, brand: 0.1 },
    brandPrior: { sony: 0.575, bose: 0.53, apple: 0.505, sennheiser: 0.585, anker: 0.495, jbl: 0.47 },
    decisiveness: 0.74,
    constraintCare: 0.95,
    volatility: 0.18,
  },
  {
    id: "perplexity",
    name: "Perplexity",
    slug: "perplexity",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-09-2026",
    temperament:
      "The most price-sensitive of the five, and the one that leans hardest on evidence it can cite. A product with a thin measured record loses ground here.",
    weights: { fit: 0.33, price: 0.2, evidence: 0.24, availability: 0.09, style: 0.05, brand: 0.09 },
    brandPrior: { sony: 0.565, bose: 0.505, apple: 0.49, sennheiser: 0.555, anker: 0.545, jbl: 0.485 },
    decisiveness: 0.71,
    constraintCare: 0.93,
    volatility: 0.24,
  },
  {
    id: "copilot",
    name: "Copilot",
    slug: "copilot",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-09-2026",
    temperament:
      "Weighs whether the pair is in stock heavily, and is the least reliable of the five at respecting what the shopper asked for — which gives it the highest bad-pick rate here too.",
    weights: { fit: 0.3, price: 0.14, evidence: 0.12, availability: 0.18, style: 0.12, brand: 0.14 },
    brandPrior: { sony: 0.545, bose: 0.515, apple: 0.585, sennheiser: 0.465, anker: 0.5, jbl: 0.545 },
    decisiveness: 0.64,
    constraintCare: 0.81,
    volatility: 0.36,
  },
];

export const headphonePlatformById = new Map(
  headphonePlatforms.map((platform) => [platform.id, platform]),
);
