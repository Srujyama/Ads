/**
 * Entity resolution: free text in a raw response, to a canonical product id from `lib/corpus/` —
 * or to an honest non-answer.
 *
 * The four non-answers (`brand`, `out-of-catalog`, `ambiguous`, `unresolved`) are first-class
 * results and flow through to the metrics. A resolver that always returns an id is how a benchmark
 * silently invents findings, and the rates of those four are themselves measurements: an unresolved
 * rate is parser quality, an out-of-catalog rate is shelf coverage.
 *
 *   resolve("the Hoka Sirocco 4")   → { kind: "product", productId: "hoka-sirocco-4", … }
 *   resolve("Hoka Clifton 9")       → { kind: "out-of-catalog", brandId: "hoka", … }
 *   resolve("Bose Quietfield")      → { kind: "ambiguous", products: [ …five Quietfields… ] }
 *   scanText(responseText)          → the same, with character offsets into the raw artifact
 *
 * Everything is deterministic and catalog-derived. `lib/corpus/**` is read, never written.
 */

export {
  buildAliasIndex,
  defaultAliasIndex,
  type AliasIndex,
  type BrandEntry,
  type BuildAliasIndexOptions,
  type ProductEntry,
} from "./aliases";
export {
  BRAND_ALIASES,
  MODEL_PREFIX_TOKENS,
  NON_CATALOG_BRANDS,
  PRODUCT_ALIAS_EXTENSIONS,
  PROTECTED_PLURAL_TOKENS,
  ROMAN_NUMERALS,
  STOPWORDS,
  type BrandAliasRow,
  type NonCatalogBrandRow,
} from "./alias-data";
export {
  ADVERSARIAL_FIXTURES,
  satisfies,
  type Fixture,
  type FixtureExpectation,
} from "./fixtures";
export {
  canonicalKey,
  canonicalTokens,
  editDistance,
  expandToken,
  foldDiacritics,
  normalizeText,
  singularize,
  tokenSimilarity,
  tokenSpans,
  type CanonicalOptions,
  type TokenSpan,
} from "./normalize";
export {
  AMBIGUITY_MARGIN,
  ENTITY_RESOLVER_VERSION,
  RESOLVE_THRESHOLD,
  SUSPICION_FLOOR,
  resolve,
  type ResolveOptions,
} from "./resolve";
export { scanText, type EntityMention, type ScanOptions } from "./scan";
export {
  brandOf,
  isResolvedProduct,
  type AmbiguousResolution,
  type BrandCandidate,
  type BrandResolution,
  type OutOfCatalogResolution,
  type ProductCandidate,
  type ProductResolution,
  type Resolution,
  type ResolutionMethod,
  type UnresolvedReason,
  type UnresolvedResolution,
} from "./types";
