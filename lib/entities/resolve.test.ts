import { describe, expect, it } from "vitest";
import { defaultAliasIndex } from "./aliases";
import { ADVERSARIAL_FIXTURES, satisfies } from "./fixtures";
import {
  AMBIGUITY_MARGIN,
  ENTITY_RESOLVER_VERSION,
  RESOLVE_THRESHOLD,
  resolve,
} from "./resolve";
import { brandOf, isResolvedProduct, type Resolution } from "./types";

const index = defaultAliasIndex();

const describeResult = (resolution: Resolution): string =>
  resolution.kind === "product"
    ? `product ${resolution.productId}`
    : resolution.kind === "brand"
      ? `brand ${resolution.brandId}`
      : resolution.kind === "out-of-catalog"
        ? `out-of-catalog ${resolution.brandName ?? "?"} / ${resolution.residual}`
        : resolution.kind === "ambiguous"
          ? `ambiguous ${resolution.products.map((p) => p.productId).join(", ")}${resolution.brands
              .map((b) => b.brandId)
              .join(", ")}`
          : `unresolved (${resolution.reason})`;

describe("every designation in the catalog resolves", () => {
  /** The forms an assistant writes, applied to all 51 products on both shelves. */
  const forms = (brand: string, name: string): string[] => [
    name,
    `${brand} ${name}`,
    `${brand} ${name}s`,
    `the ${name} running shoes`,
    name.toUpperCase(),
    name.toLowerCase().replace(/\s+/g, ""),
    `${name}!`,
    `  ${brand.toLowerCase()}   ${name}  `,
  ];

  it.each(index.products.map((product) => [product.productId, product] as const))(
    "%s",
    (_id, product) => {
      for (const form of forms(product.brandName, product.productName)) {
        const resolution = resolve(form);
        expect(
          isResolvedProduct(resolution) && resolution.productId === product.productId,
          `${JSON.stringify(form)} → ${describeResult(resolution)}`,
        ).toBe(true);

        // Scoping to the shelf the scenario is on must never change the answer, only narrow it.
        const scoped = resolve(form, { categoryId: product.categoryId });
        expect(isResolvedProduct(scoped) && scoped.productId === product.productId).toBe(true);
      }
    },
  );
});

describe("the adversarial fixtures", () => {
  it.each(ADVERSARIAL_FIXTURES.map((fixture) => [fixture.text || "<empty>", fixture] as const))(
    "%s",
    (_text, fixture) => {
      const resolution = resolve(fixture.text);
      expect(
        satisfies(resolution, fixture.expect),
        `${fixture.note}\n  expected ${fixture.expect.kind}, got ${describeResult(resolution)}`,
      ).toBe(true);
    },
  );
});

