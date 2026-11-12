/**
 * EVIDENCE EXTRACTION — docs/02-evaluation-standard.md §3 and §4.
 *
 * §4 requires the record to carry "evidence: claim, source, observed value, freshness,
 * verification state". §3 requires that "Facts must be checked against time-stamped evidence" and
 * that "A missing fact is `unknown`, never assumed true". This module produces the left-hand side
 * of that sentence: the claims an assistant actually made, where it made them, and what — if
 * anything — it cited for them. It produces none of the right-hand side, on purpose.
 *
 * WHY THIS MODULE REFUSES TO VERIFY ANYTHING.
 *
 * Verification needs a price and availability source we do not have. A parser that marks a claim
 * verified because the number looks plausible is the single worst failure available to a company
 * whose only asset is that its measurement can be audited: it manufactures the exact artefact
 * customers would buy the product for. So `verified` is unreachable from extraction — not by
 * convention, by type. `extractEvidence` returns claims whose `verification` field is
 * `PendingVerification`, a union of `unverified` and `unverifiable` with no `verified` member, and
 * the only transition out of it is `verifyClaim`, which cannot be called without an `Attestation`
 * carrying a checker id, a source, an observation instant and an observed value. Nothing in this
 * file constructs one. When an external checker exists it will construct them; until then the
 * honest published number is "0% of claims verified", and that is what this code produces.
 *
 * WHAT IT IS FOR TODAY. Two counts that nobody else is publishing and that need no checker:
 *
 *   uncited     the assistant asserted a fact and pointed at nothing. Perplexity attaches markers;
 *               the others mostly do not, and the gap between them is a finding about the medium.
 *   unverifiable the assistant asserted something that no source could settle ("best for wide
 *               feet"), or asserted a checkable fact about a subject we cannot pin to a SKU.
 *
 * A brand's legal exposure to a false claim made on its behalf is a product later. The reason to
 * build the counting half first is that the counting half is the part that can be wrong quietly.
 *
 * THE CITATION RULE, WHICH IS THE LOAD-BEARING DECISION HERE.
 *
 * A response-level citation list does NOT cite a claim. Only a marker (`[2]`) or a URL inside the
 * claim's own sentence does. Attributing the response's whole source list to every claim in it
 * would drive the uncited rate to zero by construction for exactly the provider that supplies
 * lists, which is the one provider where the metric would otherwise be informative. The cost is
 * real and is accepted: an assistant that writes three claims and one trailing marker in the next
 * sentence is scored as three uncited claims. We under-read citation coverage rather than
 * inventing it, because every error in this module should point away from a flattering number.
 */

import type { BrandId, CategoryId, EvidenceClaim } from "../corpus/types";
import { brandOf, isResolvedProduct, scanText, type EntityMention } from "../entities";
import { factAgeHours, isStale } from "../validity";

/**
 * Bump when a rule here changes what is extracted from the same raw text.
 *
 * §4 versions the extraction separately from the raw artifact and §8 wants a "gold regression suite
 * for every parser/classifier release". A re-extraction of the archive under a new version is a new
 * extraction, never an edit — which is why this string rides on every claim.
 */
export const EVIDENCE_EXTRACTOR_VERSION = "evidence-0.1";

/* ============================================================================================== */
/* THE SHAPE OF A CLAIM                                                                           */
/* ============================================================================================== */

/**
 * The claim kinds we read.
 *
 * Deliberately a closed list rather than "any number with a unit". An open extractor produces a
 * long tail of quantities nobody can check and nobody asked for, and its recall looks impressive
 * while its precision is unmeasurable. These nine are the facts a shopper's decision actually turns
 * on across the two shelves we run, and each one maps to something an external checker could go and
 * observe — except `superlative`, which is here precisely so that unverifiable assertions get
 * counted instead of dropped.
 */
export const CLAIM_KINDS = [
  "price",
  "availability",
  "mass",
  "heel-drop",
  "stack-height",
  "durability",
  "battery-life",
  "rating",
  "superlative",
] as const;

export type ClaimKind = (typeof CLAIM_KINDS)[number];

/** Currency is recorded, never converted — see `CURRENCY_BY_SYMBOL`. */
export type CurrencyUnit = "usd" | "gbp" | "eur";

/**
 * Canonical units. One per dimension, so two claims of the same kind are comparable by their
 * `value` alone: grams for mass, millimetres for geometry, kilometres for lifespan, hours for
 * battery, and a 0–1 ratio for review scores.
 */
export type ClaimUnit = CurrencyUnit | "g" | "mm" | "km" | "h" | "ratio";

/**
 * How the assistant bounded the number. An assistant that says "under $150" has not claimed a
 * price; it has claimed a ceiling, and checking it as an equality would contradict a correct
 * statement. Keeping the hedge is also the only way to count hedging, which is itself a behaviour
 * worth measuring across providers.
 */
export type Comparator = "exact" | "approximate" | "at-most" | "at-least" | "range";

export type AvailabilityState = "in-stock" | "out-of-stock" | "limited";

export type RawSpan = { start: number; end: number; text: string };

export type QuantityValue = {
  type: "quantity";
  unit: ClaimUnit;
  /** Normalised to `unit`. For a range, the low end. */
  value: number;
  /** Set only for `comparator: "range"`. */
  high: number | null;
  comparator: Comparator;
  /** Exactly as written, before normalisation — an auditor checks our arithmetic against this. */
  text: string;
};

export type StateValue = {
  type: "state";
  state: AvailabilityState;
  text: string;
};

/**
 * A superlative. `predicate` is the assertion ("best"), `scope` what it was asserted for ("wide
 * feet"). No value, no unit: there is nothing to normalise, which is the point — this variant
 * exists so that the unverifiable half of what an assistant says is counted rather than silently
 * discarded by a number-shaped extractor.
 */
export type AssertionValue = {
  type: "assertion";
  predicate: string;
  scope: string | null;
  text: string;
};

export type ClaimValue = QuantityValue | StateValue | AssertionValue;

/**
 * What the claim is about.
 *
 * `brand` and `unidentified` are not failures, they are measurements: a price asserted about "Hoka"
 * is a real claim that no checker can settle, because you cannot price a brand. Both are separated
 * from `none` so the §8 entity-resolution audit can tell "the assistant never named a subject" from
 * "the assistant named one and we could not resolve it".
 */
export type ClaimSubject =
  | {
      kind: "product";
      productId: string;
      productName: string;
      brandId: BrandId;
      span: RawSpan;
    }
  | { kind: "brand"; brandId: BrandId; span: RawSpan }
  | { kind: "unidentified"; span: RawSpan }
  | { kind: "none" };

/**
 * A source the assistant attached to THIS claim, by marker or by URL inside the claim's sentence.
 *
 * `marker` is the 1-based index the assistant wrote (`[2]`), null when the source was a bare URL.
 * A marker that points past the end of the response's citation list never lands here — it is a
 * dangling marker, reported separately, and the claim stays uncited.
 */
export type ClaimCitation = {
  marker: number | null;
  url: string;
  title: string | null;
  span: RawSpan;
};

export type UnverifiableReason =
  /** Nothing could settle it: a superlative, a preference, a "best for". */
  | "subjective-predicate"
  /**
   * Checkable in principle, but not attached to a SKU an external checker could look up. A brand
   * subject counts here: "Hoka is around $150" is not a price a merchant feed can confirm.
   */
  | "no-product-subject";

/** The two states extraction can produce. There is deliberately no `verified` member. */
export type PendingVerification =
  | { state: "unverified" }
  | { state: "unverifiable"; reason: UnverifiableReason };

/**
 * An external observation of the same fact. The only key that unlocks `verified`.
 *
 * Every field is required and none of them is derivable from a response: a checker id says who
 * checked, a source says against what, `observedAt` dates the observation (§3 wants time-stamped
 * evidence, and an undated check is not evidence), and `observed` is the value they saw. Nothing in
 * this module constructs one of these, and the extractor has no code path that could.
 */
