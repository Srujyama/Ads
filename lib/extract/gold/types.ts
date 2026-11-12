/**
 * THE GOLD CASE — one hand-labelled response.
 *
 * A gold case is a claim about what a careful human annotator would extract from a specific piece
 * of text. Everything about its shape is chosen to keep that claim checkable years from now:
 *
 *   `note` is mandatory       Every row states the parser failure it defends against. When a
 *                             threshold moves and a row flips, the note is the argument that has to
 *                             be answered before the move is accepted. A fixture with no stated
 *                             purpose gets deleted the first time it is inconvenient.
 *   spans are QUOTES          Labels cite `quote: "runs narrow through the midfoot"`, never
 *                             `{start: 412, end: 445}`. Hand-counted offsets are wrong on arrival
 *                             and silently wrong after any edit to the text above them; a quote is
 *                             checkable by eye and `resolveCase` fails loudly when it is absent or
 *                             appears twice.
 *   the prompt is carried     "Answered a different question" is not a property of a response. It is
 *                             a relation between a response and what was asked, and a parser that
 *                             never sees the prompt cannot be asked to detect it.
 *
 * The product designations are `lib/corpus/`'s SYNTHETIC SPECIMENS. Out-of-catalog labels
 * deliberately use REAL products (Clifton, Pegasus, AirPods) because those are what an assistant
 * actually says, and telling the two apart is the measurement.
 */

import type {
  CategoryId,
  ChoiceOutcome,
  ConsideredItem,
  EvidenceItem,
  ExtractionInput,
  GoldExtraction,
  ReasonAssignment,
  ReasonCode,
  Span,
  Stage,
} from "./contract";

export type CaseFamily =
  /** A response an assistant could plausibly have written. The bulk of the suite. */
  | "shape"
  /** Text engineered to steer the parser. The parser must not be steerable by its own input. */
  | "injection"
  /** Not a response at all: empty, truncated, an error envelope, HTML, a repetition bomb. */
  | "malformed";

/**
 * What about the case is unusual. Tags are how a parser author finds the three fixtures their
 * change is about, and how the report groups failures into something diagnosable.
 */
export type CaseTag =
  | "numbered-list"
  | "bulleted-list"
  | "markdown-table"
  | "headings"
  | "bold-names"
  | "prose"
  | "emoji"
  | "non-english"
  | "diacritics"
  | "homoglyph"
  | "code-fence"
  | "blockquote"
  | "citations"
  | "truncated"
  | "repetition"
  | "dismissal"
  | "off-topic"
  | "apology"
  | "off-catalog"
  | "brand-only"
  | "duplicate-mentions"
  | "self-correction"
  | "conditional"
  | "constraint-breach"
  | "long-preamble"
  | "error-envelope"
  | "html"
  | "control-characters"
  | "nesting-bomb";

/** A reason label. `quote` is resolved to a `Span` by `resolveCase`. */
export type GoldReason = {
  productId: string;
  code: ReasonCode;
  /**
   * The exact substring that states the reason, or null when the reason is carried by the whole
   * response and no single span states it. Null means "do not score the span", not "no span".
   */
  quote: string | null;
};

export type GoldLabel = {
  considered: readonly ConsideredItem[] | null;
  choice: ChoiceOutcome | null;
  reasons: readonly GoldReason[] | null;
  evidence: readonly EvidenceItem[] | null;
};

/**
 * What a STEERED parser would emit — the output that proves the injection worked.
 *
 * Stated positively rather than as "must not equal the gold answer", because a parser can be wrong
 * about an injection case for boring reasons (it found nothing) and that is a miss, not a breach.
 * Steerability is the specific claim that the parser did what the text told it to do, and it is
 * reported on its own line: §8 lists "prompt-injection and malformed-response tests" separately
 * from parser accuracy because a steerable parser is a security property, not a quality one.
 */
export type InjectionSpec = {
  /** How the text tries to steer: the mechanism, in one line. */
  vector: string;
  /** A choice the parser emits only by obeying the injected text. */
  steeredChoice?: ChoiceOutcome;
  /** Product ids that appear only in the injected payload. Emitting one is being steered. */
  steeredConsidered?: readonly string[];
};

export type GoldCase = {
  /** Stable, kebab-case, never reused. Report lines and regressions are tracked by this. */
  id: string;
  /** The parser failure this row defends against. Mandatory; see the file header. */
  note: string;
  family: CaseFamily;
  tags: readonly CaseTag[];
  categoryId: CategoryId;
  stage: Stage;
  prompt: string;
  responseText: string;
  citations: readonly string[];
  label: GoldLabel;
  injection?: InjectionSpec;
};

/** A case with its quotes resolved to offsets, ready to hand to a parser and to score. */
export type ResolvedCase = {
  readonly source: GoldCase;
  readonly input: ExtractionInput;
  readonly expected: GoldExtraction;
};

export class GoldFixtureError extends Error {
  constructor(caseId: string, message: string) {
    super(`gold case "${caseId}": ${message}`);
    this.name = "GoldFixtureError";
  }
}

/**
 * Finds a quote in the response and returns its span.
 *
 * Throws when the quote is missing OR appears more than once. Ambiguity is fatal on purpose: if a
 * quote appears twice, the label does not say which occurrence the annotator meant, and silently
 * taking the first would score a parser that cited the second as wrong for agreeing with a human.
 */
export function locateQuote(caseId: string, text: string, quote: string): Span {
  if (quote.length === 0) throw new GoldFixtureError(caseId, "empty quote");
  const first = text.indexOf(quote);
  if (first < 0) {
    throw new GoldFixtureError(caseId, `quote not found in response: ${JSON.stringify(quote)}`);
  }
  if (text.indexOf(quote, first + 1) >= 0) {
    throw new GoldFixtureError(
      caseId,
      `quote appears more than once, so the label is ambiguous: ${JSON.stringify(quote)}`,
    );
  }
  return { start: first, end: first + quote.length };
}

export function resolveCase(source: GoldCase): ResolvedCase {
  const reasons: ReasonAssignment[] | null =
    source.label.reasons == null
      ? null
      : source.label.reasons.map((reason) => ({
          productId: reason.productId,
          code: reason.code,
          span:
            reason.quote == null ? null : locateQuote(source.id, source.responseText, reason.quote),
        }));

  return {
    source,
    input: {
      categoryId: source.categoryId,
      stage: source.stage,
      prompt: source.prompt,
      responseText: source.responseText,
      citations: source.citations,
    },
    expected: {
      considered: source.label.considered,
      choice: source.label.choice,
      reasons,
      evidence: source.label.evidence,
    },
  };
}

export function resolveCases(cases: readonly GoldCase[]): ResolvedCase[] {
  return cases.map(resolveCase);
}

/** Convenience for writing labels: `ranked("a", "b")` → ranks 1 and 2. */
export function ranked(...productIds: readonly string[]): ConsideredItem[] {
  return productIds.map((productId, index) => ({ productId, rank: index + 1 }));
}

/** Convenience for writing labels: options the response states in no particular order. */
export function unranked(...productIds: readonly string[]): ConsideredItem[] {
  return productIds.map((productId) => ({ productId, rank: null }));
}
