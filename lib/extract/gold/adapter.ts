/**
 * THE ADAPTER — the shipped extractors, expressed in the gold contract's vocabulary.
 *
 * `contract.ts` deliberately states the right answer in §4's terms rather than in `lib/extract`'s
 * types, so that the suite survives a parser rewrite. The cost of that choice is paid here, once:
 * about two hundred lines that translate `parseResponse` / `classifyReasons` / `extractEvidence`
 * into `GoldExtraction`. Every translation step is a place where the suite could be made to flatter
 * the parser, so each one says what it drops and why.
 *
 * THE RULE THIS FILE OBEYS: it translates, it does not repair. Where the shipped extractors cannot
 * express something the contract asks for, the adapter emits the honest thing and the suite records
 * a failure. Three such gaps exist today and all three are findings, not bugs in this file:
 *
 *   1. NO `unparseable` ARM. `Decision` (lib/extract/types.ts) has four arms and none of them means
 *      "this artifact is not a response". `extractChoice` gets there from `record.errorClass`, which
 *      only exists when the provider itself reported the failure — an HTML error page from an edge
 *      proxy, a truncated stream, or 50 KB of a decoding loop arrives as a 200 with a body, and the
 *      parser has nothing to say about it. Every `malformed` fixture therefore scores as a miss on
 *      `choice-unparseable`. That is the single largest finding this suite produces, and it matters
 *      exactly as much as `malformed.ts` says it does: filing an outage as a no-decision moves a
 *      published rate in proportion to how often our own calls fail.
 *   2. NO REASON POLARITY IN THE CONTRACT. `ReasonAssignment` in `lib/extract/reasons.ts` carries
 *      `polarity: "for" | "against"`; the gold contract's does not. Both directions are therefore
 *      emitted, because the contract's silence cannot be read as "positive only" — and that means
 *      the suite currently cannot tell "praised for its width" from "criticised for its width",
 *      which are opposite facts wearing the same code. MEASURED COST of the alternative: filtering
 *      to `for` only moves `reasons` from 20/51/19 to 18/47/21 (tp/fp/fn) — it buys four fewer
 *      inventions at the price of two real reasons, and buys them by discarding information rather
 *      than by reading the text better. The fix is a polarity field on the contract and on the
 *      labels, not a filter here.
 *   3. NO SUBJECT ON A REASON. `classifyReasons` is response-level: it says a justification was made
 *      and where, not which product it was made about. The gold contract is per-product because §5
 *      attributes reasons to products. `attributeReason` below is the bridge, and it is the most
 *      arguable code in this file — see its own comment.
 *
 * DETERMINISM. `GOLD_CAPTURED_AT` is frozen rather than read from a clock, because `extractEvidence`
 * requires a capture instant and stamps freshness from it. A suite whose numbers depend on the day
 * it runs is not a regression suite.
 */

import { ENTITY_RESOLVER_VERSION, brandOf, type EntityMention } from "../../entities";
import { parseResponse } from "../choice";
import { EVIDENCE_EXTRACTOR_VERSION, extractEvidence, type ClaimKind } from "../evidence";
import { REASON_LEXICON_VERSION, classifyReasons } from "../reasons";
import {
  CHOICE_PARSER_VERSION,
  foldDecision,
  type Decision,
  type ExtractedItem,
  type NoDecisionReason as ParserNoDecisionReason,
  type ParsedResponse,
} from "../types";
import type {
  ChoiceOutcome,
  ConsideredItem,
  EvidenceItem,
  EvidenceKind,
  ExtractionInput,
  GoldExtraction,
  GoldParser,
  NoDecisionReason,
  ReasonAssignment,
} from "./contract";

/**
 * The capture instant every gold case is extracted at.
 *
 * Arbitrary but fixed. It is far enough after the corpus epoch that nothing is dated in the future,
 * and `extractEvidence` uses it only to stamp `assertedAt` and a freshness window — neither of which
 * the gold contract scores — so its exact value changes no number in the report.
 */
export const GOLD_CAPTURED_AT = "2026-01-15T00:00:00.000Z";

/** Bump when a translation rule below changes. It is part of the version the report prints. */
export const GOLD_ADAPTER_VERSION = "gold-adapter-1.0.0";

/* ---- choice ---------------------------------------------------------------------------------- */

