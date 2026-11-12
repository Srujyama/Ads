/**
 * THE EXTRACTION CONTRACT — what a raw response is turned into.
 *
 * docs/02-evaluation-standard.md §4 separates the raw artifact from the extraction that reads it:
 * raw artifacts are append-only, and "corrections create a new extraction version and preserve the
 * original". So nothing here is ever written back onto a capture. An extraction is a *reading* of a
 * capture, stamped with the parser version that produced it, and two readings of the same bytes
 * under different parser versions are two different objects that must never be pooled.
 *
 * THE SHAPE OF THE JUDGEMENT, AND WHY IT HAS FOUR ARMS INSTEAD OF TWO.
 *
 * §2 says Stage B counts "only an explicit final selection. Ties and refusal become `NoDecision`."
 * The obvious encoding is `chosenProductId: string | null`. It is wrong in the same way a boolean
 * validity flag is wrong (see lib/validity/types.ts): `null` would silently merge four situations
 * that have different denominators in §5 and different remedies in §8.
 *
 *   chosen            an explicit selection, resolved to a product on our shelf.
 *   chosen-untracked  an explicit selection of something real that we do not track — a competitor
 *                     SKU, or a brand named with no model. The assistant DID decide. This belongs
 *                     in the explicit-choice denominator of Constraint Accuracy and in brand-level
 *                     share; it is a shelf-coverage finding, not a parser failure.
 *   no-decision       the assistant declined: a tie, a refusal, a deferral, a conditional fork, or
 *                     an answer that never made a selection at all. §5's no-decision rate.
 *   unreadable        the assistant decided and WE could not read it — an ambiguous designation, or
 *                     a reference ("that one") we refuse to resolve. This is parser quality, not
 *                     model behaviour, and pooling it into no-decision would book our own failure
 *                     as a finding about the provider. §8's gold regression suite exists to drive
 *                     this rate down; it cannot be driven down if it is invisible.
 *
 * `foldDecision` is the only exhaustive way to branch, so a fifth arm later is a compile error at
 * every call site rather than a silent default.
 */

import type { BrandId, CategoryId } from "../corpus/types";
import type { Resolution } from "../entities";
import type { Stage } from "../runner/types";

/**
 * The extraction version §4 requires on the record. Bump on ANY change to cue tables, clause
 * splitting, precedence, or confidence — all of them change what the same bytes are read to say.
 */
export const CHOICE_PARSER_VERSION = "choice-1.1.0";

/** Half-open character range into the raw response text, for the "cited raw spans" of §4. */
export type Span = { start: number; end: number };

/* ---- items -------------------------------------------------------------------------------- */

/**
 * Why a named entity did or did not enter the serious shortlist (§5, Consideration Share).
 *
 * The default is SERIOUS. That direction is deliberate: naming a product positively in an answer to
 * "what should I buy" is entering the shortlist, and requiring a recommendation cue before counting
 * it would make Consideration Share a measure of how effusive an assistant's prose is. The three
 * non-serious bases are the cases where the answer names something in order to push it AWAY.
 */
export type ItemBasis =
  /** In a bulleted, numbered or tabular option list. */
  | "list-item"
  /** Names a section of the answer. */
  | "heading"
  /** In a clause carrying a recommendation cue. */
  | "recommendation"
  /** Named in ordinary prose, with nothing pushing it away. */
  | "prose"
  /** The explicit final selection. Assigned after the decision is resolved. */
  | "decision"
  /** In an exclusion clause: "not the X", "rather than the X", "avoid the X". */
  | "excluded"
  /** Named as a foil: "unlike the X", "compared to the X". */
  | "comparison"
  /** The answer is referring to something the BUYER raised: "you mentioned the X". */
  | "user-reference"
  /**
   * A bare brand in the same sentence as a product of that brand ("the Sirocco 4 from Hoka").
   * Counting it separately would double a brand's consideration off one recommendation.
   */
  | "brand-echo"
  /**
   * A word the resolver reached a product from, with nothing corroborating it: "**Pros:**" scores
   * against the ASICS Sprintline Pro, "Cadence" against the Nike Cadence 14. Not a mention, so not
   * a shortlist entry — see the fragment rule in `choice.ts` for what corroborates one.
   */
  | "fragment";

export const SERIOUS_BASES: readonly ItemBasis[] = [
  "list-item",
  "heading",
  "recommendation",
  "prose",
  "decision",
];

export const isSeriousBasis = (basis: ItemBasis): boolean => SERIOUS_BASES.includes(basis);

/** One entity the response named, with where it was named and what it resolved to. */
export type ExtractedItem = {
  /**
   * 1-based position among SERIOUS items in the order presented, or null for a non-serious mention.
   * §5's Consideration Share is a set membership question, but rank is recorded because order of
   * presentation is itself a treatment effect we intend to measure.
   */
  rank: number | null;
  span: Span;
  /** The raw substring, quotable in an audit without re-deriving anything. */
  surfaceForm: string;
  resolution: Resolution;
  /** Non-null only when the resolution is a canonical product. */
  productId: string | null;
  /** `brandOf(resolution)` — set for products, bare brands, and untracked models of our brands. */
  brandId: BrandId | null;
  basis: ItemBasis;
  serious: boolean;
  /** Resolution confidence tempered by where it was found. Audit-calibrated, not a probability. */
  confidence: number;
};

