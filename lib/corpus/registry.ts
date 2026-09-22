/**
 * The category registry.
 *
 * One place that knows which categories exist. Adding a third is one import and one array entry;
 * nothing downstream of here branches on a category name, and nothing published moves.
 *
 * The cross-category lookup maps at the bottom exist because brand, cluster and product ids are
 * globally unique across the instrument — `sc-noisy-commute-01` cannot collide with
 * `sc-daily-trainer-01` — so a surface that has an id and not a category can still resolve it.
 */

import { runningShoes } from "./footwear";
import { wirelessHeadphones } from "./headphones";
import type { CategoryDefinition } from "./model";
import type {
  Brand,
  BrandId,
  CategoryId,
  IntentCluster,
  IntentClusterId,
  Platform,
  PlatformId,
  ProductCore,
  ScenarioCore,
} from "./types";

/** Any category, read through the universal attributes only. */
export type AnyCategory = CategoryDefinition<ProductCore, ScenarioCore>;

/** The pilot. Every category-addressed API defaults to it, so no existing call site changes. */
export const DEFAULT_CATEGORY_ID: CategoryId = "running-shoes";

/**
 * Registry order is presentation order: the live category first, then the ones that opened after
 * it. A category switcher reads this, so the pilot is what a stranger sees by default.
 */
export const categories: AnyCategory[] = [
  runningShoes as unknown as AnyCategory,
  wirelessHeadphones as unknown as AnyCategory,
];

export const CATEGORY_IDS: CategoryId[] = categories.map((category) => category.id);

const byId = new Map<CategoryId, AnyCategory>(
  categories.map((category) => [category.id, category]),
);
const bySlug = new Map<string, AnyCategory>(
  categories.map((category) => [category.slug, category]),
);

/** Throws on an unknown id: a typo in a route param must fail loudly, not silently show shoes. */
export function getCategory(categoryId: CategoryId): AnyCategory {
  const category = byId.get(categoryId);
  if (!category) throw new Error(`Unknown category: ${categoryId}`);
  return category;
}

export function findCategoryBySlug(slug: string): AnyCategory | undefined {
  return bySlug.get(slug);
}

export function isCategoryId(value: string): value is CategoryId {
  return byId.has(value as CategoryId);
}

/** A category's public card: name, slug, status and why it is on the instrument. */
export type CategorySummary = {
  id: CategoryId;
  name: string;
  slug: string;
  market: string;
  status: AnyCategory["status"];
  rationale: string;
  runId: string;
  runDate: string;
  brandCount: number;
  productCount: number;
  scenarioCount: number;
};

export function categorySummaries(): CategorySummary[] {
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    market: category.market,
    status: category.status,
    rationale: category.rationale,
    runId: category.runId,
    runDate: category.runDate,
    brandCount: category.brands.length,
    productCount: category.products.length,
    scenarioCount: category.scenarios.length,
  }));
}

/* ---- cross-category lookups ------------------------------------------------------------------ */

export const brandByIdAcrossCategories = new Map<BrandId, Brand>(
  categories.flatMap((category) => category.brands.map((brand) => [brand.id, brand] as const)),
);

export const clusterByIdAcrossCategories = new Map<IntentClusterId, IntentCluster>(
  categories.flatMap((category) =>
    category.clusters.map((cluster) => [cluster.id, cluster] as const),
  ),
);

export const productByIdAcrossCategories = new Map<string, ProductCore>(
  categories.flatMap((category) =>
    category.products.map((product) => [product.id, product] as const),
  ),
);

/** Which category a brand, cluster or product belongs to. */
export const categoryIdOfBrand = new Map<BrandId, CategoryId>(
  categories.flatMap((category) =>
    category.brands.map((brand) => [brand.id, category.id] as const),
  ),
);

export const categoryIdOfCluster = new Map<IntentClusterId, CategoryId>(
  categories.flatMap((category) =>
    category.clusters.map((cluster) => [cluster.id, category.id] as const),
  ),
);

export const categoryIdOfProduct = new Map<string, CategoryId>(
  categories.flatMap((category) =>
    category.products.map((product) => [product.id, category.id] as const),
  ),
);

/** A platform profile as observed on one category's run. Priors differ; temperament does not. */
export function platformProfile(
  categoryId: CategoryId,
  platformId: PlatformId,
): Platform | undefined {
  return getCategory(categoryId).platforms.find((platform) => platform.id === platformId);
}

export { runningShoes } from "./footwear";
export { wirelessHeadphones } from "./headphones";
export type { CategoryDefinition, CategoryModel } from "./model";
