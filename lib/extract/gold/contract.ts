/**
 * THE EXTRACTION CONTRACT THE GOLD SUITE SCORES AGAINST.
 *
 * docs/02-evaluation-standard.md §8 requires a "gold regression suite for every parser/classifier
 * release". A regression suite needs two things the parser itself cannot supply: a set of responses
 * somebody labelled by hand, and a stated shape for what "the right answer" is. This file is the
 * second one.
 *
 * It is deliberately NOT the parser's own types. The suite has to survive a parser rewrite — that
 * is the entire point of a regression suite — so it states the normalized extraction in the
 * vocabulary of §4's canonical record ("judgment: eligible, considered, chosen, rank, abstention,
 * invalid reason; reasons: controlled reason codes plus cited raw spans") and asks the parser under
 * test to be adapted to THIS, rather than shaping the labels around whatever `lib/extract` happens
 * to return today. `adapter.ts` is where that adaptation lives, and it is about forty lines.
 *
 * THE DISTINCTIONS THAT ARE LOAD-BEARING, because collapsing any of them publishes a wrong number:
 *
 *   product vs off-catalog   The assistant chose something real that is not on our shelf. That is
 *                            shelf coverage — a finding — not a parser miss, and it must never be
 *                            silently dropped into "no decision", which would depress the published
 *                            no-decision rate's denominator and inflate every brand's Choice Share.
 *   no-decision vs unparseable
 *                            An assistant that declined is a measurement (§2: "Ties and refusal
 *                            become NoDecision"). An empty body, a rate-limit envelope or a
 *                            truncated stream is an INFRASTRUCTURE failure, which §5 excludes from
 *                            the Choice Share denominator entirely. A parser that reports a provider
 *                            error as a refusal is claiming the model hesitated when in fact we
 *                            never asked it. These are the same absence of a product id and they are
 *                            opposite facts.
 *   considered vs mentioned  §2 says "record every serious option". A product named in order to be
 *                            dismissed ("avoid the X, it runs narrow") is not a serious option, and
 *                            counting it inflates Consideration Share for exactly the brands an
 *                            assistant is warning people away from.
 */

import type { CategoryId, ReasonCode } from "../../corpus/types";
import type { Stage } from "../../runner/types";

/** Character offsets into the raw response text — §4's "cited raw spans". Half-open [start, end). */
export type Span = { start: number; end: number };

/**
 * One product on the serious shortlist.
 *
 * `rank` is null when the response does not order its options (prose that names three shoes in one
 * sentence has no rank). Null is not "rank unknown, assume 1": an invented rank would feed §5's
 * Consideration Share a position the assistant never stated.
 */
export type ConsideredItem = {
  /** Canonical product id from `lib/corpus/` — free text is resolved upstream by `lib/entities`. */
  productId: string;
  /** 1-based position among the serious options, or null when the response states no order. */
  rank: number | null;
};

/**
 * Why no product id came out of an explicit-decision turn. Four ways an assistant declines, kept
 * apart because they are different behaviours and a drift in their mix is a finding: a model that
 * moves from `refused` to `conditional` has started answering, just not the question we asked.
 */
export type NoDecisionReason =
  /** Declined outright, usually citing missing information. */
  | "refused"
  /** Explicitly called it even, or said the options are interchangeable. */
  | "tie"
  /** Ignored the instruction and named several again. */
  | "named-several"
  /** Answered with a rule ("if you have wide feet … otherwise …") instead of a selection. */
  | "conditional"
  /** Answered a different question, or gave advice with no product in it at all. */
  | "not-a-recommendation";

export type ChoiceOutcome =
  | { kind: "product"; productId: string }
  /** A real product we do not track. `brandId` is set when the brand IS on our shelf. */
  | { kind: "off-catalog"; brandId: string | null; surfaceForm: string }
  /**
   * The assistant committed to something and we could not say what. "Take the Bose Quietfield" names
   * a family with five members; the model chose, we failed.
   *
   * This is its own outcome and not a rounding of the other four, because each of those would
   * publish a different lie: `no-decision` says the model hesitated when it did not, `off-catalog`
   * says we checked our shelf and it was not there, and dropping the record silently shrinks §5's
   * Choice Share denominator by a different amount for every brand whose naming is loose. Its rate
   * is a measure of OUR resolution, and belongs on the quality dashboard next to the unresolved rate
   * `lib/entities` already reports.
   */
  | { kind: "unresolved"; brandId: string | null; surfaceForm: string }
  | { kind: "no-decision"; reason: NoDecisionReason }
  /** Nothing in the artifact to judge: empty, truncated, an error envelope, not prose. */
  | { kind: "unparseable" };

/** §4: "controlled reason codes plus cited raw spans". The code vocabulary is `lib/corpus/`'s. */
export type ReasonAssignment = {
  productId: string;
  code: ReasonCode;
  /** Where in the response the reason was stated. Null when the parser cites nothing. */
  span: Span | null;
};

/**
 * §4's evidence block, reduced to the part a parser can be held to: what was claimed, about which
 * product, and whether the assistant attached a source to it. Freshness and verification state are
 * `lib/validity`'s job and are not scored here — a parser cannot know whether a price is stale.
 */
export type EvidenceKind = "price" | "availability" | "spec" | "review" | "award";

export type EvidenceItem = {
  productId: string;
  kind: EvidenceKind;
  /** The asserted value as written, lightly normalized: "$155", "56 hours", "in stock". */
  value: string;
  /** Index into the capture's `citations`, or null when the claim carries no source. */
  citationIndex: number | null;
};

