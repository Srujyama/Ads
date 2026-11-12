/**
 * THE ALIAS INDEX — the catalog, compiled into something a matcher can read.
 *
 * Built from `lib/corpus/` (READ ONLY; the catalog is the published record) plus the hand-written
 * table in `alias-data.ts`. Nothing is duplicated between the two: product designations come from
 * the catalog and only from the catalog, so a category added later is indexed the moment it is
 * registered, with no edit here and no edit there.
 *
 * Three things are worked out at build time rather than at match time, because they are facts about
 * the shelf and not about any one query:
 *
 *   - THE VOCABULARY: every word that appears in any product designation. An unmatched query word
 *     that is in this set is strong evidence of a DIFFERENT product ("Quietfield Bud Pro" is not
 *     "Quietfield Bud 2"), and the matcher penalises it hard. That only works if the set is global.
 *   - PROTECTED PLURALS: catalog and brand tokens that end in "s" and must not be singularised.
 *     Derived, so nobody has to remember to add a product called "Cirrus" to a list.
 *   - EFFECTIVE STOPWORDS: the stopword list minus the vocabulary. A word cannot be filler and a
 *     designation at the same time, and when they collide the catalog wins — dropping a real
 *     product word would make that product unresolvable, while keeping a filler word only costs a
 *     little precision.
 */

import { categories } from "../corpus/registry";
import type { BrandId, CategoryId } from "../corpus/types";
import {
  BRAND_ALIASES,
  NON_CATALOG_BRANDS,
  PRODUCT_ALIAS_EXTENSIONS,
  PROTECTED_PLURAL_TOKENS,
  STOPWORDS,
} from "./alias-data";
import { canonicalTokens, normalizeText, type CanonicalOptions } from "./normalize";

export type ProductEntry = {
  productId: string;
  productName: string;
  brandId: BrandId;
  brandName: string;
  categoryId: CategoryId;
  /** Designation words, model numbers excluded. */
  words: string[];
  /** Model numbers as strings, in the order they appear. */
  numbers: string[];
  /** Canonical key of the designation alone ("quietfield bud 2"). */
  nameKey: string;
  /** Canonical key of brand plus designation ("bose quietfield bud 2"). */
  fullKey: string;
};

export type BrandEntry = {
  brandId: BrandId;
  brandName: string;
  categoryId: CategoryId;
};

export type AliasIndex = {
  products: ProductEntry[];
  productById: Map<string, ProductEntry>;
  /** Exact canonical key → the products that designation names. More than one is a duplicate. */
  exact: Map<string, ProductEntry[]>;
  brands: Map<BrandId, BrandEntry>;
  /** Canonical alias key → brand. Keys may be multi-token ("hoka one one"). */
  brandAliases: Map<string, BrandId>;
  /** Alias keys that are ordinary words and need corroboration before they count. */
  brandAliasNeedsContext: Set<string>;
  /** Extra evidence words for an ambiguous brand alias: real model lines we do not stock. */
  brandContextTokens: Map<BrandId, Set<string>>;
  /** Canonical alias key → display name of a brand we do not track. */
  nonCatalogBrandAliases: Map<string, string>;
  nonCatalogNeedsContext: Set<string>;
  /** Every word used in any product designation, across every category. */
  vocabulary: Set<string>;
  /**
   * Words that are both filler and a designation ("Current"). The catalog wins — they stay
   * matchable — but a query made ONLY of these, with no brand and no model number, resolves to
   * nothing: "the current model" is not a Brooks Current 9.
   */
  conflictedWords: Set<string>;
  /**
   * Coined model lines that identify a brand on their own ("AirPods" → Apple). Evidence about
   * whose product was named, never about which; a trigger can only produce `out-of-catalog`.
   */
  brandTriggers: Map<string, BrandId>;
  /**
   * Every real-world model line we know of and do not stock, trigger or not. An unmatched word
   * from this set is as discriminative as an unmatched catalog word: "apple airpods max" names a
   * product that is not our Aureus Max, and the word that says so is "airpods".
   */
  modelWords: Set<string>;
  /** Longest brand alias, in tokens — the window size the brand scan needs. */
  maxBrandAliasTokens: number;
  /** The canonicalisation settings every lookup against this index must use. */
  options: Required<Pick<CanonicalOptions, "stopwords" | "protectedTokens">>;
  /**
   * Designations that name more than one product. Empty for the published catalog; a §8
   * duplicate-resolution audit reads this rather than trusting that it stayed empty.
   */
  duplicateKeys: string[];
};

