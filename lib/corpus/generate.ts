/**
 * Corpus construction — the category-addressed entry point.
 *
 * The decision function itself moved to `lib/corpus/model.ts` (the instrument) and
 * `lib/corpus/footwear.ts` (the pilot's shelf) when the second category opened. Nothing about the
 * running-shoes stream changed in that move: the draws are taken in the same order and the same
 * count, and `npm run verify:corpus`, `npm run test` and `npm run test:engine` are the gates that
 * say so. `CORPUS_SEED` and `METHOD_VERSION` are re-exported from `./constants`, unmoved.
 *
 * `getCorpus()` with no argument is exactly what it always was: the pilot, memoised, typed as
 * `Corpus` with footwear's product and scenario shapes. That is why ~30 routes needed no edit.
 */

import { runningShoes } from "./footwear";
import { runCategory, type CategoryOverrides } from "./model";
import { DEFAULT_CATEGORY_ID, getCategory } from "./registry";
import type { AnyCorpus, CategoryId, Corpus, Platform, Product } from "./types";

export {
  CORPUS_SEED,
  METHOD_VERSION,
  REPEATS,
  RUN_DATE,
  RUN_ID,
  VARIANTS,
  deriveCategorySeed,
} from "./constants";
export type { CategoryDefinition, CategoryModel } from "./model";
export {
  CATEGORY_IDS,
  DEFAULT_CATEGORY_ID,
  categorySummaries,
  findCategoryBySlug,
  getCategory,
  isCategoryId,
  type CategorySummary,
} from "./registry";

/**
 * Overrides for a counterfactual run against the pilot category.
 *
 * The decision function, the seeds and the scenario set stay identical; only the named factor
 * moves. That is what makes the difference between two runs an effect rather than a comparison of
 * two unrelated simulations — the paired design docs/02-evaluation-standard.md section 7 requires.
 */
export type CorpusOverrides = {
  platforms?: Platform[];
  products?: Product[];
};

/**
 * Builds the PILOT corpus fresh, optionally with one factor replaced.
 *
 * Kept pilot-scoped and non-generic because that is what the counterfactual arms in
 * `lib/metrics/experiments.ts` need, and because every published experiment is a footwear
 * experiment. Use `buildCategoryCorpus` for any other category.
 */
export function buildCorpus(overrides: CorpusOverrides = {}): Corpus {
  return runCategory(runningShoes, overrides);
}

/** Builds any category fresh. Overrides are typed against that category's universal attributes. */
export function buildCategoryCorpus(
  categoryId: CategoryId,
  overrides: CategoryOverrides<never> = {},
): AnyCorpus {
  return runCategory(getCategory(categoryId), overrides);
}

const cache = new Map<CategoryId, AnyCorpus>();

/**
 * A category's corpus, built once per process.
 *
 * Server-only: never import this across the client boundary. Memoised per category, so a demo that
 * switches between shelves pays the generation cost once each and every reload shows the identical
 * numbers — the whole reason the generator is seeded rather than random.
 */
export function getCorpus(categoryId?: "running-shoes"): Corpus;
export function getCorpus(categoryId: CategoryId): AnyCorpus;
export function getCorpus(categoryId: CategoryId = DEFAULT_CATEGORY_ID): AnyCorpus {
  let corpus = cache.get(categoryId);
  if (!corpus) {
    corpus = runCategory(getCategory(categoryId));
    cache.set(categoryId, corpus);
  }
  return corpus;
}