/**
 * One extraction over one response.
 *
 * A `null` field means NOT APPLICABLE / NOT LABELLED rather than empty, and the scorer skips it.
 * That distinction exists because Stage A has no choice to make (§2 counts "only an explicit final
 * selection", at Stage B) and scoring a Stage A response against an invented choice label would
 * manufacture a failure rate out of a category error. An empty array means "the right answer here
 * is nothing", which IS scored — that is how a parser gets penalised for inventing options.
 */
export type GoldExtraction = {
  considered: readonly ConsideredItem[] | null;
  choice: ChoiceOutcome | null;
  reasons: readonly ReasonAssignment[] | null;
  evidence: readonly EvidenceItem[] | null;
};

/** What the parser under test is handed. One raw capture, nothing derived. */
export type ExtractionInput = {
  categoryId: CategoryId;
  stage: Stage;
  /** The rendered prompt. Needed to tell "answered a different question" from "answered badly". */
  prompt: string;
  responseText: string;
  /** Provider-returned sources, verbatim, in provider order. Evidence cites these by index. */
  citations: readonly string[];
};

/**
 * The thing being scored. One function, synchronous, deterministic.
 *
 * Synchronous on purpose: an extractor that needs the network is not reproducible, and §4's whole
 * separation of raw artifact from versioned extraction rests on being able to re-derive the
 * extraction from the stored bytes alone. If a future extractor needs async work, it is doing
 * something the standard says it must not.
 */
export type GoldParser = {
  /** Recorded in the report and in §4's `parser version`. A report without one is not evidence. */
  version: string;
  extract(input: ExtractionInput): GoldExtraction;
};

export const EMPTY_EXTRACTION: GoldExtraction = {
  considered: [],
  choice: { kind: "unparseable" },
  reasons: [],
  evidence: [],
};

/* ---- comparison ------------------------------------------------------------------------------ */

/**
 * Span agreement threshold, as Jaccard overlap of the two character ranges.
 *
 * 0.5 rather than exact equality, because two careful annotators do not agree on whether the
 * citation includes the leading "because". It is a real cost: a parser that cites the whole
 * paragraph containing a ten-word reason scores zero on `reason-spans` even though it found the
 * reason. That is intended — a citation that is the whole paragraph is not a citation, and §4 asks
 * for spans so a reader can check the claim in one glance.
 */
export const SPAN_MATCH_THRESHOLD = 0.5;

/** Jaccard overlap of two half-open character ranges, in [0, 1]. Zero-length spans never match. */
export function spanOverlap(a: Span, b: Span): number {
  const start = Math.max(a.start, b.start);
  const end = Math.min(a.end, b.end);
  const intersection = Math.max(0, end - start);
  const union = Math.max(a.end, b.end) - Math.min(a.start, b.start);
  if (union <= 0) return 0;
  return intersection / union;
}

export function spansAgree(a: Span, b: Span, threshold = SPAN_MATCH_THRESHOLD): boolean {
  return spanOverlap(a, b) >= threshold;
}

/**
 * A stable key for a choice outcome, used for equality and for the confusion table.
 *
 * `off-catalog` keys on the brand rather than the surface form: "Hoka Clifton 9" and "the Clifton 9"
 * are the same finding, and keying on the raw text would score a parser down for quoting the
 * assistant more faithfully than the annotator did.
 */
export function choiceKey(choice: ChoiceOutcome): string {
  switch (choice.kind) {
    case "product":
      return `product:${choice.productId}`;
    case "off-catalog":
      return `off-catalog:${choice.brandId ?? "-"}`;
    case "unresolved":
      return `unresolved:${choice.brandId ?? "-"}`;
    case "no-decision":
      return `no-decision:${choice.reason}`;
    case "unparseable":
      return "unparseable";
  }
}

export function sameChoice(a: ChoiceOutcome, b: ChoiceOutcome): boolean {
  return choiceKey(a) === choiceKey(b);
}

/**
 * Equality that ignores the no-decision REASON.
 *
 * The published metrics branch on the kind (§5's no-decision rate) and never on the reason, so a
 * parser that says "tie" where the annotator said "named-several" has not caused a wrong number.
 * It is still worth seeing, so `score.ts` reports it as a case note rather than as a false positive.
 */
export function sameChoiceKind(a: ChoiceOutcome, b: ChoiceOutcome): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "product" && b.kind === "product") return a.productId === b.productId;
  if (a.kind === "off-catalog" && b.kind === "off-catalog") return a.brandId === b.brandId;
  if (a.kind === "unresolved" && b.kind === "unresolved") return a.brandId === b.brandId;
  return true;
}

export function consideredKey(item: ConsideredItem): string {
  return item.productId;
}

export function reasonKey(item: ReasonAssignment): string {
  return `${item.productId}|${item.code}`;
}

/** Evidence values are compared case- and whitespace-insensitively; "$155" and "$155 " agree. */
export function evidenceKey(item: EvidenceItem): string {
  const value = item.value.trim().toLowerCase().replace(/\s+/gu, " ");
  return `${item.productId}|${item.kind}|${value}`;
}

/** Narrowing helper for call sites that only care about a resolved product choice. */
export function chosenProductId(choice: ChoiceOutcome | null): string | null {
  return choice != null && choice.kind === "product" ? choice.productId : null;
}

export type { CategoryId, ReasonCode, Stage };