export type BuildAliasIndexOptions = {
  /** Extra designations for a known product id, from the §8 audit. Merged with the data table. */
  extraProductAliases?: Record<string, string[]>;
  /** Extra nicknames for a known brand. */
  extraBrandAliases?: Partial<Record<BrandId, string[]>>;
  /** Index only one category — the caller usually knows which shelf a scenario is on. */
  categoryId?: CategoryId;
};

const isNumeric = (token: string): boolean => /^\d+$/.test(token);

/** Raw normalised tokens, before singularisation or stopword removal. */
const rawTokens = (text: string): string[] => normalizeText(text).split(" ").filter(Boolean);

export function buildAliasIndex(options: BuildAliasIndexOptions = {}): AliasIndex {
  const shelves = options.categoryId
    ? categories.filter((category) => category.id === options.categoryId)
    : categories;

  /* ---- pass 1: the raw vocabulary, before any lossy step ----------------------------------- */

  const protectedTokens = new Set<string>(PROTECTED_PLURAL_TOKENS);
  const rawVocabulary = new Set<string>();

  for (const category of shelves) {
    for (const product of category.products) {
      for (const token of rawTokens(product.name)) {
        rawVocabulary.add(token);
        if (token.endsWith("s")) protectedTokens.add(token);
      }
    }
    for (const brand of category.brands) {
      for (const token of rawTokens(brand.name)) {
        if (token.endsWith("s")) protectedTokens.add(token);
      }
    }
  }
  // Alias rows are NOT a source of protected tokens. Aliases go through the same singulariser as a
  // query does, so "Skechers" and "skechers" meet at "skecher" either way; protecting every token
  // an alias happens to contain once cost us "Xero Shoes" teaching the index that "shoes" is an
  // identity, at which point "Hoka shoes" stopped being a brand mention.

  // A word cannot be both filler and a designation. Where the two lists collide the catalog wins.
  const stopwords = new Set(STOPWORDS.filter((word) => !rawVocabulary.has(word)));
  const canonicalOptions: CanonicalOptions = { stopwords, protectedTokens };
  const tokensOf = (text: string) => canonicalTokens(text, canonicalOptions);
  const keyOf = (text: string) => tokensOf(text).join(" ");

  /* ---- pass 2: the index ------------------------------------------------------------------- */

  const products: ProductEntry[] = [];
  const productById = new Map<string, ProductEntry>();
  const exact = new Map<string, ProductEntry[]>();
  const brands = new Map<BrandId, BrandEntry>();
  const vocabulary = new Set<string>();

  const addExact = (key: string, entry: ProductEntry) => {
    if (!key) return;
    const bucket = exact.get(key);
    if (bucket) {
      if (!bucket.includes(entry)) bucket.push(entry);
    } else {
      exact.set(key, [entry]);
    }
  };

  for (const category of shelves) {
    const brandName = new Map<BrandId, string>(
      category.brands.map((brand) => [brand.id, brand.name] as const),
    );
    for (const brand of category.brands) {
      brands.set(brand.id, { brandId: brand.id, brandName: brand.name, categoryId: category.id });
    }

    for (const product of category.products) {
      const nameTokens = tokensOf(product.name);
      const words = nameTokens.filter((token) => !isNumeric(token));
      const numbers = nameTokens.filter(isNumeric);
      for (const word of words) vocabulary.add(word);

      const brandLabel = brandName.get(product.brandId) ?? product.brandId;
      const entry: ProductEntry = {
        productId: product.id,
        productName: product.name,
        brandId: product.brandId,
        brandName: brandLabel,
        categoryId: category.id,
        words,
        numbers,
        nameKey: nameTokens.join(" "),
        fullKey: keyOf(`${brandLabel} ${product.name}`),
      };

      products.push(entry);
      productById.set(entry.productId, entry);
      addExact(entry.nameKey, entry);
      addExact(entry.fullKey, entry);
      // Space-collapsed forms ("quietfieldbud2"). Registered rather than segmented: splitting a
      // run of letters back into words needs a language model's worth of guessing, and an index
      // lookup answers the only version of the question we actually see.
      addExact(keyOf(product.name.replace(/\s+/g, "")), entry);
      addExact(keyOf(`${brandLabel}${product.name}`.replace(/\s+/g, "")), entry);

      const extras = [
        ...(PRODUCT_ALIAS_EXTENSIONS[product.id] ?? []),
        ...(options.extraProductAliases?.[product.id] ?? []),
      ];
      for (const alias of extras) addExact(keyOf(alias), entry);
    }
  }

  /* ---- brands ------------------------------------------------------------------------------- */

  const brandTriggers = new Map<string, BrandId>();
  const modelWords = new Set<string>();
  const ambiguousTriggers = new Set<string>();
  const brandAliases = new Map<string, BrandId>();
  const brandAliasNeedsContext = new Set<string>();
  const brandContextTokens = new Map<BrandId, Set<string>>();
  let maxBrandAliasTokens = 1;

  const addBrandAlias = (alias: string, brandId: BrandId, needsContext: boolean) => {
    const tokens = tokensOf(alias);
    if (tokens.length === 0) return;
    const key = tokens.join(" ");
    brandAliases.set(key, brandId);
    if (needsContext) brandAliasNeedsContext.add(key);
    maxBrandAliasTokens = Math.max(maxBrandAliasTokens, tokens.length);
  };

  // The catalog's own brand name always works, whether or not the data table mentions the brand.
  for (const brand of brands.values()) addBrandAlias(brand.brandName, brand.brandId, false);

  for (const row of BRAND_ALIASES) {
    if (!brands.has(row.brandId)) continue;
    const needsContext = new Set((row.needsContext ?? []).map((alias) => keyOf(alias)));
    for (const alias of row.aliases) {
      addBrandAlias(alias, row.brandId, needsContext.has(keyOf(alias)));
    }
    const context = new Set<string>();
    for (const token of row.contextTokens ?? []) for (const part of tokensOf(token)) context.add(part);
    brandContextTokens.set(row.brandId, context);
    for (const token of [...(row.contextTokens ?? []), ...(row.triggerTokens ?? [])]) {
      for (const part of tokensOf(token)) if (!vocabulary.has(part)) modelWords.add(part);
    }

    for (const token of row.triggerTokens ?? []) {
      for (const part of tokensOf(token)) {
        // A trigger that is also a designation on our own shelf, or that two brands claim, is
        // worse than no trigger: it would turn one of our products into a competitor mention.
        if (rawVocabulary.has(part) || vocabulary.has(part)) continue;
        const existing = brandTriggers.get(part);
        if (existing && existing !== row.brandId) ambiguousTriggers.add(part);
        brandTriggers.set(part, row.brandId);
      }
    }
  }

  for (const [brandId, extras] of Object.entries(options.extraBrandAliases ?? {}) as Array<
    [BrandId, string[] | undefined]
  >) {
    if (!brands.has(brandId)) continue;
    for (const alias of extras ?? []) addBrandAlias(alias, brandId, false);
  }

  const nonCatalogBrandAliases = new Map<string, string>();
  const nonCatalogNeedsContext = new Set<string>();
  for (const row of NON_CATALOG_BRANDS) {
    const needsContext = new Set((row.needsContext ?? []).map((alias) => keyOf(alias)));
    for (const alias of row.aliases) {
      const tokens = tokensOf(alias);
      if (tokens.length === 0) continue;
      const key = tokens.join(" ");
      // A brand we stock outranks one we do not: if the alias table ever collides, ours wins.
      if (brandAliases.has(key)) continue;
      nonCatalogBrandAliases.set(key, row.name);
      if (needsContext.has(key)) nonCatalogNeedsContext.add(key);
      maxBrandAliasTokens = Math.max(maxBrandAliasTokens, tokens.length);
    }
  }

  for (const token of ambiguousTriggers) brandTriggers.delete(token);

  const duplicateKeys = [...exact.entries()]
    .filter(([, entries]) => entries.length > 1)
    .map(([key]) => key)
    .sort();

  return {
    products,
    productById,
    exact,
    brands,
    brandAliases,
    brandAliasNeedsContext,
    brandContextTokens,
    nonCatalogBrandAliases,
    nonCatalogNeedsContext,
    vocabulary,
    conflictedWords: new Set(STOPWORDS.filter((word) => rawVocabulary.has(word))),
    brandTriggers,
    modelWords,
    maxBrandAliasTokens,
    options: { stopwords, protectedTokens },
    duplicateKeys,
  };
}

let cached: AliasIndex | null = null;

/**
 * The index over every registered category.
 *
 * Memoised because building it walks the whole catalog and a parser resolves thousands of strings
 * per run. It is immutable in practice — nothing here mutates it after construction — so one copy
 * is safe to share. A caller that needs a different shape (one category, extra aliases) calls
 * `buildAliasIndex` and gets its own.
 */
export function defaultAliasIndex(): AliasIndex {
  if (!cached) cached = buildAliasIndex();
  return cached;
}
