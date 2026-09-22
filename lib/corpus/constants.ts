/**
 * Instrument constants.
 *
 * These live in a leaf module with no other corpus imports so that a category definition
 * (`footwear.ts`, `headphones/`) can read the published seed without importing the generator that
 * consumes those definitions. `generate.ts` re-exports every symbol here, so the ~30 existing call
 * sites that import `CORPUS_SEED` or `REPEATS` from the generator keep working unchanged.
 *
 * NOTHING in this file may move. `CORPUS_SEED` is the published pilot seed and `METHOD_VERSION`
 * is the published method; changing either rewrites the running-shoes record that
 * `npm run verify:corpus` and `npm run test:engine` pin.
 */

import { hashSeed } from "./rng";

/** "CHOS". The pilot's published seed, and the root every later category derives from. */
export const CORPUS_SEED = 0x43484f53;
export const METHOD_VERSION = "Pilot 0.4";
export const RUN_DATE = "2026-09-18";
export const RUN_ID = "run-2026-09-18-a";
export const REPEATS = 3;
export const VARIANTS = ["a", "b"] as const;

/**
 * A category's seed, derived from its slug.
 *
 * Deriving rather than picking keeps every category reproducible from one published root, and
 * keeps two categories from ever sharing a stream. The pilot is the exception and is pinned to
 * `CORPUS_SEED` itself — it was seeded before this function existed, and its records are published.
 */
export function deriveCategorySeed(categorySlug: string): number {
  return (CORPUS_SEED ^ hashSeed(categorySlug)) >>> 0;
}

/**
 * Decision-function tuning.
 *
 * Shared across categories on purpose: these govern how the *instrument* behaves (how close two
 * candidates have to be before it declines, how much run-to-run noise it carries), not what is on
 * the shelf. A category that quietly retuned them would not be comparable with the pilot.
 */
export type Tuning = {
  decisionGapScale: number;
  noiseScale: number;
  providerFailureRate: number;
  constraintSlipScale: number;
};

export const DEFAULT_TUNING: Tuning = {
  decisionGapScale: 0.014,
  noiseScale: 0.105,
  providerFailureRate: 0.011,
  constraintSlipScale: 0.55,
};