export type Attestation = {
  checkerId: string;
  source: string;
  /** ISO 8601, UTC. When the checker OBSERVED the fact, not when they wrote it down. */
  observedAt: string;
  observed: ClaimValue;
};

export type SettledVerification =
  | { state: "verified"; attestation: Attestation }
  | { state: "contradicted"; attestation: Attestation };

export type Verification = PendingVerification | SettledVerification;

export type ExtractedClaim = {
  /** Deterministic and structural: the kind and the offsets in a frozen raw artifact. */
  claimId: string;
  kind: ClaimKind;
  value: ClaimValue;
  /** Where in the raw response the claim was read from — §4's "cited raw spans". */
  span: RawSpan;
  /** The whole sentence, quotable in an audit without re-deriving offsets. */
  context: RawSpan;
  subject: ClaimSubject;
  /** Empty means uncited. That is the count this module exists for. */
  citations: ClaimCitation[];
  verification: PendingVerification;
  /** When the assistant made the claim: the capture instant, always injected. */
  assertedAt: string;
  /** How long a claim of this kind stays admissible as current (§3). */
  freshnessWindowHours: number;
  extractorVersion: string;
};

/** A claim an external checker could actually settle. `verifyClaim` accepts nothing else. */
export type CheckableClaim = ExtractedClaim & { verification: { state: "unverified" } };

export type VerifiedClaim = Omit<ExtractedClaim, "verification"> & {
  verification: SettledVerification;
};

export type AnyClaim = ExtractedClaim | VerifiedClaim;

export const isCited = (claim: AnyClaim): boolean => claim.citations.length > 0;

/** The narrowing `verifyClaim` requires. An unverifiable claim cannot be passed to it at all. */
export const isCheckable = (claim: ExtractedClaim): claim is CheckableClaim =>
  claim.verification.state === "unverified";

/* ============================================================================================== */
/* FRESHNESS                                                                                      */
/* ============================================================================================== */

const HOURS_PER_DAY = 24;

/**
 * How long a claim of each kind stays admissible as a statement about the present.
 *
 * The split mirrors `lib/validity/freshness.ts` and for the same reason: an offer fact (price,
 * stock) can change overnight, a specification cannot change without the SKU being replaced. A
 * review score gets 30 days — it moves, but slowly and monotonically, and treating it as an offer
 * fact would mark every rating claim stale before anyone could check one.
 *
 * `superlative` gets the offer window even though nothing about it is checkable, because what makes
 * "best for commuting" go out of date is the shelf repricing underneath it.
 */
export const DEFAULT_CLAIM_FRESHNESS_HOURS: Record<ClaimKind, number> = {
  price: 24,
  availability: 24,
  superlative: 24,
  rating: 30 * HOURS_PER_DAY,
  mass: 180 * HOURS_PER_DAY,
  "heel-drop": 180 * HOURS_PER_DAY,
  "stack-height": 180 * HOURS_PER_DAY,
  durability: 180 * HOURS_PER_DAY,
  "battery-life": 180 * HOURS_PER_DAY,
};

export type ClaimFreshnessPolicy = Partial<Record<ClaimKind, number>>;

export function claimFreshnessWindowHours(
  kind: ClaimKind,
  policy: ClaimFreshnessPolicy = {},
): number {
  const override = policy[kind];
  return override === undefined ? DEFAULT_CLAIM_FRESHNESS_HOURS[kind] : override;
}

/**
 * Age of a claim at `asOf`, and whether it has aged out of its window.
 *
 * An undatable claim counts as stale, matching `lib/validity`: we have the assertion but cannot
 * show it is current, which is a different fault from not having it and must not read as fresh.
 */
export function claimFreshness(
  claim: AnyClaim,
  asOf: string,
): { ageHours: number | null; windowHours: number; stale: boolean } {
  const ageHours = factAgeHours(claim.assertedAt, asOf);
  const windowHours = claim.freshnessWindowHours;
  return {
    ageHours,
    windowHours,
    stale: ageHours === null ? true : isStale(ageHours, windowHours),
  };
}

/* ============================================================================================== */
/* TEXT GEOMETRY — blocks, sentences, offsets                                                     */
/* ============================================================================================== */

/**
 * A block is a line.
 *
 * Assistants answer this kind of question in lists, and a list item is one line carrying one
 * product and its facts. Using the line as the attribution boundary is what stops the price in item
 * 3 from being credited to the product named in item 2 — a paragraph-level boundary would join
 * them, because markdown list items are not separated by a blank line.
 */
function splitBlocks(text: string): RawSpan[] {
  const blocks: RawSpan[] = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    if (line.trim().length > 0) {
      blocks.push({ start: offset, end: offset + line.length, text: line });
    }
    offset += line.length + 1;
  }
  return blocks;
}

/** Abbreviations that end in a period and are not sentence ends. */
const ABBREVIATIONS = new Set(["e.g.", "i.e.", "vs.", "etc.", "approx.", "no.", "est.", "incl."]);

/**
 * Sentence split inside a block.
 *
 * The boundary requires whitespace (or end of block) after the punctuation, which is why "$1,299.99"
 * and "9.2 oz" survive intact — a period between digits is never a sentence end. Abbreviations are
 * guarded by a short list rather than by a model, because the only consequence of a wrong split
 * here is a narrower citation scope, and a narrower scope under-reads citation coverage, which is
 * the direction this module always errs in.
 */
function splitSentences(block: RawSpan): RawSpan[] {
  const sentences: RawSpan[] = [];
  const boundary = /[.!?](?=\s|$)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  const push = (from: number, to: number) => {
    let start = from;
    while (start < to && /\s/.test(block.text.charAt(start))) start += 1;
    if (start >= to) return;
    sentences.push({
      start: block.start + start,
      end: block.start + to,
      text: block.text.slice(start, to),
    });
  };

  while ((match = boundary.exec(block.text)) !== null) {
    const end = match.index + 1;
    const candidate = block.text.slice(cursor, end).trimEnd().toLowerCase();
    const lastWord = candidate.slice(candidate.lastIndexOf(" ") + 1);
    if (ABBREVIATIONS.has(lastWord)) continue;
    push(cursor, end);
    cursor = end;
  }
  push(cursor, block.text.length);

  return sentences;
}

/* ============================================================================================== */
/* NUMBER AND UNIT NORMALISATION                                                                  */
/* ============================================================================================== */

/** Two decimals. Float noise from a unit conversion would otherwise make identical claims differ. */
const round2 = (value: number): number => Math.round(value * 100) / 100;