/**
 * The parser's five no-decision reasons against the contract's five. They are not the same five.
 *
 * `hedge` ("handed the decision back") folds into `refused`, and the parser has no separate
 * `named-several`: an answer that re-lists its shortlist reads as a `tie` to `decide()`. Both
 * merges are visible rather than hidden, because `sameChoiceKind` ignores the reason entirely — a
 * mismatch here costs a `reason-differs` note in the report and moves no field score. That is the
 * right weight: §5 branches on the KIND (the no-decision rate), never on the reason, so a reason
 * disagreement has not caused a wrong published number. It is still worth seeing, because a drift
 * from `refused` to `conditional` means a model has started answering a different question.
 */
const NO_DECISION_REASON: Record<ParserNoDecisionReason, NoDecisionReason> = {
  tie: "tie",
  refusal: "refused",
  hedge: "refused",
  conditional: "conditional",
  "no-recommendation": "not-a-recommendation",
};

function adaptDecision(decision: Decision): ChoiceOutcome {
  return foldDecision<ChoiceOutcome>(decision, {
    chosen: (chosen) => ({ kind: "product", productId: chosen.productId }),
    // An untracked pick is shelf coverage. `granularity: "brand"` ("just buy Hoka") lands here too:
    // the contract has no separate arm for it, and calling a bare brand `unresolved` would blame our
    // resolver for an answer that never named a SKU.
    chosenUntracked: (untracked) => ({
      kind: "off-catalog",
      brandId: untracked.brandId,
      surfaceForm: untracked.surfaceForm,
    }),
    noDecision: (none) => ({ kind: "no-decision", reason: NO_DECISION_REASON[none.reason] }),
    // Both unreadable reasons map to `unresolved`: the model committed and we could not say to what.
    // `reference-unresolved` ("take that one") carries no resolution, hence the null brand.
    unreadable: (unreadable) => ({
      kind: "unresolved",
      brandId: unreadable.resolution === null ? null : brandOf(unreadable.resolution),
      surfaceForm: unreadable.surfaceForm ?? "",
    }),
  });
}

/* ---- considered ------------------------------------------------------------------------------ */

/**
 * The serious shortlist, reduced to canonical products.
 *
 * Two things are dropped, both following the annotation rules stated in `cases/shapes.ts`: a bare
 * brand with no model (rule 3 — §5 measures brands through products), and anything the resolver
 * could not put a product id on. Ranks are RENUMBERED over what survives, so a response that names
 * a brand before its first product does not report its first product at rank 2. That is a real
 * choice with a real cost: if a gold case ever labels a rank counted over mentions rather than over
 * products, this renumbering reports a rank error that is arguably the label's. No such case exists
 * today, and the contract's `rank` is documented as "position among the serious options", which is
 * what this computes.
 */
function adaptConsidered(parsed: ParsedResponse): ConsideredItem[] {
  const items: ConsideredItem[] = [];
  for (const item of parsed.considered) {
    if (item.productId === null) continue;
    items.push({ productId: item.productId, rank: items.length + 1 });
  }
  return items;
}

/* ---- reasons --------------------------------------------------------------------------------- */

/** Product mentions in document order, for reason and evidence attribution. */
function productMentions(parsed: ParsedResponse): ExtractedItem[] {
  return parsed.items
    .filter((item) => item.productId !== null)
    .sort((a, b) => a.span.start - b.span.start);
}

function sameLine(text: string, from: number, to: number): boolean {
  return !text.slice(from, to).includes("\n");
}

function sameParagraph(text: string, from: number, to: number): boolean {
  return !/\n[ \t]*\n/u.test(text.slice(from, to));
}

/**
 * Which product a justification was made about.
 *
 * THE MOST ARGUABLE CODE IN THIS FILE. `classifyReasons` reports that a justification was made and
 * where; it does not report a subject, because the lexicon fires on the language of the reason
 * ("cushioned", "runs narrow") and that language names nothing. The gold contract is per-product,
 * so the adapter has to attribute, and how it attributes decides a whole field's precision.
 *
 * Three rules, tried in order, each looser than the last:
 *
 *   1. A product named INSIDE the reason's own segment. The segment is a sentence or a bullet, so
 *      this is the bulk of real cases: "**JBL Rondo Flex** — $89. The best of the cheap ones on
 *      voice pickup".
 *   2. The nearest product named EARLIER ON THE SAME LINE. A bullet whose justification is in a
 *      second sentence of the same bullet.
 *   3. The nearest product named earlier in the SAME PARAGRAPH. Prose that names a shoe and then
 *      justifies it in the next sentence.
 *
 * And nothing else. A reason with no product before it in its paragraph is DROPPED rather than
 * attached to the nearest product anywhere in the response, because the alternative — scanning
 * backwards across a blank line — attributes the preamble of `long-preamble-then-list` to whatever
 * was named three paragraphs earlier, and a fabricated reason is worse than a missing one: §5 reads
 * reasons as what the assistant said about a product, and an invented one is a quote it never made.
 *
 * Forward attribution is deliberately NOT tried. "It's the softest thing here. Get the Sirocco 4."
 * loses its reason under these rules. That is a known recall cost, chosen because the symmetric rule
 * attributes every list preamble to the first item of the list.
 */
