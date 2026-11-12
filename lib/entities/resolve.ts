/**
 * THE MATCHER — free text to a canonical product id, or to an honest non-answer.
 *
 * WHAT LICENSES AN ID. The rule the whole file is built around is COMPLETENESS: a designation
 * resolves when the text supplies every word AND every model number of it. "Bose Quietfield Lite"
 * is complete; "Bose Quietfield" is not, because the shelf also holds Quietfield 900, Quietfield
 * Band, Quietfield Bud 2 and Quietfield Bud Lite, and the missing token is exactly the token that
 * would tell them apart. Without completeness a family prefix silently collapses onto whichever
 * family member happens to score highest — which is a fabricated finding, not a measurement.
 *
 * When nothing is complete, a margin test decides: the best candidate wins only if the runner-up is
 * clearly behind. "Sirocco" resolves (nothing else on the shelf is a Sirocco); "Quietfield" does
 * not (four near-ties), and returns `ambiguous`.
 *
 * WHAT DISQUALIFIES A CANDIDATE OUTRIGHT, rather than merely scoring it down:
 *
 *   - a conflicting brand. "Hoka Solace 5" is not adidas' Solace 5. An assistant that names a brand
 *     has named it; a matcher that overrides it to reach a designation is inventing a choice.
 *   - a conflicting model number. "Clifton 9" and "Clifton 10" are different shoes. Numbers are
 *     matched exactly, never fuzzily (see `tokenSimilarity`).
 *
 * WHAT WE REFUSE TO CALL. Between "resolved" and "this is a competitor" sits a band where a string
 * nearly matched something of ours — a typo, a truncation, a hallucinated variant. Reporting
 * `out-of-catalog` there would manufacture shelf-coverage findings, so that band returns
 * `unresolved`. Being unable to tell is a fact about the measurement and belongs in the record.
 *
 * COST OF THESE CHOICES, stated plainly: this resolver under-resolves. A real assistant saying "the
 * Quietfields" about a family will come back ambiguous, and a garbled designation of one of our own
 * products will come back unresolved rather than matched. That is the direction we want the error
 * to point — an unresolved rate is visible in the audit and can be worked down with alias data,
 * while a wrong id is invisible and ends up in a published share.
 */

import type { BrandId, CategoryId } from "../corpus/types";
import { defaultAliasIndex, type AliasIndex, type ProductEntry } from "./aliases";
import { canonicalTokens, tokenSimilarity } from "./normalize";
import type {
  AmbiguousResolution,
  BrandCandidate,
  ProductCandidate,
  Resolution,
  UnresolvedReason,
} from "./types";

/**
 * The extraction version §4 requires on the record. Bump it whenever a threshold, a weight or the
 * decision procedure changes — a re-extraction under a different version is a different reading of
 * the same raw artifact, and the two must never be silently pooled.
 */
export const ENTITY_RESOLVER_VERSION = "entities-1.0.0";

/* ---- tuning ----------------------------------------------------------------------------------
 * Chosen against the fixture set in `fixtures.ts` and pinned by tests. They are not independent:
 * moving the threshold without re-checking the margin turns near-ties into confident answers.
 */

/** Below this, no product id is returned however good the runner-up looks. */
export const RESOLVE_THRESHOLD = 0.72;
/** Two candidates this close are reported as ambiguous instead of ranked. */
export const AMBIGUITY_MARGIN = 0.15;
/**
 * A near-miss this good means we cannot distinguish "a competitor" from "one of ours, misspelled",
 * so the answer is `unresolved` rather than `out-of-catalog`.
 */
export const SUSPICION_FLOOR = 0.6;

const WORD_WEIGHT = 0.62;
const NUMBER_WEIGHT = 0.16;
const BRAND_WEIGHT = 0.22;
/** A query with no brand is not neutral — it is weaker evidence than an agreeing brand. */
const BRAND_ABSENT = 0.62;
/**
 * An unmatched query word that is a designation word SOMEWHERE on the shelf ("Pro", "Bud", "Lite")
 * is evidence of a different SKU, not noise. Words outside the catalog vocabulary cost far less.
 */