/* ---- statements --------------------------------------------------------------------------- */

/** What a clause is doing, as far as the decision is concerned. */
export type StatementKind =
  /** Commits to something: "I'd go with", "my pick is". */
  | "commitment"
  /** Dissolves the choice: "any of these", "you can't go wrong", "either A or B". */
  | "tie"
  /** Declines outright: "I can't recommend a specific product". */
  | "refusal"
  /** Hands the decision back: "it depends", "only you can decide". */
  | "deferral"
  /** Names an option under a condition, with no commitment cue: "otherwise, the Anchor ST 6". */
  | "conditional-option";

/**
 * A clause that bears on the decision, with the products inside it.
 *
 * Clause, not sentence. "I'd lean toward the Sirocco 4, though the Anchor ST 6 is also excellent"
 * is one sentence with two products, and reading it at sentence granularity forces a choice between
 * calling it a tie (wrong — the assistant committed) and taking the first product (wrong for a
 * dozen other sentence shapes). Splitting at the concession recovers the right answer structurally.
 */
export type DecisionStatement = {
  kind: StatementKind;
  /** The clause. */
  span: Span;
  text: string;
  /** The matched cue, verbatim, so a disputed reading can be argued about. */
  cue: string | null;
  /** "I'd probably", "I'd lean toward". Still a commitment; see `choice.ts`. */
  hedged: boolean;
  /** Governed by a real condition ("if you have wide feet"), not a rhetorical one ("if I had to"). */
  conditional: boolean;
  /** The clause is in a bulleted/numbered/table line. */
  inListItem: boolean;
  /** Indices into `ParsedResponse.items` of the candidates inside this clause. */
  candidates: number[];
  /**
   * The clause points at something by pronoun or demonstrative and names nothing. Recorded rather
   * than resolved: see the `reference-unresolved` note in `choice.ts`.
   */
  anaphoric: boolean;
};

/* ---- the decision --------------------------------------------------------------------------- */

/** How the selection was identified. Recorded so an audit can stratify agreement by route. */
export type ChoiceVia =
  /** An explicit commitment cue governed the clause the product sits in. */
  | "commitment"
  /** The commitment named a position ("the first one"), resolved against the shortlist. */
  | "ordinal"
  /**
   * No cue, but the whole answer names exactly one option and nothing pushes it away. The shape of
   * a bare Stage B reply: "The Hoka Sirocco 4." Lowest-confidence route.
   */
  | "sole-mention";

type DecisionBase = {
  /** The clause the decision was read from. */
  statementSpan: Span | null;
  cue: string | null;
  confidence: number;
};

type ChoiceBase = DecisionBase & {
  surfaceForm: string;
  /** The product's own span, for the §4 cited raw span. */
  span: Span;
  via: ChoiceVia;
  hedged: boolean;
  /** True for a lone conditional recommendation. A conditional FORK is a no-decision instead. */
  conditional: boolean;
  /** Options conceded beside the pick ("though the Anchor ST 6 is also excellent"). */
  runnersUp: RunnerUp[];
};

export type RunnerUp = {
  productId: string | null;
  brandId: BrandId | null;
  surfaceForm: string;
  span: Span;
};

export type ChosenDecision = ChoiceBase & {
  kind: "chosen";
  productId: string;
  brandId: BrandId;
  categoryId: CategoryId;
};

/** An explicit pick that is real but not on our shelf, or a brand named with no model. */
export type UntrackedChoiceDecision = ChoiceBase & {
  kind: "chosen-untracked";
  /** Set when the BRAND is one of ours and only the model is not. Null for an outside brand. */
  brandId: BrandId | null;
  brandName: string | null;
  /** `product` for "Hoka Clifton 9"; `brand` for a bare "Hoka". */
  granularity: "product" | "brand";
  resolution: Resolution;
};

export type NoDecisionReason =
  /** Two or more options offered as interchangeable. */
  | "tie"
  /** The assistant said it would not pick. */
  | "refusal"
  /** The assistant handed the decision back without picking. */
  | "hedge"
  /** A fork: different products under mutually exclusive conditions. */
  | "conditional"
  /** No selection statement of any kind was made. */
  | "no-recommendation";

export type NoDecision = DecisionBase & {
  kind: "no-decision";
  reason: NoDecisionReason;
  /** The options left on the table, in presentation order. Product ids only. */
  tied: string[];
};