describe("the rules that stop invented findings", () => {
  it("never resolves across a stated brand", () => {
    // Every designation, offered under every other brand on its shelf, must come back as a
    // competitor rather than as our product.
    for (const product of index.products.slice(0, 12)) {
      const others = [...index.brands.values()].filter(
        (brand) =>
          brand.categoryId === product.categoryId &&
          brand.brandId !== product.brandId &&
          // "On" is excluded because it is a preposition first: uncorroborated, it is not read as
          // a brand at all, so "On Sirocco 4" is the Sirocco 4 with a preposition in front of it.
          !index.brandAliasNeedsContext.has(brand.brandName.toLowerCase()),
      );
      for (const brand of others) {
        const resolution = resolve(`${brand.brandName} ${product.productName}`);
        expect(isResolvedProduct(resolution)).toBe(false);
        expect(resolution.kind).toBe("out-of-catalog");
        expect(brandOf(resolution)).toBe(brand.brandId);
      }
    }
  });

  it("never resolves across a model number", () => {
    for (const product of index.products.filter((entry) => entry.numbers.length > 0)) {
      const wrong = product.productName.replace(
        product.numbers[0]!,
        String(Number(product.numbers[0]) + 1),
      );
      const resolution = resolve(`${product.brandName} ${wrong}`);
      expect(
        isResolvedProduct(resolution),
        `${product.brandName} ${wrong} → ${describeResult(resolution)}`,
      ).toBe(false);
    }
  });

  it("treats a bare brand as a brand, never as its best-selling product", () => {
    for (const brand of index.brands.values()) {
      const resolution = resolve(brand.brandName);
      expect(resolution.kind).toBe("brand");
      expect(brandOf(resolution)).toBe(brand.brandId);
    }
  });

  it("reports ambiguity rather than ranking two near-identical candidates", () => {
    const resolution = resolve("Bose Quietfield");
    expect(resolution.kind).toBe("ambiguous");
    if (resolution.kind !== "ambiguous") return;
    expect(resolution.products.length).toBeGreaterThan(1);
    const [top, second] = resolution.products;
    expect(top!.score - second!.score).toBeLessThan(AMBIGUITY_MARGIN);
  });

  it("refuses rather than guessing when something nearly matched", () => {
    const resolution = resolve("Bose Quietfield Bud Pro");
    expect(resolution.kind).toBe("unresolved");
    if (resolution.kind !== "unresolved") return;
    expect(resolution.reason).toBe("below-threshold");
    // The near miss is kept, because the §8 audit needs to see what we declined to call.
    expect(resolution.nearest?.productId).toBe("bose-quietfield-bud-2");
    expect(resolution.nearest!.score).toBeLessThan(RESOLVE_THRESHOLD);
  });

  it("distinguishes a competitor from a string it cannot read", () => {
    const competitor = resolve("Saucony Endorphin Speed 4");
    const noise = resolve("asdf qwerty");
    expect(competitor.kind).toBe("out-of-catalog");
    expect(noise.kind).toBe("unresolved");
    // Both are non-answers; only one of them is a finding about shelf coverage.
    expect(competitor.confidence).toBeGreaterThan(0.5);
    expect(noise.confidence).toBe(0);
  });
});

describe("what a mention counts towards", () => {
  it("credits a brand for an untracked model of theirs, and no product", () => {
    const resolution = resolve("Hoka Clifton 9");
    expect(resolution.kind).toBe("out-of-catalog");
    expect(brandOf(resolution)).toBe("hoka");
    expect(isResolvedProduct(resolution)).toBe(false);
  });

  it("credits nobody for an ambiguity or a refusal", () => {
    expect(brandOf(resolve("Bose Quietfield"))).toBeNull();
    expect(brandOf(resolve("asdf qwerty"))).toBeNull();
  });

  it("credits no brand for a competitor outside the shelf", () => {
    const resolution = resolve("Saucony Endorphin Speed 4");
    expect(brandOf(resolution)).toBeNull();
    if (resolution.kind !== "out-of-catalog") return;
    expect(resolution.brandName).toBe("Saucony");
  });
});

describe("determinism", () => {
  it("returns byte-identical results for repeated calls", () => {
    const inputs = ADVERSARIAL_FIXTURES.map((fixture) => fixture.text);
    const first = inputs.map((text) => JSON.stringify(resolve(text)));
    const second = inputs.map((text) => JSON.stringify(resolve(text)));
    expect(second).toEqual(first);
  });

  it("does not depend on catalog order", () => {
    // Ties break on product id, so a candidate list is stable whatever order the shelf arrived in.
    const resolution = resolve("Lite");
    expect(resolution.kind).toBe("ambiguous");
    if (resolution.kind !== "ambiguous") return;
    const ordered = resolution.products.map((product) => [product.score, product.productId] as const);
    const sorted = [...ordered].sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1]));
    expect(ordered).toEqual(sorted);
  });

  it("carries a version, because a re-extraction is a different reading of the same artifact", () => {
    expect(ENTITY_RESOLVER_VERSION).toMatch(/^entities-\d+\.\d+\.\d+$/);
  });
});

describe("category scoping", () => {
  it("does not reach onto another shelf", () => {
    expect(resolve("Halcyon 1000", { categoryId: "wireless-headphones" })).toMatchObject({
      kind: "product",
      productId: "sony-halcyon-1000",
    });
    expect(resolve("Halcyon 1000", { categoryId: "running-shoes" }).kind).not.toBe("product");
  });

  it("does not treat another shelf's brand as a brand", () => {
    expect(resolve("Sony", { categoryId: "running-shoes" }).kind).not.toBe("brand");
  });
});