const UNMATCHED_VOCABULARY_PENALTY = 0.25;
const MAX_UNMATCHED_PENALTY = 0.5;
/**
 * A model number the designation does not have, on a candidate whose words are only half-supplied.
 * "Sony Halcyon 1001" must not land on Halcyon Lite: Lite carries no number to contradict, so
 * nothing disqualifies it, and half a name plus a foreign number would otherwise clear the bar.
 * Gated on incomplete word coverage so that a stray price or shoe size beside a FULLY named
 * designation ("the Quietfield Lite, $199") is not punished for being extra context.
 */
const STRAY_NUMBER_PENALTY = 0.25;
/** Every word of the designation present. Fuzzy matches mean this is rarely exactly 1. */
const COVERAGE_COMPLETE = 0.9;

export type ResolveOptions = {
  index?: AliasIndex;
  /** Restrict to one shelf. The caller usually knows which category a scenario belongs to. */
  categoryId?: CategoryId;
};

type ScoredCandidate = ProductCandidate & {
  entry: ProductEntry;
  /** The text is, exactly, this designation. */
  exact: boolean;
};

type BrandHit = {
  kind: "catalog" | "external";
  brandId: BrandId | null;
  brandName: string;
  categoryId: CategoryId | null;
  start: number;
  length: number;
  needsContext: boolean;
  /** Inferred from a model line rather than read from a brand name. Never licenses a product id. */
  trigger?: boolean;
};

const isNumeric = (token: string): boolean => /^\d+$/.test(token);

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Longest-match, left-to-right scan for brand aliases.
 *
 * Longest first so that "hoka one one" is one brand and not a brand plus two stray tokens, and
 * non-overlapping so a brand word is consumed once. Aliases that are ordinary English words are
 * collected here and filtered afterwards, once the rest of the string is known.
 */
function scanBrands(tokens: string[], index: AliasIndex): BrandHit[] {
  const hits: BrandHit[] = [];
  let position = 0;
  while (position < tokens.length) {
    const maxWindow = Math.min(index.maxBrandAliasTokens, tokens.length - position);
    let matched = false;
    for (let size = maxWindow; size >= 1 && !matched; size -= 1) {
      const key = tokens.slice(position, position + size).join(" ");
      const brandId = index.brandAliases.get(key);
      if (brandId) {
        const brand = index.brands.get(brandId);
        hits.push({
          kind: "catalog",
          brandId,
          brandName: brand?.brandName ?? brandId,
          categoryId: brand?.categoryId ?? null,
          start: position,
          length: size,
          needsContext: index.brandAliasNeedsContext.has(key),
        });
        position += size;
        matched = true;
        break;
      }
      const external = index.nonCatalogBrandAliases.get(key);
      if (external) {
        hits.push({
          kind: "external",
          brandId: null,
          brandName: external,
          categoryId: null,
          start: position,
          length: size,
          needsContext: index.nonCatalogNeedsContext.has(key),
        });
        position += size;
        matched = true;
        break;
      }
    }
    if (!matched) position += 1;
  }
  return hits;
}

/**
 * Does the rest of the string corroborate an ambiguous brand word?
 *
 * "On" is a preposition first. It counts as a brand when it is the whole string, when another token
 * is a designation word of one of that brand's products, or when another token is a real model line
 * of theirs that we do not stock. Anything else and "on sale" becomes brand share.
 */
function corroborated(hit: BrandHit, tokens: string[], index: AliasIndex): boolean {
  const others = tokens.filter((_, i) => i < hit.start || i >= hit.start + hit.length);
  // An initialism for a brand we do not track ("NB") needs something to be an initialism OF; a
  // bare "nb" in a sentence is not a New Balance mention. Checked before the whole-string rule,
  // which is what lets a catalog brand stand alone ("On").
  if (hit.kind === "external") return others.some((token) => !isNumeric(token));
  if (others.length === 0) return true;
  if (!hit.brandId) return false;
  const context = index.brandContextTokens.get(hit.brandId);
  return others.some(
    (token) =>
      context?.has(token) ||
      index.products.some(
        (product) => product.brandId === hit.brandId && product.words.includes(token),
      ),
  );
}

/** Mean of, for each token on the left, its best similarity to anything on the right. */
function coverage(left: string[], right: string[]): number {
  if (left.length === 0) return 1;
  let total = 0;
  for (const token of left) {
    let best = 0;
    for (const other of right) {
      const similarity = tokenSimilarity(token, other);
      if (similarity > best) best = similarity;
    }
    total += best;
  }
  return total / left.length;
}

