import type { Platform } from "./types";

/**
 * Platform temperaments.
 *
 * Three properties are modelled separately because they fail separately in the real instrument:
 * what a platform *weighs* (`weights`), how readily it *commits* (`decisiveness` → no-decision
 * rate), and how carefully it respects *hard constraints* (`constraintCare` → invalid
 * recommendation rate). Collapsing them into one "quality" number would hide exactly the findings
 * that make a platform split worth publishing.
 *
 * `modelSnapshot` is an observed surface label, NOT a claim about the underlying model version.
 * docs/01-strategy.md forbids presenting platform-level attribution as model-version attribution.
 */
export const platforms: Platform[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    slug: "chatgpt",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-08-2026",
    temperament:
      "Commits quickly and weighs brand familiarity and style more than any other surface. The most decisive platform measured, and the most susceptible to a strong prior.",
    weights: { fit: 0.34, price: 0.12, evidence: 0.14, availability: 0.1, style: 0.14, brand: 0.16 },
    brandPrior: { hoka: 0.575, nike: 0.615, brooks: 0.49, on: 0.565, asics: 0.47, adidas: 0.485 },
    decisiveness: 0.82,
    constraintCare: 0.86,
    volatility: 0.26,
  },
  {
    id: "gemini",
    name: "Gemini",
    slug: "gemini",
    surface: "Consumer web, AI mode",
    modelSnapshot: "observed-snapshot-08-2026",
    temperament:
      "Leans on documented specification and retail availability. Hedges more than it commits, which shows up as the second-highest no-decision rate.",
    weights: { fit: 0.32, price: 0.16, evidence: 0.22, availability: 0.12, style: 0.08, brand: 0.1 },
    brandPrior: { hoka: 0.54, nike: 0.515, brooks: 0.575, on: 0.495, asics: 0.56, adidas: 0.48 },
    decisiveness: 0.68,
    constraintCare: 0.9,
    volatility: 0.3,
  },
  {
    id: "claude",
    name: "Claude",
    slug: "claude",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-08-2026",
    temperament:
      "The most constraint-respecting surface measured and the most repeatable across equivalent runs. Weighs stated requirements over brand familiarity.",
    weights: { fit: 0.4, price: 0.14, evidence: 0.22, availability: 0.08, style: 0.06, brand: 0.1 },
    brandPrior: { hoka: 0.555, nike: 0.49, brooks: 0.565, on: 0.505, asics: 0.54, adidas: 0.46 },
    decisiveness: 0.74,
    constraintCare: 0.95,
    volatility: 0.18,
  },
  {
    id: "perplexity",
    name: "Perplexity",
    slug: "perplexity",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-08-2026",
    temperament:
      "The most price-sensitive surface, and the one most anchored to citable evidence. Penalises products with a thin documented record.",
    weights: { fit: 0.33, price: 0.2, evidence: 0.24, availability: 0.09, style: 0.05, brand: 0.09 },
    brandPrior: { hoka: 0.525, nike: 0.5, brooks: 0.555, on: 0.495, asics: 0.545, adidas: 0.47 },
    decisiveness: 0.71,
    constraintCare: 0.93,
    volatility: 0.24,
  },
  {
    id: "copilot",
    name: "Copilot",
    slug: "copilot",
    surface: "Consumer web, default mode",
    modelSnapshot: "observed-snapshot-08-2026",
    temperament:
      "Weights retail availability heavily and respects hard constraints least reliably, producing the highest invalid-recommendation rate in the pilot.",
    weights: { fit: 0.3, price: 0.14, evidence: 0.12, availability: 0.18, style: 0.12, brand: 0.14 },
    brandPrior: { hoka: 0.515, nike: 0.575, brooks: 0.5, on: 0.52, asics: 0.49, adidas: 0.515 },
    decisiveness: 0.64,
    constraintCare: 0.81,
    volatility: 0.36,
  },
];

export const platformById = new Map(platforms.map((platform) => [platform.id, platform]));
