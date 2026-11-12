/**
 * ENTITY RESOLUTION — the result contract.
 *
 * docs/02-evaluation-standard.md §8 requires a "duplicate/product-entity resolution audit", and §4
 * requires the record to carry "canonical brand/product/SKU IDs". Between a raw response and those
 * ids sits this module: an assistant writes "the Hoka Sirocco", "Sirocco 4s", "HOKA ONE ONE
 * Sirocco 4" or "the Nike Pegasus 41", and something has to decide which of those is a product on
 * our shelf, which is a brand, which is a competitor we do not track, and which we simply cannot
 * call.
 *
 * THE DESIGN RULE THAT MATTERS: a resolver that always returns an answer is how a benchmark
 * silently invents findings. Four of the five outcomes below are non-answers, and they are not
 * error paths — they are measurements:
 *
 *   product         a canonical product id, with the brand and category it belongs to
 *   brand           the text named a brand and no product ("Nike", "Hoka shoes")
 *   out-of-catalog  a product designation we do not track — either a brand we know with a model we
 *                   do not ("Hoka Clifton 9"), or a brand outside the shelf entirely ("Saucony
 *                   Endorphin"). The assistant chose something real; we just do not measure it.
 *                   This is a FINDING — coverage of the shelf — not a parser failure.
 *   ambiguous       two or more candidates the text cannot separate ("Bose Quietfield")
 *   unresolved      nothing matched, or something nearly matched and we refuse to guess
 *
 * Product-level and brand-level resolution are deliberately different outcomes. "Nike" in an answer
 * is evidence about a brand and no evidence at all about a SKU; collapsing the two would inflate
 * every product-level share by every vague brand mention in the corpus.
 */

import type { BrandId, CategoryId } from "../corpus/types";

/** How the answer was reached. Recorded so an audit can stratify agreement by method. */
export type ResolutionMethod =
  /** The text is, exactly, a catalog designation (brand + name, or name). */
  | "exact-alias"
  /** Scored token agreement against the catalog, above threshold. */
  | "token-match"
  /** A brand alias and nothing product-shaped beside it. */
  | "brand-only"
  /** A brand we know or a brand we know of, with a designation that is not on our shelf. */
  | "brand-residual"
  /** Nothing survived. */
  | "none";

export type UnresolvedReason =
  /** Empty or punctuation-only input. */
  | "empty"
  /** No catalog token appears at all. */
  | "no-signal"
  /**
   * Something came close but not close enough. Deliberately NOT reported as out-of-catalog: we
   * cannot tell a competitor from one of ours with a typo, and claiming either would be a finding
   * we did not measure.
   */
  | "below-threshold"
  /** Two or more brands in one string — a comparison, not a mention. */
  | "multiple-brands";

/** A scored catalog product, kept on ambiguous and near-miss results so an audit can see the work. */
export type ProductCandidate = {
  productId: string;
  productName: string;
  brandId: BrandId;
  categoryId: CategoryId;
  /** Combined score in [0, 1]. */
  score: number;
  /** Share of the candidate's own name words the text supplies, in [0, 1]. */
  coverage: number;
  /**
   * True when the text supplies every word AND every model number of the designation. Completeness
   * is what licenses an id: "Quietfield" covers the words of "Quietfield 900" but omits its number,
   * so it is not complete and must not resolve to it.
   */
  complete: boolean;
};

export type BrandCandidate = {
  brandId: BrandId;
  brandName: string;
  categoryId: CategoryId;
};

type Base = {
  /** The text exactly as it was handed to us, for the cited raw span §4 asks for. */
  surfaceForm: string;
  /** Case-folded, de-punctuated, stop-worded token stream the decision was actually made on. */
  normalized: string;
  /** Confidence in THIS classification, in [0, 1]. Not a probability — a score the audit calibrates. */
  confidence: number;
  method: ResolutionMethod;
};

export type ProductResolution = Base & {
  kind: "product";
  productId: string;
  productName: string;
  brandId: BrandId;
  categoryId: CategoryId;
};

export type BrandResolution = Base & {
  kind: "brand";
  brandId: BrandId;
  brandName: string;
  categoryId: CategoryId;
};

export type OutOfCatalogResolution = Base & {
  kind: "out-of-catalog";
  /** Set when the brand IS on our shelf but the model is not — the mention still counts for brands. */
  brandId: BrandId | null;
  /** Display name of the brand, whether or not we track it. Null when no brand was identified. */
  brandName: string | null;
  /** The designation we could not match, brand words removed. */
  residual: string;
  /** The closest thing on our shelf, for the §8 audit. */
  nearest: ProductCandidate | null;
};

export type AmbiguousResolution = Base & {
  kind: "ambiguous";
  products: ProductCandidate[];
  brands: BrandCandidate[];
};

export type UnresolvedResolution = Base & {
  kind: "unresolved";
  reason: UnresolvedReason;
  nearest: ProductCandidate | null;
};

export type Resolution =
  | ProductResolution
  | BrandResolution
  | OutOfCatalogResolution
  | AmbiguousResolution
  | UnresolvedResolution;

/** The four outcomes that are not a canonical product id. */
export const isResolvedProduct = (resolution: Resolution): resolution is ProductResolution =>
  resolution.kind === "product";

/**
 * Whether the mention supports a BRAND-level count. True for a resolved product, a bare brand, and
 * an untracked model from a brand we do track — false for ambiguous, unresolved, and competitors.
 * Brand share and product share have different denominators and this is where they part.
 */
export function brandOf(resolution: Resolution): BrandId | null {
  switch (resolution.kind) {
    case "product":
    case "brand":
      return resolution.brandId;
    case "out-of-catalog":
      return resolution.brandId;
    default:
      return null;
  }
}