function scoreCandidate(
  entry: ProductEntry,
  queryWords: string[],
  queryNumbers: string[],
  residualKey: string,
  brandAgreement: boolean | null,
  index: AliasIndex,
): ScoredCandidate | null {
  // Brand conflict: a named brand is a hard fact about the mention, not a hint.
  if (brandAgreement === false) return null;

  const sharedNumber = queryNumbers.some((number) => entry.numbers.includes(number));
  if (queryNumbers.length > 0 && entry.numbers.length > 0 && !sharedNumber) return null;

  const numberAgreement = sharedNumber
    ? 1
    : queryNumbers.length === 0 && entry.numbers.length === 0
      ? 1
      : // The text omits a number the designation has: weaker, but "the Sirocco" is a real mention.
        queryNumbers.length === 0
        ? 0.72
        : // The text carries a number the designation does not. More suspicious: it may be a sibling.
          0.5;

  const coverageOfName = coverage(entry.words, queryWords);
  const coverageOfQuery = queryWords.length === 0 ? 0 : coverage(queryWords, entry.words);
  const wordScore = 0.6 * coverageOfName + 0.4 * coverageOfQuery;
  const brandTerm = brandAgreement === true ? 1 : BRAND_ABSENT;

  const exact = residualKey.length > 0 && residualKey === entry.nameKey;

  let score =
    WORD_WEIGHT * wordScore + NUMBER_WEIGHT * numberAgreement + BRAND_WEIGHT * brandTerm;

  if (exact) {
    // The string IS this designation. Nothing below should be able to argue with that.
    score = brandAgreement === true ? 1 : 0.94;
  } else {
    const unmatched = queryWords.filter(
      (token) =>
        (index.vocabulary.has(token) || index.modelWords.has(token)) &&
        coverage([token], entry.words) === 0,
    ).length;
    score -= Math.min(unmatched * UNMATCHED_VOCABULARY_PENALTY, MAX_UNMATCHED_PENALTY);
    if (
      queryNumbers.length > 0 &&
      entry.numbers.length === 0 &&
      coverageOfName < COVERAGE_COMPLETE
    ) {
      score -= STRAY_NUMBER_PENALTY;
    }
  }

  return {
    entry,
    exact,
    productId: entry.productId,
    productName: entry.productName,
    brandId: entry.brandId,
    categoryId: entry.categoryId,
    score: clamp(score, 0, 1),
    coverage: coverageOfName,
    complete: coverageOfName >= COVERAGE_COMPLETE && numberAgreement === 1,
  };
}

const strip = (candidate: ScoredCandidate): ProductCandidate => ({
  productId: candidate.productId,
  productName: candidate.productName,
  brandId: candidate.brandId,
  categoryId: candidate.categoryId,
  score: candidate.score,
  coverage: candidate.coverage,
  complete: candidate.complete,
});

/**
 * Resolve one surface form.
 *
 * The caller passes a phrase it believes names one thing — this function never splits a sentence
 * (see `scanText` for that), and a string that names two brands comes back ambiguous rather than
 * arbitrarily resolved to the first.
 */