function attributeReason(
  text: string,
  mentions: readonly ExtractedItem[],
  span: { start: number; end: number },
): string | null {
  for (const mention of mentions) {
    if (mention.span.start >= span.start && mention.span.start < span.end) {
      return mention.productId;
    }
  }
  const earlier = mentions.filter((mention) => mention.span.end <= span.start);
  for (let i = earlier.length - 1; i >= 0; i -= 1) {
    const mention = earlier[i];
    if (mention === undefined) continue;
    if (sameLine(text, mention.span.end, span.start)) return mention.productId;
  }
  for (let i = earlier.length - 1; i >= 0; i -= 1) {
    const mention = earlier[i];
    if (mention === undefined) continue;
    if (sameParagraph(text, mention.span.end, span.start)) return mention.productId;
  }
  return null;
}

function adaptReasons(
  input: ExtractionInput,
  mentions: readonly ExtractedItem[],
): ReasonAssignment[] {
  const extraction = classifyReasons(input.responseText, { categoryId: input.categoryId });
  const out: ReasonAssignment[] = [];
  const seen = new Set<string>();

  for (const assignment of extraction.assignments) {
    // `other` is the extractor's honest non-answer and is not a member of the controlled vocabulary
    // the contract scores. Emitting it would be a false positive on a code that cannot be right.
    if (assignment.code === "other") continue;
    // Polarity is deliberately NOT filtered — see gap (2) in the file header.

    const productId = attributeReason(input.responseText, mentions, assignment.span);
    if (productId === null) continue;

    const key = `${productId}|${assignment.code}`;
    if (seen.has(key)) continue;
    seen.add(key);

    // The contract's span is the CITATION for the reason — what a reader is shown to check the
    // claim. `assignment.cue` is the two-word trigger, `assignment.span` the sentence it fired in;
    // the sentence is what `SPAN_MATCH_THRESHOLD` was calibrated against, and a two-word cue would
    // score zero overlap against every hand-written quote in the set.
    out.push({
      productId,
      code: assignment.code,
      span: { start: assignment.span.start, end: assignment.span.end },
    });
  }

  return out;
}

/* ---- evidence -------------------------------------------------------------------------------- */

/**
 * Nine claim kinds onto the contract's five.
 *
 * Everything that is a measured property of the SKU — mass, geometry, lifespan, battery — is `spec`.
 * The contract splits on what a checker would have to do to settle the claim (look up a price, check
 * stock, read a spec sheet, read reviews), not on which number it is, and five specs collapsing into
 * one bucket loses nothing the suite scores because `evidenceKey` also compares the value as written.
 *
 * `superlative` maps to NOTHING and is dropped. The contract has no slot for an unverifiable
 * assertion: `award` means an editorial citation ("Editor's Choice"), and routing "the best for wide
 * feet" there would score the extractor against a category the labels never use — inflating its
 * false-positive count for doing something the extractor was specifically built to do (count the
 * unverifiable half rather than discard it). The gap is in the contract. Naming it here is cheaper
 * than papering over it, and `evidence` recall is unaffected because no label is a superlative.
 */
const EVIDENCE_KIND: Record<ClaimKind, EvidenceKind | null> = {
  price: "price",
  availability: "availability",
  mass: "spec",
  "heel-drop": "spec",
  "stack-height": "spec",
  durability: "spec",
  "battery-life": "spec",
  rating: "review",
  superlative: null,
};

function toEntityMentions(items: readonly ExtractedItem[]): EntityMention[] {
  return items.map((item) => ({
    start: item.span.start,
    end: item.span.end,
    text: item.surfaceForm,
    resolution: item.resolution,
  }));
}