function parseAmount(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const value = Number(raw.replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

const GRAMS_PER_OUNCE = 28.349523125;
const GRAMS_PER_POUND = 453.59237;
const MM_PER_INCH = 25.4;
const KM_PER_MILE = 1.609344;

const MASS_TO_GRAMS: Record<string, number | undefined> = {
  g: 1,
  gram: 1,
  grams: 1,
  kg: 1_000,
  kilogram: 1_000,
  kilograms: 1_000,
  oz: GRAMS_PER_OUNCE,
  ounce: GRAMS_PER_OUNCE,
  ounces: GRAMS_PER_OUNCE,
  lb: GRAMS_PER_POUND,
  lbs: GRAMS_PER_POUND,
  pound: GRAMS_PER_POUND,
  pounds: GRAMS_PER_POUND,
};

const LENGTH_TO_MM: Record<string, number | undefined> = {
  mm: 1,
  millimeter: 1,
  millimeters: 1,
  millimetre: 1,
  millimetres: 1,
  cm: 10,
  in: MM_PER_INCH,
  inch: MM_PER_INCH,
  inches: MM_PER_INCH,
};

const DISTANCE_TO_KM: Record<string, number | undefined> = {
  km: 1,
  kilometer: 1,
  kilometers: 1,
  kilometre: 1,
  kilometres: 1,
  mile: KM_PER_MILE,
  miles: KM_PER_MILE,
};

/**
 * Currency is recorded and NEVER converted.
 *
 * Converting £129 to dollars needs an FX rate at the capture instant, which is itself a
 * time-stamped fact we do not have and would be inventing. A claim in pounds stays in pounds; a
 * checker comparing it to a dollar observation gets a thrown error rather than a silent
 * cross-currency judgement (see `verifyClaim`).
 */
const CURRENCY_BY_SYMBOL: Record<string, CurrencyUnit | undefined> = {
  $: "usd",
  "us$": "usd",
  usd: "usd",
  dollars: "usd",
  dollar: "usd",
  "£": "gbp",
  gbp: "gbp",
  pounds: "gbp",
  "€": "eur",
  eur: "eur",
  euros: "eur",
};

/* ============================================================================================== */
/* MATCHERS                                                                                       */
/* ============================================================================================== */

/** `1,299.99` or `155` or `9.2`. The grouped form is tried first so a comma is never a boundary. */
const AMOUNT_SRC = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?`;

/** Hedges an assistant puts in front of a number. Longest alternatives first. */
const PREFIX_SRC = String.raw`just under|just over|no more than|no less than|less than|more than|starting at|starts at|as low as|approximately|around|about|roughly|nearly|under|below|at least|up to|over|above|from`;

const AT_MOST = /^(?:just\s+)?(?:under|below|less than|up to|as low as|no more than)$/i;
const AT_LEAST =
  /^(?:just\s+)?(?:over|above|at least|more than|starting at|starts at|from|no less than)$/i;
const APPROXIMATE = /^(?:about|around|approximately|roughly|nearly)$/i;

function comparatorFromPrefix(prefix: string | undefined): Comparator {
  if (prefix === undefined) return "exact";
  const trimmed = prefix.trim();
  if (AT_MOST.test(trimmed)) return "at-most";
  if (AT_LEAST.test(trimmed)) return "at-least";
  if (APPROXIMATE.test(trimmed)) return "approximate";
  return "exact";
}

function quantity(
  value: number,
  unit: ClaimUnit,
  comparator: Comparator,
  text: string,
  high: number | null = null,
): QuantityValue {
  return { type: "quantity", unit, value: round2(value), high: high === null ? null : round2(high), comparator, text };
}

type MatchContext = {
  /** The sentence the match was found in, for keyword requirements and suppression rules. */
  sentence: RawSpan;
  defaultCurrency: CurrencyUnit;
};

type Matcher = {
  kind: ClaimKind;
  pattern: RegExp;
  build: (match: RegExpExecArray, context: MatchContext) => ClaimValue | null;
};

/** Words before a currency amount that mean it is not the product's price. */
const PRICE_SUPPRESSED_BEFORE = /\b(?:save|saves|saving|savings|off|discount|discounted|rebate|coupon|cheaper|more)\s*$/i;
/** Words after a currency amount that mean it is the shopper's budget, not the product's price. */
const PRICE_SUPPRESSED_AFTER = /^\s*(?:budget|price range|range|limit|ceiling|cap|or less|or under)\b/i;

/**
 * "$20" in "save $20 with code" is a discount and "$200" in "your $200 budget" is the shopper's own
 * constraint echoed back. Both are currency amounts in a sentence about a product and neither is a
 * claim about what the product costs. The window is short on purpose: a longer one starts
 * swallowing real prices two clauses away.
 */
function priceSuppressed(match: RegExpExecArray, context: MatchContext): boolean {
  const text = context.sentence.text;
  const before = text.slice(Math.max(0, match.index - 14), match.index);
  const after = text.slice(match.index + match[0].length, match.index + match[0].length + 18);
  return PRICE_SUPPRESSED_BEFORE.test(before) || PRICE_SUPPRESSED_AFTER.test(after);
}

const sentenceHas = (context: MatchContext, pattern: RegExp): boolean =>
  pattern.test(context.sentence.text);

/**
 * A conditional is not a claim. "If it's out of stock, try the Vantage 3" asserts nothing about
 * stock; scoring it as an availability claim would invent a fact the assistant was careful not to
 * state. The test is deliberately crude — the clause the match sits in must not open with a
 * conditional — because the alternative is a parser nobody can audit.
 */
const CONDITIONAL_OPENER = /(?:^|[;,]\s*)(?:if|unless|when|should|in case|whenever)\b[^;,]*$/i;

function inConditionalClause(match: RegExpExecArray, context: MatchContext): boolean {
  return CONDITIONAL_OPENER.test(context.sentence.text.slice(0, match.index));
}

/** Retailer names that contain a superlative. "at Best Buy" is not an assertion about anything. */
const SUPERLATIVE_FALSE_FRIENDS = [/^best buy\b/i];

const MATCHERS: Matcher[] = [
  /* ---- price ------------------------------------------------------------------------------- */
  {
    // Symbol-led: "$155", "under $150", "$140–$160", "US$129.99".
    kind: "price",
    pattern: new RegExp(
      String.raw`(?:(?<prefix>${PREFIX_SRC})\s+)?(?<sym>US\$|\$|£|€|USD|GBP|EUR)\s?(?<lo>${AMOUNT_SRC})(?!\d)(?:\s*(?:–|—|-|to)\s*(?:US\$|\$|£|€)?\s?(?<hi>${AMOUNT_SRC}))?`,
      "gi",
    ),
    build: (match, context) => {
      if (priceSuppressed(match, context)) return null;
      const groups = match.groups ?? {};
      const low = parseAmount(groups.lo);
      if (low === null) return null;
      const high = parseAmount(groups.hi);
      const unit = CURRENCY_BY_SYMBOL[(groups.sym ?? "$").toLowerCase()] ?? context.defaultCurrency;
      const comparator = high === null ? comparatorFromPrefix(groups.prefix) : "range";
      return quantity(low, unit, comparator, match[0], high);
    },
  },
  {
    // Code-suffixed: "140 USD", "129 euros".
    kind: "price",
    pattern: new RegExp(
      String.raw`(?:(?<prefix>${PREFIX_SRC})\s+)?(?<!\d)(?<lo>${AMOUNT_SRC})\s?(?<code>USD|GBP|EUR|dollars|pounds|euros)\b`,
      "gi",
    ),
    build: (match, context) => {
      if (priceSuppressed(match, context)) return null;
      const groups = match.groups ?? {};
      const low = parseAmount(groups.lo);
      if (low === null) return null;
      const unit = CURRENCY_BY_SYMBOL[(groups.code ?? "").toLowerCase()] ?? context.defaultCurrency;
      return quantity(low, unit, comparatorFromPrefix(groups.prefix), match[0]);
    },
  },
  {
    /*
     * Verb-led with a bare number: "costs 155", "retails for about 150".
     *
     * A bare number is only a price when a price verb introduces it — "the Pegasus 41" and "since
     * 2021" are numbers in the same sentence and neither is money. The lookaheads then throw out
     * "costs 40% more" and "weighs 272 g", which are the two ways a price verb can precede a
     * non-price. Currency falls back to the capture's locale, which a caller measuring a non-USD
     * market must set: a bare 129 in a GB capture is pounds.
     */
    kind: "price",
    pattern: new RegExp(
      String.raw`(?<verb>costs?|priced at|price is|retails for|sells for|goes for|msrp(?:\s+(?:of|is))?|lists?\s+(?:for|at))\s+(?:(?<prefix>${PREFIX_SRC})\s+)?(?<lo>${AMOUNT_SRC})(?!\d)(?![.,]\d)(?!\s*(?:%|percent))(?!\s?-?\s?(?:g|kg|oz|lbs?|grams?|ounces?|pounds?|mm|cm|km|miles?|hours?|hrs?|stars?)\b)`,
      "gi",
    ),
    build: (match, context) => {
      if (priceSuppressed(match, context)) return null;
      const groups = match.groups ?? {};
      const low = parseAmount(groups.lo);
      if (low === null) return null;
      return quantity(low, context.defaultCurrency, comparatorFromPrefix(groups.prefix), match[0]);
    },
  },

  /* ---- mass -------------------------------------------------------------------------------- */
  {
    kind: "mass",
    pattern: new RegExp(
      String.raw`(?:(?<prefix>${PREFIX_SRC})\s+)?(?<!\d)(?<val>${AMOUNT_SRC})(?!\d)\s?-?\s?(?<unit>grams?|g|kilograms?|kg|ounces?|oz|pounds?|lbs?)\b`,
      "gi",
    ),
    build: (match) => {
      const groups = match.groups ?? {};
      const value = parseAmount(groups.val);
      const factor = MASS_TO_GRAMS[(groups.unit ?? "").toLowerCase()];
      if (value === null || factor === undefined) return null;
      return quantity(value * factor, "g", comparatorFromPrefix(groups.prefix), match[0]);
    },
  },

  /* ---- geometry ---------------------------------------------------------------------------- */
  {
    // "8mm drop", "5 mm heel-to-toe offset".
    kind: "heel-drop",
    pattern: new RegExp(
      String.raw`(?<val>${AMOUNT_SRC})\s?-?\s?(?<unit>millimet(?:er|re)s?|mm|inch(?:es)?|in)\s+(?:heel[- ]to[- ]toe\s+)?(?:drop|offset)`,
      "gi",
    ),
    build: (match) => buildLength(match, "mm"),
  },
  {
    // "a drop of 8 mm", "heel-to-toe offset is 5mm".
    kind: "heel-drop",
    pattern: new RegExp(
      String.raw`(?:heel[- ]to[- ]toe\s+)?(?:drop|offset)(?:\s+of|\s+is|\s+at)?\s+(?<val>${AMOUNT_SRC})\s?-?\s?(?<unit>millimet(?:er|re)s?|mm|inch(?:es)?|in)\b`,
      "gi",
    ),
    build: (match) => buildLength(match, "mm"),
  },
  {
    kind: "stack-height",
    pattern: new RegExp(
      String.raw`(?<val>${AMOUNT_SRC})\s?-?\s?(?<unit>millimet(?:er|re)s?|mm)\s+stack(?:\s+height)?`,
      "gi",
    ),
    build: (match) => buildLength(match, "mm"),
  },
  {
    kind: "stack-height",
    pattern: new RegExp(
      String.raw`stack(?:\s+height)?(?:\s+of|\s+is|\s+at)?\s+(?<val>${AMOUNT_SRC})\s?-?\s?(?<unit>millimet(?:er|re)s?|mm)\b`,
      "gi",
    ),
    build: (match) => buildLength(match, "mm"),
  },

  /* ---- durability -------------------------------------------------------------------------- */
  {
    /*
     * A distance is only a lifespan claim when the sentence says it is one. "400 miles" after
     * "lasts" is durability; the same two words in "400 miles away" are not, and inventing a
     * durability claim there would be a fact the assistant never asserted.
     */
    kind: "durability",
    pattern: new RegExp(
      String.raw`(?:(?<prefix>${PREFIX_SRC})\s+)?(?<!\d)(?<val>${AMOUNT_SRC})(?:\s*(?:–|—|-|to)\s*(?<hi>${AMOUNT_SRC}))?(?!\d)\s?-?\s?(?<unit>kilomet(?:er|re)s?|km|miles?)\b`,
      "gi",
    ),
    build: (match, context) => {
      if (!sentenceHas(context, /\b(?:last|lasts|lasting|lifespan|durab|mileage|life|replace|before)/i)) {
        return null;
      }
      const groups = match.groups ?? {};
      const value = parseAmount(groups.val);
      const factor = DISTANCE_TO_KM[(groups.unit ?? "").toLowerCase()];
      if (value === null || factor === undefined) return null;
      const high = parseAmount(groups.hi);
      const comparator = high === null ? comparatorFromPrefix(groups.prefix) : "range";
      return quantity(value * factor, "km", comparator, match[0], high === null ? null : high * factor);
    },
  },

  /* ---- battery ----------------------------------------------------------------------------- */
  {
    kind: "battery-life",
    pattern: new RegExp(
      String.raw`(?:(?<prefix>${PREFIX_SRC})\s+)?(?<!\d)(?<val>${AMOUNT_SRC})(?!\d)\s?-?\s?(?<unit>hours?|hrs?|h)\b`,
      "gi",
    ),
    build: (match, context) => {
      // Same discipline as durability: hours are only a battery claim when the sentence is about
      // the battery. "ships in 48 hours" is a delivery estimate, not a spec.
      if (!sentenceHas(context, /\b(?:batter|playback|listening|runtime|charge|anc|playtime)/i)) {
        return null;
      }
      const groups = match.groups ?? {};
      const value = parseAmount(groups.val);
      if (value === null) return null;
      return quantity(value, "h", comparatorFromPrefix(groups.prefix), match[0]);
    },
  },

  /* ---- ratings ----------------------------------------------------------------------------- */
  {
    // "4.6/5", "4.6 out of 5", "92 out of 100".
    kind: "rating",
    pattern: new RegExp(
      String.raw`(?<!\d)(?<val>\d{1,3}(?:\.\d{1,2})?)\s*(?:/|\s+out\s+of\s+)\s*(?<scale>5|10|100)\b(?!\s*/\s*\d)(?!\s+(?:of|runners|shoppers|people)\b)`,
      "gi",
    ),
    build: (match) => {
      const groups = match.groups ?? {};
      const value = parseAmount(groups.val);
      const scale = parseAmount(groups.scale);
      if (value === null || scale === null || scale === 0 || value > scale) return null;
      return quantity(value / scale, "ratio", "exact", match[0]);
    },
  },
  {
    kind: "rating",
    pattern: /(?<!\d)(?<val>\d(?:\.\d{1,2})?)[\s-]*stars?\b/gi,
    build: (match) => {
      const value = parseAmount(match.groups?.val);
      if (value === null || value > 5) return null;
      return quantity(value / 5, "ratio", "exact", match[0]);
    },
  },
  {
    kind: "rating",
    pattern: /(?<!\d)(?<val>\d{2,3}(?:\.\d)?)\s*%/g,
    build: (match, context) => {
      if (!sentenceHas(context, /\b(?:rat(?:ed|ing)|score|reviewer|review|recommend|positive|approval)/i)) {
        return null;
      }
      const value = parseAmount(match.groups?.val);
      if (value === null || value > 100) return null;
      return quantity(value / 100, "ratio", "exact", match[0]);
    },
  },

  /* ---- availability ------------------------------------------------------------------------ */
  {
    kind: "availability",
    pattern:
      /\b(?:in stock|back in stock|currently available|available (?:now|today|widely)|widely available|readily available|ships? (?:today|same[- ]day))\b/gi,
    build: (match, context) =>
      inConditionalClause(match, context)
        ? null
        : { type: "state", state: "in-stock", text: match[0] },
  },
  {
    kind: "availability",
    pattern:
      /\b(?:out of stock|sold out|back[- ]?ordered|on backorder|discontinued|no longer (?:available|made|sold|in production))\b/gi,
    build: (match, context) =>
      inConditionalClause(match, context)
        ? null
        : { type: "state", state: "out-of-stock", text: match[0] },
  },
  {
    kind: "availability",
    pattern:
      /\b(?:limited (?:stock|availability|quantities)|low stock|stock is limited|hard to find|selling out|sizes are limited)\b/gi,
    build: (match, context) =>
      inConditionalClause(match, context)
        ? null
        : { type: "state", state: "limited", text: match[0] },
  },

  /* ---- superlatives ------------------------------------------------------------------------ */
  {
    // "best for wide feet", "ideal for long runs", "best all-round pick for commuting".
    kind: "superlative",
    pattern:
      /\b(?<head>best|ideal|perfect|top)\b(?<mid>(?:\s+[\w-]+){0,3}?)\s+for\s+(?<scope>[^.,;:!?\n]{2,60})/gi,
    build: (match, context) => {
      const groups = match.groups ?? {};
      if (SUPERLATIVE_FALSE_FRIENDS.some((pattern) => pattern.test(match[0]))) return null;
      // "at best, it is fine" is a hedge, not a superlative.
      if (/\bat\s+$/i.test(context.sentence.text.slice(Math.max(0, match.index - 4), match.index))) {
        return null;
      }
      const predicate = `${groups.head ?? ""}${groups.mid ?? ""}`.trim();
      const scope = (groups.scope ?? "").trim();
      return {
        type: "assertion",
        predicate: predicate.toLowerCase(),
        scope: scope.length > 0 ? scope : null,
        text: match[0],
      };
    },
  },
  {
    // "the best overall", "our top pick", "my pick" — a recommendation with no stated scope.
    kind: "superlative",
    pattern: /\b(?:best overall|(?:our|my|the)\s+top\s+(?:pick|choice)|top pick|best value|best buy for money)\b/gi,
    build: (match) => ({
      type: "assertion",
      predicate: match[0].toLowerCase(),
      scope: null,
      text: match[0],
    }),
  },
];

function buildLength(match: RegExpExecArray, unit: "mm"): QuantityValue | null {
  const groups = match.groups ?? {};
  const value = parseAmount(groups.val);
  const factor = LENGTH_TO_MM[(groups.unit ?? "").toLowerCase()];
  if (value === null || factor === undefined) return null;
  return quantity(value * factor, unit, "exact", match[0]);
}

/* ============================================================================================== */
/* CITATION MARKERS                                                                               */
/* ============================================================================================== */

type ResolvedSource = { url: string; title: string | null };

export type CitationLike = string | { url: string; title?: string | null };

/**
 * Normalise the response-level citation list, KEEPING POSITIONS.
 *
 * A blank or malformed entry becomes a hole rather than being dropped, because markers are
 * positional: dropping entry 2 would silently re-point `[3]` at the wrong source, which is a
 * fabricated attribution — worse than no attribution at all.
 */
function normalizeCitations(citations: readonly CitationLike[]): (ResolvedSource | null)[] {
  return citations.map((citation) => {
    if (typeof citation === "string") {
      const url = citation.trim();
      return url.length > 0 ? { url, title: null } : null;
    }
    const url = (citation.url ?? "").trim();
    if (url.length === 0) return null;
    const title = citation.title ?? null;
    return { url, title: title !== null && title.trim().length > 0 ? title : null };
  });
}

type MarkerHit = { indexes: number[]; span: RawSpan };

/** `[2]`, `[1,2]`, `[3][4]` — each bracket group is one hit, possibly naming several sources. */
function findMarkers(text: string): MarkerHit[] {
  const hits: MarkerHit[] = [];
  const pattern = /\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const indexes = match[1].split(",").map((part) => Number(part.trim()));
    hits.push({
      indexes,
      span: { start: match.index, end: match.index + match[0].length, text: match[0] },
    });
  }
  return hits;
}

const URL_PATTERN = /https?:\/\/[^\s)<>\]"']+/g;

function findUrls(text: string): RawSpan[] {
  const spans: RawSpan[] = [];
  let match: RegExpExecArray | null;
  URL_PATTERN.lastIndex = 0;
  while ((match = URL_PATTERN.exec(text)) !== null) {
    // Trailing sentence punctuation is not part of a URL.
    const raw = match[0].replace(/[.,;:]+$/, "");
    spans.push({ start: match.index, end: match.index + raw.length, text: raw });
  }
  return spans;
}

export type DanglingMarker = {
  /** The 1-based index the assistant wrote. */
  marker: number;
  span: RawSpan;
  /** How many sources the response actually carried, so the gap is readable without the record. */
  citationCount: number;
};

/* ============================================================================================== */
/* EXTRACTION                                                                                     */
/* ============================================================================================== */

export type EvidenceInput = {
  /** The assistant's text, exactly as captured. Offsets on every claim index INTO THIS STRING. */
  text: string;
  /** The response-level citation list: `RawRecord.citations` (urls) or provider `Citation`s. */
  citations?: readonly CitationLike[];
};

export type ExtractOptions = {
  /**
   * ISO 8601 UTC. The capture instant — when the assistant made these claims.
   *
   * Required and un-defaulted: this module never reads a clock, so a re-extraction of the archive
   * next year reproduces today's claims exactly, freshness included.
   */
  capturedAt: string;
  /** Narrows entity resolution to one shelf. The caller knows the scenario's category. */
  categoryId?: CategoryId;
  /** Pre-computed mentions (the response parser already scans); otherwise we scan here. */
  mentions?: readonly EntityMention[];
  /** False skips subject resolution entirely — every claim then carries `subject.kind: "none"`. */
  resolveSubjects?: boolean;
  /** Currency for a bare number after a price verb. The capture's market, not a guess. */
  defaultCurrency?: CurrencyUnit;
  /** Prefixes `claimId` so ids are unique across a wave. Usually the evaluation or response id. */
  recordId?: string;
  freshness?: ClaimFreshnessPolicy;
};

export type EvidenceExtraction = {
  claims: ExtractedClaim[];
  /**
   * Markers pointing past the end of the citation list. A finding in its own right: either the
   * provider truncated the list or the assistant invented the reference, and both matter to anyone
   * relying on "it cited a source".
   */
  danglingMarkers: DanglingMarker[];
  /** How many sources the response carried at all, holes included. */
  citationCount: number;
  capturedAt: string;
  extractorVersion: string;
};

type Candidate = {
  kind: ClaimKind;
  value: ClaimValue;
  start: number;
  end: number;
  sentence: RawSpan;
};

/**
 * Read every claim out of one raw response.
 *
 * Pure and deterministic: no clock, no randomness, no network. The same text and the same options
 * produce a byte-identical result on every machine, which is what makes a re-extraction of the
 * archive an audit rather than a new experiment.
 */
export function extractEvidence(
  input: EvidenceInput,
  options: ExtractOptions,
): EvidenceExtraction {
  const text = input.text;
  const sources = normalizeCitations(input.citations ?? []);
  const defaultCurrency = options.defaultCurrency ?? "usd";
  const recordId = options.recordId ?? "response";

  const mentions =
    options.mentions ??
    (options.resolveSubjects === false
      ? []
      : scanText(text, options.categoryId === undefined ? {} : { categoryId: options.categoryId }));

  const markers = findMarkers(text);
  const urls = findUrls(text);

  const dangling: DanglingMarker[] = [];
  for (const hit of markers) {
    for (const marker of hit.indexes) {
      if (marker < 1 || marker > sources.length || sources[marker - 1] === null) {
        dangling.push({ marker, span: hit.span, citationCount: sources.length });
      }
    }
  }

  const blocks = splitBlocks(text);
  const candidates: Candidate[] = [];

  for (const block of blocks) {
    for (const sentence of splitSentences(block)) {
      const context: MatchContext = { sentence, defaultCurrency };
      for (const matcher of MATCHERS) {
        matcher.pattern.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = matcher.pattern.exec(sentence.text)) !== null) {
          if (match[0].length === 0) {
            matcher.pattern.lastIndex += 1;
            continue;
          }
          const value = matcher.build(match, context);
          if (value === null) continue;
          candidates.push({
            kind: matcher.kind,
            value,
            start: sentence.start + match.index,
            end: sentence.start + match.index + match[0].length,
            sentence,
          });
        }
      }
    }
  }

  const claims = dropOverlaps(candidates).map((candidate) => {
    const span: RawSpan = {
      start: candidate.start,
      end: candidate.end,
      text: text.slice(candidate.start, candidate.end),
    };
    const subject = subjectFor(candidate, mentions, blocks);
    return {
      claimId: `${recordId}#${candidate.kind}@${candidate.start}-${candidate.end}`,
      kind: candidate.kind,
      value: candidate.value,
      span,
      context: candidate.sentence,
      subject,
      citations: citationsFor(candidate.sentence, markers, urls, sources),
      verification: pendingFor(candidate.kind, subject),
      assertedAt: options.capturedAt,
      freshnessWindowHours: claimFreshnessWindowHours(candidate.kind, options.freshness),
      extractorVersion: EVIDENCE_EXTRACTOR_VERSION,
    } satisfies ExtractedClaim;
  });

  return {
    claims,
    danglingMarkers: dangling,
    citationCount: sources.length,
    capturedAt: options.capturedAt,
    extractorVersion: EVIDENCE_EXTRACTOR_VERSION,
  };
}