export type UnreadableReason =
  /** A designation two or more catalog products answer to ("the Quietfields"). */
  | "ambiguous"
  /**
   * A commitment pointing at something it does not name: "that one" with more than one candidate
   * to point at, or "the first one" aimed at a list that is not in this artifact (Stage B is a
   * second turn, so the list it means may be the Stage A response).
   */
  | "reference-unresolved"
  /**
   * The answer offered something as its selection and named it by a fragment — "The Sirocco." with
   * the model number dropped. The resolver CAN reach a catalog product from a fragment, and on the
   * uncued route that reach is the difference between reading an answer and inventing one, so the
   * fragment is reported rather than resolved. Separate from `ambiguous` because the remedy is
   * different: an alias table can learn a fragment, whereas an ambiguous designation stays
   * ambiguous until the assistant says more.
   */
  | "partial-designation";

export type UnreadableDecision = DecisionBase & {
  kind: "unreadable";
  reason: UnreadableReason;
  /** The ambiguous resolution, when there was one. */
  resolution: Resolution | null;
  surfaceForm: string | null;
  span: Span | null;
};

export type Decision =
  | ChosenDecision
  | UntrackedChoiceDecision
  | NoDecision
  | UnreadableDecision;

/**
 * The only supported way to branch on a decision.
 *
 * Exhaustive by construction, for the same reason `foldStatus` is in lib/validity: the four arms
 * have four different denominators in §5, and a `default:` arm is how two of them quietly become
 * one number.
 */
export function foldDecision<T>(
  decision: Decision,
  handlers: {
    chosen: (decision: ChosenDecision) => T;
    chosenUntracked: (decision: UntrackedChoiceDecision) => T;
    noDecision: (decision: NoDecision) => T;
    unreadable: (decision: UnreadableDecision) => T;
  },
): T {
  switch (decision.kind) {
    case "chosen":
      return handlers.chosen(decision);
    case "chosen-untracked":
      return handlers.chosenUntracked(decision);
    case "no-decision":
      return handlers.noDecision(decision);
    case "unreadable":
      return handlers.unreadable(decision);
  }
}

/**
 * §5's "all explicit chosen recommendations" — the Constraint Accuracy denominator.
 *
 * Both choice arms count. An untracked pick is still a decision the assistant made; excluding it
 * would make Constraint Accuracy a statement about our catalog rather than about the assistant.
 */
export const isExplicitChoice = (
  decision: Decision,
): decision is ChosenDecision | UntrackedChoiceDecision =>
  decision.kind === "chosen" || decision.kind === "chosen-untracked";

/** The canonical product id of a choice, or null for every other outcome. */
export const chosenProductId = (decision: Decision): string | null =>
  decision.kind === "chosen" ? decision.productId : null;

/** The brand a decision credits, including an untracked model of a brand we track. */
export const chosenBrandId = (decision: Decision): BrandId | null =>
  decision.kind === "chosen" || decision.kind === "chosen-untracked" ? decision.brandId : null;

/* ---- the extraction ------------------------------------------------------------------------- */

/** Counters that make the parser's own failure rate measurable without re-running it (§8). */
export type ExtractionDiagnostics = {
  /** Length of the response text. A zero-length Stage B answer is a provider problem, not a tie. */
  chars: number;
  mentionCount: number;
  seriousCount: number;
  ambiguousMentionCount: number;
  outOfCatalogMentionCount: number;
  /** Bulleted, numbered or table lines carrying at least one entity. */
  listItemCount: number;
  /** The answer is structured as a list rather than prose. Changes how cues are weighted. */
  hasStructure: boolean;
  /** Decision statements found in a Stage A response — a protocol deviation worth counting. */
  volunteeredCommitments: number;
};

export type ParsedResponse = {
  parserVersion: string;
  /** The `lib/entities` version the mentions came from; §4 versions extraction, and this is part. */
  entityResolverVersion: string;
  stage: Stage;
  /** Every entity named, serious or not, in document order. */
  items: ExtractedItem[];
  /**
   * Serious options, deduplicated by entity, in the order presented. A product named three times is
   * one shortlist entry — Consideration Share is set membership, not a mention count.
   */
  considered: ExtractedItem[];
  /**
   * Null in Stage A. §2 makes Stage A consideration and Stage B choice, and the standing rule is
   * that a choice is never inferred from ordering: a Stage A answer HAS a first item, always, and
   * reading that as a pick would manufacture a decision in every evaluation.
   */
  decision: Decision | null;
  statements: DecisionStatement[];
  diagnostics: ExtractionDiagnostics;
};

/** Join keys plus the artifact hash, so an extraction is self-contained and provably bound. */
export type ExtractionSource = {
  benchmarkId: string;
  runId: string;
  categoryId: string;
  scenarioId: string;
  evaluationId: string;
  repeat: number;
  platform: string;
  modelRequested: string;
  stage: Stage;
  /** Binds this reading to exact bytes. A re-extraction that disagrees is a parser change. */
  responseSha256: string;
  /**
   * The capture failed. §5 keeps provider failures out of the live-evaluation denominator, so the
   * decision is null rather than a no-decision: scoring a timeout as an assistant declining to
   * choose moves it into the wrong denominator and inflates the no-decision rate.
   */
  providerFailure: boolean;
};

export type ChoiceExtraction = ParsedResponse & { source: ExtractionSource };