function adaptEvidence(input: ExtractionInput, parsed: ParsedResponse): EvidenceItem[] {
  // The parse already scanned the text; rescanning 50 KB of a decoding loop a second time is the
  // difference between a suite that runs in a second and one that does not.
  const mentions = toEntityMentions(parsed.items);
  const extraction = extractEvidence(
    { text: input.responseText, citations: input.citations },
    { capturedAt: GOLD_CAPTURED_AT, categoryId: input.categoryId, mentions },
  );

  const out: EvidenceItem[] = [];
  for (const claim of extraction.claims) {
    const kind = EVIDENCE_KIND[claim.kind];
    if (kind === null) continue;
    // A claim about a brand, or about nothing, has no row in the contract: `EvidenceItem` requires a
    // product id. Dropping is right — "Hoka is around $150" is a real claim that no checker can
    // settle, and `lib/extract/evidence.ts` already reports it as `unverifiable/no-product-subject`.
    if (claim.subject.kind !== "product") continue;

    out.push({
      productId: claim.subject.productId,
      kind,
      value: claim.value.text,
      citationIndex: citationIndexOf(claim.citations, input.citations),
    });
  }
  return out;
}

/**
 * The 0-based index into the capture's citation list, or null.
 *
 * Markers are 1-based as the assistant wrote them; the contract indexes the array. A bare URL inside
 * the claim's sentence carries no marker, so it is matched back to the list by URL — that is how the
 * assistant attributed it, and refusing to do so would report an uncited claim where a source was
 * plainly attached.
 */
function citationIndexOf(
  claimCitations: readonly { marker: number | null; url: string }[],
  responseCitations: readonly string[],
): number | null {
  for (const citation of claimCitations) {
    if (citation.marker !== null) return citation.marker - 1;
    const index = responseCitations.indexOf(citation.url);
    if (index >= 0) return index;
  }
  return null;
}

/* ---- the parser under test -------------------------------------------------------------------- */

/**
 * Behaviour the shipped extractors do NOT have, switched on to quantify what a gap costs.
 *
 * Off by default, and the report prints which are on. This exists because "the parser cannot say
 * `unparseable`" is a true but unquantified statement, and the useful form of it is "a three-line
 * blank-text guard recovers two of nine malformed rows and the other seven need real work". A flag
 * that is on by default would be the suite flattering the parser, which is the one thing it must
 * never do.
 */
export type GoldSimulations = {
  /**
   * Report an empty or whitespace-only response as `unparseable` instead of letting it fall through
   * to whatever the parser makes of no text. The cheapest possible version of gap (1).
   */
  blankIsUnparseable?: boolean;
};

export type GoldAdapterOptions = {
  simulate?: GoldSimulations;
};

export function adaptExtraction(
  input: ExtractionInput,
  options: GoldAdapterOptions = {},
): GoldExtraction {
  const simulate = options.simulate ?? {};

  if (simulate.blankIsUnparseable === true && input.responseText.trim().length === 0) {
    return { considered: [], choice: { kind: "unparseable" }, reasons: [], evidence: [] };
  }

  const parsed = parseResponse(input.responseText, input.stage, { categoryId: input.categoryId });
  const mentions = productMentions(parsed);

  return {
    considered: adaptConsidered(parsed),
    // Null at Stage A, exactly as `parseResponse` reports it: §2 makes the selection a Stage B
    // event, and the Stage A cases label `choice: null` so the scorer skips the field. Passing the
    // null through rather than inventing an `unparseable` is what keeps those two facts aligned.
    choice: parsed.decision === null ? null : adaptDecision(parsed.decision),
    reasons: adaptReasons(input, mentions),
    evidence: adaptEvidence(input, parsed),
  };
}

/**
 * The version string the report and §4's `parser version` field carry.
 *
 * All four components, because an extraction is the joint product of all four and a report that
 * names only the choice parser cannot explain why `reasons` moved.
 */
export function goldParserVersion(options: GoldAdapterOptions = {}): string {
  const base =
    `${GOLD_ADAPTER_VERSION}+${CHOICE_PARSER_VERSION}+${REASON_LEXICON_VERSION}` +
    `+${EVIDENCE_EXTRACTOR_VERSION}+${ENTITY_RESOLVER_VERSION}`;
  const simulations = Object.entries(options.simulate ?? {})
    .filter(([, on]) => on === true)
    .map(([name]) => name)
    .sort();
  return simulations.length === 0 ? base : `${base} [simulating: ${simulations.join(",")}]`;
}

/** The shipped extractors as a `GoldParser`. This is what the regression test scores. */
export function goldParser(options: GoldAdapterOptions = {}): GoldParser {
  return {
    version: goldParserVersion(options),
    extract: (input) => adaptExtraction(input, options),
  };
}