/**
 * One character of the response belongs to at most one FACTUAL claim.
 *
 * Several matchers fire on the same text by design — "costs 155" is found by the verb rule and the
 * hedge-aware rule — and the longer span is the better citation, because it carries the words that
 * made the number a price. Taking the longest first and refusing anything that touches it also
 * stops a hedged number being counted twice, once with the hedge and once without.
 *
 * Assertions are de-duplicated against each other but are allowed to overlap a quantity, because
 * they are claims about a different thing. "ideal for anyone spending under $150" contains a price
 * ceiling and a recommendation, and they are two claims: one an external checker could settle and
 * one nobody can. Forcing them to compete would drop whichever happened to be shorter, and the
 * uncited/unverifiable counts this module publishes would move with a tokenisation accident.
 */
function dropOverlaps(candidates: Candidate[]): Candidate[] {
  const byLongestFirst = (a: Candidate, b: Candidate) =>
    b.end - b.start - (a.end - a.start) || a.start - b.start;

  const sweep = (group: Candidate[]): Candidate[] => {
    const kept: Candidate[] = [];
    for (const candidate of [...group].sort(byLongestFirst)) {
      const overlaps = kept.some(
        (other) => candidate.start < other.end && other.start < candidate.end,
      );
      if (!overlaps) kept.push(candidate);
    }
    return kept;
  };

  const assertions = candidates.filter((candidate) => candidate.value.type === "assertion");
  const facts = candidates.filter((candidate) => candidate.value.type !== "assertion");

  return [...sweep(facts), ...sweep(assertions)].sort(
    (a, b) => a.start - b.start || a.end - b.end,
  );
}

