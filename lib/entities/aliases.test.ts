import { describe, expect, it } from "vitest";
import { categories } from "../corpus/registry";
import { buildAliasIndex, defaultAliasIndex } from "./aliases";
import { BRAND_ALIASES, NON_CATALOG_BRANDS, STOPWORDS } from "./alias-data";
import { resolve } from "./resolve";

const index = defaultAliasIndex();

describe("the alias index", () => {
  it("covers every registered category without being told they exist", () => {
    const catalogued = categories.flatMap((category) => category.products).length;
    expect(index.products).toHaveLength(catalogued);
    for (const category of categories) {
      expect(index.products.some((product) => product.categoryId === category.id)).toBe(true);
    }
  });

  it("finds no duplicate designation — the §8 duplicate-entity audit", () => {
    // Two products sharing a designation is not a crash, it is a measurement problem: every
    // mention of it would be ambiguous, and its choice share would be unattributable.
    expect(index.duplicateKeys).toEqual([]);
  });

  it("gives every product a designation key and a brand-qualified key", () => {
    for (const product of index.products) {
      expect(product.nameKey.length).toBeGreaterThan(0);
      expect(product.fullKey.length).toBeGreaterThan(product.nameKey.length);
      expect(product.words.length + product.numbers.length).toBeGreaterThan(0);
    }
  });

  it("never lets the stopword list swallow a designation word", () => {
    // "Current 9" is a Brooks shoe and "current" is filler. The catalog wins, and the collision is
    // recorded so the matcher can refuse to resolve on that word alone.
    for (const word of index.vocabulary) expect(index.options.stopwords.has(word)).toBe(false);
    expect([...index.conflictedWords].every((word) => STOPWORDS.includes(word))).toBe(true);
    expect(index.vocabulary.has("current")).toBe(true);
    expect(index.conflictedWords.has("current")).toBe(true);
  });

  it("protects brand names that end in s from the singulariser", () => {
    for (const token of ["brooks", "adidas", "asics"]) {
      expect(index.options.protectedTokens.has(token)).toBe(true);
    }
    // ...but does NOT protect a word an alias merely contains: "Xero Shoes" must not teach the
    // index that "shoes" is an identity, or "Hoka shoes" stops being a brand mention.
    expect(index.options.protectedTokens.has("shoes")).toBe(false);
  });

  it("keeps brand triggers out of our own vocabulary", () => {
    // A trigger that is also one of our designation words would turn our product into a competitor.
    for (const token of index.brandTriggers.keys()) {
      expect(index.vocabulary.has(token)).toBe(false);
    }
    expect(index.brandTriggers.get("airpods")).toBe("apple");
    expect(index.brandTriggers.get("pegasus")).toBe("nike");
  });

  it("indexes every catalog brand under its own name, table or no table", () => {
    for (const brand of index.brands.values()) {
      expect(index.brandAliases.has(brand.brandName.toLowerCase())).toBe(true);
    }
    expect(index.brandAliases.get("hoka one one")).toBe("hoka");
    expect(index.brandAliases.get("soundcore")).toBe("anker");
  });

  it("lets a brand we track outrank a competitor of the same name", () => {
    for (const key of index.brandAliases.keys()) {
      expect(index.nonCatalogBrandAliases.has(key)).toBe(false);
    }
  });

  it("marks the brand aliases that are ordinary English words", () => {
    expect(index.brandAliasNeedsContext.has("on")).toBe(true);
    expect(index.brandAliasNeedsContext.has("hoka")).toBe(false);
  });
});

describe("extending the index", () => {
  it("accepts a product alias from the audit without a code change", () => {
    const extended = buildAliasIndex({
      extraProductAliases: { "bose-quietfield-900": ["qf900"] },
    });
    expect(resolve("the QF900", { index: extended })).toMatchObject({
      kind: "product",
      productId: "bose-quietfield-900",
      method: "exact-alias",
    });
    // And the default index is untouched: extensions are per-caller, not global mutation.
    expect(resolve("the QF900").kind).not.toBe("product");
  });

  it("accepts a brand nickname", () => {
    const extended = buildAliasIndex({ extraBrandAliases: { hoka: ["hokka"] } });
    expect(resolve("Hokka Sirocco 4", { index: extended })).toMatchObject({
      kind: "product",
      productId: "hoka-sirocco-4",
    });
  });

  it("can be scoped to one shelf", () => {
    const footwear = buildAliasIndex({ categoryId: "running-shoes" });
    expect(footwear.products.every((product) => product.categoryId === "running-shoes")).toBe(true);
    expect(footwear.products.length).toBeLessThan(index.products.length);
    expect(footwear.brands.has("sony")).toBe(false);
  });

  it("memoises the default index", () => {
    expect(defaultAliasIndex()).toBe(index);
  });
});

describe("the data table", () => {
  it("names only brands that exist", () => {
    for (const row of BRAND_ALIASES) expect(index.brands.has(row.brandId)).toBe(true);
  });

  it("does not claim a competitor brand we actually stock", () => {
    const stocked = new Set([...index.brands.values()].map((brand) => brand.brandName.toLowerCase()));
    for (const row of NON_CATALOG_BRANDS) expect(stocked.has(row.name.toLowerCase())).toBe(false);
  });
});