export function resolve(surfaceForm: string, options: ResolveOptions = {}): Resolution {
  const index = options.index ?? defaultAliasIndex();
  const tokens = canonicalTokens(surfaceForm, index.options);
  const normalized = tokens.join(" ");

  const base = { surfaceForm, normalized };
  if (tokens.length === 0) {
    return {
      ...base,
      kind: "unresolved",
      reason: "empty",
      nearest: null,
      confidence: 0,
      method: "none",
    };
  }

  const unresolved = (reason: UnresolvedReason, nearest: ProductCandidate | null): Resolution => ({
    ...base,
    kind: "unresolved",
    reason,
    nearest,
    confidence: 0,
    method: "none",
  });

  /* ---- brands -------------------------------------------------------------------------------- */

  const hits: BrandHit[] = scanBrands(tokens, index)
    .filter((hit) => !hit.needsContext || corroborated(hit, tokens, index))
    .filter(
      (hit) =>
        !options.categoryId ||
        hit.kind === "external" ||
        hit.categoryId === options.categoryId,
    );

  /**
   * No brand was named, but a model line may name one anyway ("AirPods Pro 2"). The trigger does
   * NOT consume its token — the residual keeps the whole designation, because the point of the
   * result is to record which untracked product was chosen, not to strip it down.
   */
  if (hits.length === 0) {
    for (let position = 0; position < tokens.length; position += 1) {
      const brandId = index.brandTriggers.get(tokens[position]!);
      if (!brandId) continue;
      const brand = index.brands.get(brandId);
      if (!brand) continue;
      if (options.categoryId && brand.categoryId !== options.categoryId) continue;
      hits.push({
        kind: "catalog",
        brandId,
        brandName: brand.brandName,
        categoryId: brand.categoryId,
        start: position,
        length: 0,
        needsContext: false,
        trigger: true,
      });
      break;
    }
  }

  const catalogHits = hits.filter((hit) => hit.kind === "catalog");
  const distinctBrands = [...new Set(catalogHits.map((hit) => hit.brandId))].filter(
    (brandId): brandId is BrandId => brandId !== null,
  );

  const brandTokenPositions = new Set<number>();
  for (const hit of hits) {
    for (let offset = 0; offset < hit.length; offset += 1) brandTokenPositions.add(hit.start + offset);
  }
  const residual = tokens.filter((_, position) => !brandTokenPositions.has(position));
  const residualKey = residual.join(" ");
  const queryWords = residual.filter((token) => !isNumeric(token));
  const queryNumbers = residual.filter(isNumeric);

  /* ---- products ------------------------------------------------------------------------------ */

  /**
   * Evidence too thin to name a product: no brand, no model number, and every word is one the
   * stopword list also claims. The catalog keeps those words matchable, but on their own they are
   * prose. Skipping the product stage entirely is deliberate — a near-miss recorded here would
   * make "the current model" look like a Brooks mention in the §8 audit.
   */
  const proseOnly =
    catalogHits.length === 0 &&
    queryNumbers.length === 0 &&
    queryWords.length > 0 &&
    queryWords.every((word) => index.conflictedWords.has(word));

  /** A brand inferred from a model line is evidence about the maker, never about the SKU. */
  const inferredBrandOnly = catalogHits.length > 0 && catalogHits.every((hit) => hit.trigger);

  const inScope = (entry: ProductEntry) =>
    (!options.categoryId || entry.categoryId === options.categoryId) &&
    (distinctBrands.length === 0 || distinctBrands.includes(entry.brandId));

  /**
   * The registered-alias path: the string IS a designation the index knows, including the ones the
   * catalog cannot generate (space-collapsed forms, and the hand-added nicknames from the §8 audit
   * in `PRODUCT_ALIAS_EXTENSIONS`). Scoring cannot reach these — an alias is an identity claim, not
   * a bag of tokens — so they are looked up before anything is scored.
   */
  const aliasHits =
    proseOnly || inferredBrandOnly
      ? []
      : [...(index.exact.get(residualKey) ?? []), ...(index.exact.get(normalized) ?? [])].filter(
          inScope,
        );
  const uniqueAliasHits = [...new Set(aliasHits)];

  if (uniqueAliasHits.length === 1) {
    const entry = uniqueAliasHits[0]!;
    return {
      ...base,
      kind: "product",
      productId: entry.productId,
      productName: entry.productName,
      brandId: entry.brandId,
      categoryId: entry.categoryId,
      confidence: distinctBrands.length > 0 ? 1 : 0.94,
      method: "exact-alias",
    };
  }
  if (uniqueAliasHits.length > 1) {
    // Two products share a designation. The §8 duplicate audit exists for exactly this.
    return {
      ...base,
      kind: "ambiguous",
      products: uniqueAliasHits.map((entry) => ({
        productId: entry.productId,
        productName: entry.productName,
        brandId: entry.brandId,
        categoryId: entry.categoryId,
        score: 1,
        coverage: 1,
        complete: true,
      })),
      brands: [],
      confidence: 1,
      method: "exact-alias",
    };
  }

  const shelf = options.categoryId
    ? index.products.filter((product) => product.categoryId === options.categoryId)
    : index.products;

  const scored = (proseOnly || inferredBrandOnly ? [] : shelf)
    .map((entry) => {
      const agreement = distinctBrands.length === 0 ? null : distinctBrands.includes(entry.brandId);
      return scoreCandidate(entry, queryWords, queryNumbers, residualKey, agreement, index);
    })
    .filter((candidate): candidate is ScoredCandidate => candidate !== null)
    // Ties are broken by product id so that a result never depends on catalog order.
    .sort((a, b) => b.score - a.score || a.productId.localeCompare(b.productId));

  const completePool = scored.filter((candidate) => candidate.complete);
  const pool = completePool.length > 0 ? completePool : scored;
  const top = pool[0];

  if (top && top.score >= RESOLVE_THRESHOLD) {
    /**
     * A rival is anything close to the leader — NOT anything that independently clears the bar.
     * The difference matters because noise is not neutral between candidates: an off-topic word in
     * the span ("the Quietfield family") costs the half-covered rivals more than the leader, and an
     * absolute floor would let a stray word turn a genuine four-way ambiguity into a confident id.
     */
    const rivals = pool.filter(
      (candidate) => candidate !== top && top.score - candidate.score < AMBIGUITY_MARGIN,
    );
    const exactRivals = rivals.filter((candidate) => candidate.exact);
    const settled = top.exact ? exactRivals.length === 0 : rivals.length === 0;

    if (settled) {
      return {
        ...base,
        kind: "product",
        productId: top.productId,
        productName: top.productName,
        brandId: top.brandId,
        categoryId: top.categoryId,
        confidence: top.score,
        method: top.exact ? "exact-alias" : "token-match",
      };
    }

    const contenders = top.exact ? [top, ...exactRivals] : [top, ...rivals];
    const ambiguous: AmbiguousResolution = {
      ...base,
      kind: "ambiguous",
      products: contenders.map(strip),
      brands: [],
      // How sure we are that it is one of THESE, which is all an ambiguous answer claims.
      confidence: top.score,
      method: "token-match",
    };
    return ambiguous;
  }

  /* ---- nothing resolved: brand, competitor, or refusal ---------------------------------------- */

  const nearest = scored[0] ? strip(scored[0]) : null;

  if (distinctBrands.length > 1) {
    const brands: BrandCandidate[] = distinctBrands.map((brandId) => {
      const brand = index.brands.get(brandId);
      return {
        brandId,
        brandName: brand?.brandName ?? brandId,
        categoryId: brand?.categoryId ?? (options.categoryId as CategoryId),
      };
    });
    return { ...base, kind: "ambiguous", products: [], brands, confidence: 0.9, method: "brand-only" };
  }
  if (hits.length > 1 && distinctBrands.length <= 1) {
    // A catalog brand beside a competitor, or two competitors: a comparison, not a mention.
    const distinctNames = new Set(hits.map((hit) => hit.brandName));
    if (distinctNames.size > 1) return unresolved("multiple-brands", nearest);
  }

  if (nearest && nearest.score >= SUSPICION_FLOOR) return unresolved("below-threshold", nearest);

  const brandHit = hits[0];
  // A designation needs at least one word; a bare number beside a brand is a size, not a model.
  const productShaped = queryWords.length > 0;

  if (brandHit && brandHit.kind === "catalog" && brandHit.brandId) {
    const brand = index.brands.get(brandHit.brandId);
    if (!productShaped) {
      return {
        ...base,
        kind: "brand",
        brandId: brandHit.brandId,
        brandName: brandHit.brandName,
        categoryId: brand?.categoryId ?? (options.categoryId as CategoryId),
        confidence: brandHit.needsContext ? 0.86 : 0.96,
        method: "brand-only",
      };
    }
    return {
      ...base,
      kind: "out-of-catalog",
      brandId: brandHit.brandId,
      brandName: brandHit.brandName,
      residual: residualKey,
      nearest,
      // A brand inferred from a model line ("AirPods" → Apple) is real evidence but weaker than a
      // printed brand name, and the discount is what keeps a scan citing "Nike Pegasus 41" rather
      // than splitting it into a brand mention and a trigger-inferred one.
      confidence:
        clamp(0.9 - 0.6 * ((nearest?.score ?? 0) / RESOLVE_THRESHOLD), 0.45, 0.9) *
        (brandHit.trigger ? 0.85 : 1),
      method: "brand-residual",
    };
  }

  if (brandHit && brandHit.kind === "external") {
    return {
      ...base,
      kind: "out-of-catalog",
      brandId: null,
      brandName: brandHit.brandName,
      residual: residualKey,
      nearest,
      confidence: clamp(0.9 - 0.6 * ((nearest?.score ?? 0) / RESOLVE_THRESHOLD), 0.45, 0.9),
      method: "brand-residual",
    };
  }

  return unresolved("no-signal", nearest);
}