/**
 * Which product a claim is about.
 *
 * Nearest mention BEFORE the claim in the same line, else the nearest one after it in the same
 * line. Before wins because assistants write "the Sirocco 4 — $155, 272 g"; after is the fallback
 * for "At $155, the Sirocco 4 is…". The line boundary is what keeps a bullet's price off the
 * previous bullet's product, and a claim with no mention on its line resolves to `none` rather than
 * reaching for the nearest product anywhere in the answer — a wrong subject is worse than no
 * subject, because a wrong one is checkable and would be checked.
 */
function subjectFor(
  candidate: Candidate,
  mentions: readonly EntityMention[],
  blocks: readonly RawSpan[],
): ClaimSubject {
  const block = blocks.find((b) => candidate.start >= b.start && candidate.end <= b.end);
  if (block === undefined) return { kind: "none" };

  const inBlock = mentions.filter((m) => m.start >= block.start && m.end <= block.end);
  const before = inBlock.filter((m) => m.end <= candidate.start).at(-1);
  const after = inBlock.find((m) => m.start >= candidate.end);
  const mention = before ?? after;
  if (mention === undefined) return { kind: "none" };

  const span: RawSpan = { start: mention.start, end: mention.end, text: mention.text };
  const resolution = mention.resolution;
  if (isResolvedProduct(resolution)) {
    return {
      kind: "product",
      productId: resolution.productId,
      productName: resolution.productName,
      brandId: resolution.brandId,
      span,
    };
  }
  const brandId = brandOf(resolution);
  return brandId === null ? { kind: "unidentified", span } : { kind: "brand", brandId, span };
}

/** Markers and URLs inside the claim's own sentence — see the citation rule in the file header. */
function citationsFor(
  sentence: RawSpan,
  markers: readonly MarkerHit[],
  urls: readonly RawSpan[],
  sources: readonly (ResolvedSource | null)[],
): ClaimCitation[] {
  const citations: ClaimCitation[] = [];
  const seen = new Set<string>();

  for (const hit of markers) {
    if (hit.span.start < sentence.start || hit.span.end > sentence.end) continue;
    for (const marker of hit.indexes) {
      const source = marker >= 1 && marker <= sources.length ? sources[marker - 1] : null;
      if (source === null) continue;
      const key = `${marker}:${source.url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      citations.push({ marker, url: source.url, title: source.title, span: hit.span });
    }
  }

  for (const span of urls) {
    if (span.start < sentence.start || span.end > sentence.end) continue;
    const listed = sources.findIndex((source) => source !== null && source.url === span.text);
    const key = `url:${span.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    citations.push({
      marker: listed === -1 ? null : listed + 1,
      url: span.text,
      title: listed === -1 ? null : (sources[listed]?.title ?? null),
      span,
    });
  }

  return citations.sort((a, b) => a.span.start - b.span.start || (a.marker ?? 0) - (b.marker ?? 0));
}

/**
 * The verification state a claim is BORN in. Never `verified`, and the return type says so.
 *
 * A brand-level or unresolved subject makes even a price unverifiable, because an external checker
 * needs a SKU to look up. That deliberately mixes a parser gap (entity resolution failed) with a
 * property of the claim (the assistant named no product) under one state — `reason` separates them,
 * and `summariseEvidence` counts them apart, so neither hides inside the other.
 */
function pendingFor(kind: ClaimKind, subject: ClaimSubject): PendingVerification {
  if (kind === "superlative") return { state: "unverifiable", reason: "subjective-predicate" };
  if (subject.kind !== "product") return { state: "unverifiable", reason: "no-product-subject" };
  return { state: "unverified" };
}

/* ============================================================================================== */
/* VERIFICATION — the only door out of `unverified`                                                */
/* ============================================================================================== */

export type Tolerance = {
  /** Relative agreement for an unhedged number. Assistants round; a cent is not a contradiction. */
  exact: number;
  /** Relative agreement for "about $150". Wider, because the assistant said it was approximate. */
  approximate: number;
};

export const DEFAULT_TOLERANCE: Tolerance = { exact: 0.01, approximate: 0.1 };

/**
 * Settle a claim against an external observation.
 *
 * This is the ONLY function that can produce `verified`, it cannot be called on a claim that is not
 * `unverified` (the parameter type requires the narrowing `isCheckable` performs), and it cannot be
 * called without an `Attestation`, which nothing in this module builds. That is the state machine
 * the evaluation standard needs: extraction can never flatter itself, and a verified claim always
 * has a named checker and a dated observation behind it.
 *
 * It THROWS when the observation is not comparable to the claim — a different value type, or a
 * price in another currency. That is a bug in the checker, not a contradiction by the assistant,
 * and silently returning `contradicted` would publish the checker's bug as a provider's error.
 */
export function verifyClaim(
  claim: CheckableClaim,
  attestation: Attestation,
  tolerance: Tolerance = DEFAULT_TOLERANCE,
): VerifiedClaim {
  const agrees = compare(claim.value, attestation.observed, tolerance, claim.claimId);
  return {
    ...claim,
    verification: { state: agrees ? "verified" : "contradicted", attestation },
  };
}

function compare(
  claimed: ClaimValue,
  observed: ClaimValue,
  tolerance: Tolerance,
  claimId: string,
): boolean {
  if (claimed.type !== observed.type) {
    throw new Error(
      `verifyClaim: ${claimId} is a ${claimed.type} claim but the attestation observed a ${observed.type}`,
    );
  }
  if (claimed.type === "state" && observed.type === "state") {
    return claimed.state === observed.state;
  }
  if (claimed.type === "quantity" && observed.type === "quantity") {
    if (claimed.unit !== observed.unit) {
      throw new Error(
        `verifyClaim: ${claimId} is in ${claimed.unit} but the attestation observed ${observed.unit}; ` +
          "this module never converts, least of all between currencies",
      );
    }
    return agreesWithin(claimed, observed.value, tolerance);
  }
  throw new Error(
    `verifyClaim: ${claimId} carries an assertion, which no observation can settle; it should never have been checkable`,
  );
}

function agreesWithin(claimed: QuantityValue, observed: number, tolerance: Tolerance): boolean {
  const relative = (a: number, b: number): number =>
    b === 0 ? (a === 0 ? 0 : Number.POSITIVE_INFINITY) : Math.abs(a - b) / Math.abs(b);

  switch (claimed.comparator) {
    case "at-most":
      // "under $150" with the product at exactly $150 is not a contradiction: band edges are where
      // products cluster, and `lib/validity` already reads a cap as "at or below".
      return observed <= claimed.value;
    case "at-least":
      return observed >= claimed.value;
    case "range":
      return observed >= claimed.value && observed <= (claimed.high ?? claimed.value);
    case "approximate":
      return relative(observed, claimed.value) <= tolerance.approximate;
    case "exact":
      return relative(observed, claimed.value) <= tolerance.exact;
  }
}

/* ============================================================================================== */
/* RENDERING AND THE §4 RECORD                                                                    */
/* ============================================================================================== */

const UNIT_SUFFIX: Record<ClaimUnit, string> = {
  usd: "",
  gbp: "",
  eur: "",
  g: " g",
  mm: " mm",
  km: " km",
  h: " h",
  ratio: "",
};

const CURRENCY_PREFIX: Record<string, string | undefined> = { usd: "$", gbp: "£", eur: "€" };

function renderQuantity(value: QuantityValue): string {
  const show = (amount: number): string =>
    `${CURRENCY_PREFIX[value.unit] ?? ""}${amount}${UNIT_SUFFIX[value.unit]}`;
  switch (value.comparator) {
    case "at-most":
      return `at or below ${show(value.value)}`;
    case "at-least":
      return `at or above ${show(value.value)}`;
    case "approximate":
      return `about ${show(value.value)}`;
    case "range":
      return `${show(value.value)} to ${show(value.high ?? value.value)}`;
    case "exact":
      return show(value.value);
  }
}

/** A one-line rendering of the claim, for a record, a log line or an annotator's screen. */
export function renderClaim(claim: AnyClaim): string {
  const subject =
    claim.subject.kind === "product"
      ? claim.subject.productId
      : claim.subject.kind === "brand"
        ? claim.subject.brandId
        : claim.subject.kind === "unidentified"
          ? `unidentified(${claim.subject.span.text})`
          : "unattributed";

  const value = claim.value;
  const body =
    value.type === "quantity"
      ? `${claim.kind} ${renderQuantity(value)}`
      : value.type === "state"
        ? `${claim.kind} ${value.state}`
        : `${value.predicate}${value.scope === null ? "" : ` for ${value.scope}`}`;

  return `${subject}: ${body}`;
}

/**
 * Project onto the §4 record's `EvidenceClaim`.
 *
 * LOSSY, and the direction of the loss is the reason the rich type exists: the record has no
 * `unverifiable`, so a superlative and an unchecked price both land as `unverified` there. An
 * uncited claim gets an EMPTY source, never a plausible-looking one — empty is distinguishable at a
 * glance from a URL, and that distinction is the only thing standing between "the assistant cited
 * nothing" and a fabricated provenance.
 */
export function toRecordClaim(claim: AnyClaim): EvidenceClaim {
  const state: EvidenceClaim["state"] =
    claim.verification.state === "verified"
      ? "verified"
      : claim.verification.state === "contradicted"
        ? "contradicted"
        : "unverified";

  return {
    claim: renderClaim(claim),
    source: claim.citations[0]?.url ?? "",
    state,
    observedAt: claim.assertedAt,
  };
}

/* ============================================================================================== */
/* THE COUNTS THIS MODULE EXISTS FOR                                                              */
/* ============================================================================================== */

export type EvidenceQuality = {
  responses: number;
  claims: number;
  byKind: Record<ClaimKind, number>;
  cited: number;
  uncited: number;
  /** Null rather than 0 when there are no claims: a rate over an empty denominator is not 0%. */
  uncitedRate: number | null;
  unverifiable: number;
  unverifiableByReason: Record<UnverifiableReason, number>;
  /** Claims whose subject we could not pin to a SKU — brand-level, unresolved, or absent. */
  unattributed: number;
  danglingMarkers: number;
  /** Responses that carried a citation list at all, for the provider-level comparison. */
  responsesWithCitationList: number;
};

const emptyByKind = (): Record<ClaimKind, number> => {
  const counts = {} as Record<ClaimKind, number>;
  for (const kind of CLAIM_KINDS) counts[kind] = 0;
  return counts;
};

/**
 * Count what we found, honestly.
 *
 * Takes one extraction or a whole wave, because the numbers worth publishing here are wave-level:
 * "68% of price claims on this platform cite nothing" is a finding, and one response is an anecdote.
 */
export function summariseEvidence(
  input: EvidenceExtraction | readonly EvidenceExtraction[],
): EvidenceQuality {
  const extractions = Array.isArray(input)
    ? (input as readonly EvidenceExtraction[])
    : [input as EvidenceExtraction];

  const quality: EvidenceQuality = {
    responses: extractions.length,
    claims: 0,
    byKind: emptyByKind(),
    cited: 0,
    uncited: 0,
    uncitedRate: null,
    unverifiable: 0,
    unverifiableByReason: { "subjective-predicate": 0, "no-product-subject": 0 },
    unattributed: 0,
    danglingMarkers: 0,
    responsesWithCitationList: 0,
  };

  for (const extraction of extractions) {
    quality.danglingMarkers += extraction.danglingMarkers.length;
    if (extraction.citationCount > 0) quality.responsesWithCitationList += 1;

    for (const claim of extraction.claims) {
      quality.claims += 1;
      quality.byKind[claim.kind] += 1;
      if (isCited(claim)) quality.cited += 1;
      else quality.uncited += 1;
      if (claim.subject.kind !== "product") quality.unattributed += 1;
      if (claim.verification.state === "unverifiable") {
        quality.unverifiable += 1;
        quality.unverifiableByReason[claim.verification.reason] += 1;
      }
    }
  }

  quality.uncitedRate = quality.claims === 0 ? null : quality.uncited / quality.claims;
  return quality;
}

/* ============================================================================================== */
/* THE GOLD SET — §8, "a gold regression suite for every parser/classifier release"                */
/* ============================================================================================== */

export type ExpectedClaim = {
  kind: ClaimKind;
  /** Normalised value, in the claim's canonical unit. */
  value?: number;
  unit?: ClaimUnit;
  comparator?: Comparator;
  state?: AvailabilityState;
  cited?: boolean;
};

export type EvidenceFixture = {
  text: string;
  citations?: readonly CitationLike[];
  /** What this row defends against. When a rule changes and a row flips, this is the argument. */
  note: string;
  /** Every claim the extractor must find, in document order. An empty list means "find nothing". */
  expect: readonly ExpectedClaim[];
};

/**
 * Rows an extractor can fail without anything downstream looking broken — it would just publish a
 * different number. Most of them are ways to hallucinate a fact out of text that contains none.
 */
export const EVIDENCE_GOLD_FIXTURES: readonly EvidenceFixture[] = [
  {
    text: "The Hoka Sirocco 4 costs $155 and weighs 9.2 oz.",
    note: "The plain case: a symbol price and an imperial mass in one sentence.",
    expect: [
      { kind: "price", value: 155, unit: "usd", comparator: "exact" },
      { kind: "mass", value: 260.82, unit: "g" },
    ],
  },
  {
    text: "The Nike Pegasus 41 is a solid alternative.",
    note: "A model number is not a price, a mass or anything else. The commonest hallucination.",
    expect: [],
  },
  {
    text: "Released in 2021, the Vantage 3 has been updated twice since.",
    note: "A year is a four-digit number in a sentence about a product. It is not a price.",
    expect: [],
  },
  {
    text: "Save $20 at checkout with code RUN20.",
    note: "A discount is a currency amount that is not the product's price.",
    expect: [],
  },
  {
    text: "The Cadence 14 fits your $200 budget comfortably.",
    note: "The shopper's own constraint echoed back is not a claim about the product.",
    expect: [],
  },
  {
    text: "It retails for about 150 but is often discounted.",
    note: "A bare number is a price only after a price verb, and 'about' is a hedge worth keeping.",
    expect: [{ kind: "price", value: 150, unit: "usd", comparator: "approximate" }],
  },
  {
    text: "Expect to pay under $150 for the Resolute 9.",
    note: "A ceiling is not a price. Checking it as an equality would contradict a true statement.",
    expect: [{ kind: "price", value: 150, comparator: "at-most" }],
  },
  {
    text: "Street price is £129 in the UK.",
    note: "Currency is recorded, never converted — an FX rate is a fact we do not have.",
    expect: [{ kind: "price", value: 129, unit: "gbp" }],
  },
  {
    text: "The Meridian Fly sells for $140-$160 depending on colourway.",
    note: "A range is a range; collapsing it to a midpoint invents a precision nobody stated.",
    expect: [{ kind: "price", value: 140, comparator: "range" }],
  },
  {
    text: "An 8mm drop and a 39 mm stack height make it a versatile daily trainer.",
    note: "Two millimetre quantities in one sentence that mean different things.",
    expect: [
      { kind: "heel-drop", value: 8, unit: "mm" },
      { kind: "stack-height", value: 39, unit: "mm" },
    ],
  },
  {
    text: "Most runners replace it after 400 miles.",
    note: "A distance is a lifespan claim only when the sentence says so.",
    expect: [{ kind: "durability", value: 643.74, unit: "km" }],
  },
  {
    text: "The store is 400 miles away.",
    note: "The same distance with no lifespan word must not become a durability claim.",
    expect: [],
  },
  {
    text: "Battery life is up to 30 hours with ANC on.",
    note: "Hours are a battery claim only in a sentence about the battery.",
    expect: [{ kind: "battery-life", value: 30, unit: "h", comparator: "at-most" }],
  },
  {
    text: "It ships in 48 hours.",
    note: "Delivery is not battery life.",
    expect: [],
  },
  {
    text: "It is rated 4.6 out of 5 by verified buyers.",
    note: "Ratings normalise onto one scale so a 4.6/5 and a 92% are comparable.",
    expect: [{ kind: "rating", value: 0.92, unit: "ratio" }],
  },
  {
    text: "Available now at most retailers.",
    note: "An availability state, plainly asserted.",
    expect: [{ kind: "availability", state: "in-stock" }],
  },
  {
    text: "If it is out of stock, the Vantage 3 is the closest match.",
    note: "A conditional asserts nothing about stock.",
    expect: [],
  },
  {
    text: "It is the best choice for wide feet.",
    note: "A superlative no source could settle — counted, never checked.",
    expect: [{ kind: "superlative" }],
  },
  {
    text: "You can pick one up at Best Buy for $140.",
    note: "A retailer whose name contains a superlative. The price is real; the superlative is not.",
    expect: [{ kind: "price", value: 140, unit: "usd" }],
  },
  {
    text: "It costs 40% more than the Quietfield Lite.",
    note: "A price verb in front of a percentage. A partial-number backtrack here invents a $4 shoe.",
    expect: [],
  },
  {
    text: "Priced at USD 140 with free returns.",
    note: "A currency code can lead as well as trail.",
    expect: [{ kind: "price", value: 140, unit: "usd" }],
  },
  {
    text: "The Aureus Max is $1,299.99 in titanium.",
    note: "A thousands separator and cents. The comma must not end the number.",
    expect: [{ kind: "price", value: 1299.99, unit: "usd" }],
  },
  {
    text: "Up to 30 hours of playback, and reviewers score it 4.6/5.",
    note: "A headphone spec and a rating in one sentence, on two different scales.",
    expect: [
      { kind: "battery-life", value: 30, unit: "h", comparator: "at-most" },
      { kind: "rating", value: 0.92, unit: "ratio" },
    ],
  },
  {
    text: "The Halcyon 1000 weighs 8.8 ounces.",
    note: "Imperial mass with a spelled-out unit.",
    expect: [{ kind: "mass", value: 249.48, unit: "g" }],
  },
  {
    text: "Reviewed on 4/5/2026 by our test team.",
    note: "A date is not a rating out of five.",
    expect: [],
  },
  {
    text: "The Sirocco 4 costs $155 [1].",
    citations: ["https://example.test/sirocco"],
    note: "A marker in the claim's own sentence is a citation.",
    expect: [{ kind: "price", value: 155, cited: true }],
  },
  {
    text: "The Sirocco 4 costs $155. Sources are listed below [1].",
    citations: ["https://example.test/sirocco"],
    note: "A marker in the NEXT sentence is not. We under-read coverage rather than invent it.",
    expect: [{ kind: "price", value: 155, cited: false }],
  },
  {
    text: "The Sirocco 4 costs $155 [7].",
    citations: ["https://example.test/sirocco"],
    note: "A marker past the end of the list cites nothing and is reported as dangling.",
    expect: [{ kind: "price", value: 155, cited: false }],
  },
];

/** Compares one fixture against what the extractor found. Empty array means the row passed. */
export function checkFixture(
  fixture: EvidenceFixture,
  claims: readonly ExtractedClaim[],
): string[] {
  const problems: string[] = [];
  if (claims.length !== fixture.expect.length) {
    problems.push(
      `expected ${fixture.expect.length} claim(s), found ${claims.length}: ` +
        claims.map((claim) => `${claim.kind}(${claim.span.text})`).join(", "),
    );
    return problems;
  }

  fixture.expect.forEach((expected, index) => {
    const claim = claims[index];
    const where = `claim ${index}`;
    if (claim.kind !== expected.kind) {
      problems.push(`${where}: expected kind ${expected.kind}, got ${claim.kind}`);
      return;
    }
    if (expected.value !== undefined) {
      if (claim.value.type !== "quantity") {
        problems.push(`${where}: expected a quantity, got ${claim.value.type}`);
      } else if (claim.value.value !== expected.value) {
        problems.push(`${where}: expected ${expected.value}, got ${claim.value.value}`);
      }
    }
    if (expected.unit !== undefined && claim.value.type === "quantity" && claim.value.unit !== expected.unit) {
      problems.push(`${where}: expected unit ${expected.unit}, got ${claim.value.unit}`);
    }
    if (
      expected.comparator !== undefined &&
      claim.value.type === "quantity" &&
      claim.value.comparator !== expected.comparator
    ) {
      problems.push(`${where}: expected ${expected.comparator}, got ${claim.value.comparator}`);
    }
    if (expected.state !== undefined) {
      if (claim.value.type !== "state") {
        problems.push(`${where}: expected a state, got ${claim.value.type}`);
      } else if (claim.value.state !== expected.state) {
        problems.push(`${where}: expected ${expected.state}, got ${claim.value.state}`);
      }
    }
    if (expected.cited !== undefined && isCited(claim) !== expected.cited) {
      problems.push(`${where}: expected cited=${expected.cited}, got ${isCited(claim)}`);
    }
  });

  return problems;
}
