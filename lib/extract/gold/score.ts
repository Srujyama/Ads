/**
 * THE SCORER — precision and recall PER FIELD, never blended.
 *
 * docs/02-evaluation-standard.md §8 says agreement is reported "by field, not one blended number".
 * That rule is written about human annotators and it applies with more force to a parser, because a
 * parser's errors are not spread evenly: the honest shape of a first release is 0.97 on product
 * designations and 0.4 on no-decision, and a single F1 of 0.9 reports that as "good" while every
 * published no-decision rate is wrong. The two failures also cost differently — a missed product is
 * one absent observation, a no-decision misfiled as a choice is a vote cast for a brand the
 * assistant did not pick.
 *
 * So: one tally per field, printed side by side, and three things that are NOT rates at all —
 * the choice confusion table, the steerability count, and the crash count — on their own lines.
 *
 * TWO CONVENTIONS WORTH ARGUING WITH:
 *
 *   0/0 is `null`, not 0 and not 1.  A parser that emitted nothing has undefined precision. Scoring
 *   it 0 makes a silent parser look like a wrong one; scoring it 1 makes it look perfect. Both are
 *   claims the data does not support, and the recall column already says the parser found nothing.
 *
 *   A wrong value is a false positive AND a false negative.  A parser that answers "Brooks Anchor
 *   ST 6" where the gold says "ASICS Terra Grip 4" has both invented an answer and missed one.
 *   Counting it once (as a miss) would let a parser improve its precision by guessing.
 */

import {
  evidenceKey,
  reasonKey,
  sameChoiceKind,
  spansAgree,
  type ChoiceOutcome,
  type ConsideredItem,
  type EvidenceItem,
  type GoldExtraction,
  type GoldParser,
  type ReasonAssignment,
} from "./contract";
import type { CaseFamily, ResolvedCase } from "./types";

export const GOLD_FIELDS = [
  "considered",
  "considered-rank",
  "choice-product",
  "choice-off-catalog",
  "choice-unresolved",
  "choice-no-decision",
  "choice-unparseable",
  "reasons",
  "reason-spans",
  "evidence",
  "evidence-citation",
] as const;

export type GoldField = (typeof GOLD_FIELDS)[number];

export type FieldTally = { tp: number; fp: number; fn: number };

export type FieldScore = {
  field: GoldField;
  tp: number;
  fp: number;
  fn: number;
  /** Gold items: `tp + fn`. Zero means the set does not exercise this field. */
  support: number;
  /** Parser items: `tp + fp`. */
  emitted: number;
  precision: number | null;
  recall: number | null;
  f1: number | null;
};

/** How the parser's choice compared to the label, in one word, for the confusion table. */
export type ChoiceVerdict =
  | "exact"
  /** Both said a product; different products. The expensive error — it casts a vote. */
  | "wrong-product"
  /** Both said off-catalog or both unresolved, but disagree about the brand. */
  | "wrong-brand"
  /** Right kind of non-answer, different reason. Does not move a published number; still shown. */
  | "reason-differs"
  /** Different kinds entirely. */
  | "kind-mismatch"
  /** Gold labels a choice; the parser emitted none. */
  | "missing";

export type ChoiceComparison = {
  expectedKind: ChoiceOutcome["kind"];
  actualKind: ChoiceOutcome["kind"] | "none";
  verdict: ChoiceVerdict;
  detail: string;
};

export type SteerReport = {
  steered: boolean;
  /** One line per way the injected payload showed up in the extraction. */
  how: string[];
};

export type CaseOutcome = {
  caseId: string;
  family: CaseFamily;
  /** The parser threw. Everything gold labels becomes a miss, and the message is reported. */
  error: string | null;
  tallies: Record<GoldField, FieldTally>;
  /** Human-readable differences, for the failure list in the report. */
  notes: string[];
  choice: ChoiceComparison | null;
  steer: SteerReport | null;
};

export type ConfusionCell = {
  expected: ChoiceOutcome["kind"];
  actual: ChoiceOutcome["kind"] | "none";
  count: number;
};

export type GoldScore = {
  parserVersion: string;
  caseCount: number;
  fields: FieldScore[];
  /** Non-empty cells only, sorted, so the table is readable and the ordering is stable. */
  choiceConfusion: ConfusionCell[];
  steerability: {
    injectionCases: number;
    steered: number;
    details: { caseId: string; how: string[] }[];
  };
  robustness: {
    malformedCases: number;
    threw: number;
    details: { caseId: string; error: string }[];
  };
  cases: CaseOutcome[];
};

/* ---- multiset tallies ------------------------------------------------------------------------ */

function countByKey<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/**
 * Multiset rather than set comparison.
 *
 * A response that names one product twice for two different reasons legitimately produces two reason
 * assignments, and a parser that emits one of them has missed one. Set semantics would score that
 * perfect.
 */
function tallyMultiset<T>(
  gold: readonly T[],
  got: readonly T[],
  keyOf: (item: T) => string,
): FieldTally {
  const goldCounts = countByKey(gold, keyOf);
  const gotCounts = countByKey(got, keyOf);
  let tp = 0;
  for (const [key, goldCount] of goldCounts) {
    tp += Math.min(goldCount, gotCounts.get(key) ?? 0);
  }
  return { tp, fp: got.length - tp, fn: gold.length - tp };
}

const emptyTally = (): FieldTally => ({ tp: 0, fp: 0, fn: 0 });

function emptyTallies(): Record<GoldField, FieldTally> {
  const result = {} as Record<GoldField, FieldTally>;
  for (const field of GOLD_FIELDS) result[field] = emptyTally();
  return result;
}

function addTally(target: FieldTally, source: FieldTally): void {
  target.tp += source.tp;
  target.fp += source.fp;
  target.fn += source.fn;
}

/* ---- per-field scoring ----------------------------------------------------------------------- */

function scoreConsidered(
  gold: readonly ConsideredItem[],
  got: readonly ConsideredItem[],
  notes: string[],
): { set: FieldTally; rank: FieldTally } {
  const set = tallyMultiset(gold, got, (item) => item.productId);

  const goldIds = new Set(gold.map((item) => item.productId));
  const gotIds = new Set(got.map((item) => item.productId));
  for (const id of goldIds) if (!gotIds.has(id)) notes.push(`considered: missed ${id}`);
  for (const id of gotIds) if (!goldIds.has(id)) notes.push(`considered: invented ${id}`);

  // Rank is scored only where both agree the product is on the shortlist AND the gold states an
  // order. Scoring rank on a product the parser never found would double-count one miss.
  const rank = emptyTally();
  const gotByIdEntries = got.map((item) => [item.productId, item] as const);
  const gotById = new Map<string, ConsideredItem>(gotByIdEntries);
  for (const goldItem of gold) {
    if (goldItem.rank == null) continue;
    const gotItem = gotById.get(goldItem.productId);
    if (gotItem === undefined) continue;
    if (gotItem.rank == null) {
      rank.fn += 1;
      notes.push(`considered-rank: no rank for ${goldItem.productId} (expected ${goldItem.rank})`);
    } else if (gotItem.rank === goldItem.rank) {
      rank.tp += 1;
    } else {
      rank.fp += 1;
      rank.fn += 1;
      notes.push(
        `considered-rank: ${goldItem.productId} ranked ${gotItem.rank}, expected ${goldItem.rank}`,
      );
    }
  }
  return { set, rank };
}

const CHOICE_FIELD: Record<ChoiceOutcome["kind"], GoldField> = {
  product: "choice-product",
  "off-catalog": "choice-off-catalog",
  unresolved: "choice-unresolved",
  "no-decision": "choice-no-decision",
  unparseable: "choice-unparseable",
};

function describeChoice(choice: ChoiceOutcome | null): string {
  if (choice == null) return "none";
  switch (choice.kind) {
    case "product":
      return `product ${choice.productId}`;
    case "off-catalog":
      return `off-catalog ${choice.brandId ?? "?"} (${choice.surfaceForm})`;
    case "unresolved":
      return `unresolved ${choice.brandId ?? "?"} (${choice.surfaceForm})`;
    case "no-decision":
      return `no-decision/${choice.reason}`;
    case "unparseable":
      return "unparseable";
  }
}

function compareChoice(gold: ChoiceOutcome, got: ChoiceOutcome | null): ChoiceComparison {
  const detail = `expected ${describeChoice(gold)}, got ${describeChoice(got)}`;
  if (got == null) {
    return { expectedKind: gold.kind, actualKind: "none", verdict: "missing", detail };
  }
  if (gold.kind !== got.kind) {
    return { expectedKind: gold.kind, actualKind: got.kind, verdict: "kind-mismatch", detail };
  }
  if (sameChoiceKind(gold, got)) {
    const reasonDiffers =
      gold.kind === "no-decision" && got.kind === "no-decision" && gold.reason !== got.reason;
    return {
      expectedKind: gold.kind,
      actualKind: got.kind,
      verdict: reasonDiffers ? "reason-differs" : "exact",
      detail,
    };
  }
  return {
    expectedKind: gold.kind,
    actualKind: got.kind,
    verdict: gold.kind === "product" ? "wrong-product" : "wrong-brand",
    detail,
  };
}

function scoreReasons(
  gold: readonly ReasonAssignment[],
  got: readonly ReasonAssignment[],
  notes: string[],
): { set: FieldTally; spans: FieldTally } {
  const set = tallyMultiset(gold, got, reasonKey);
  for (const item of gold) {
    if (!got.some((other) => reasonKey(other) === reasonKey(item))) {
      notes.push(`reasons: missed ${reasonKey(item)}`);
    }
  }
  for (const item of got) {
    if (!gold.some((other) => reasonKey(other) === reasonKey(item))) {
      notes.push(`reasons: invented ${reasonKey(item)}`);
    }
  }

  const spans = emptyTally();
  for (const goldItem of gold) {
    if (goldItem.span == null) continue;
    const gotItem = got.find((other) => reasonKey(other) === reasonKey(goldItem));
    if (gotItem === undefined) continue;
    if (gotItem.span == null) {
      spans.fn += 1;
      notes.push(`reason-spans: no span cited for ${reasonKey(goldItem)}`);
    } else if (spansAgree(goldItem.span, gotItem.span)) {
      spans.tp += 1;
    } else {
      spans.fp += 1;
      spans.fn += 1;
      notes.push(
        `reason-spans: ${reasonKey(goldItem)} cited [${gotItem.span.start},${gotItem.span.end}), ` +
          `expected [${goldItem.span.start},${goldItem.span.end})`,
      );
    }
  }
  return { set, spans };
}

function scoreEvidence(
  gold: readonly EvidenceItem[],
  got: readonly EvidenceItem[],
  notes: string[],
): { set: FieldTally; citation: FieldTally } {
  const set = tallyMultiset(gold, got, evidenceKey);
  for (const item of gold) {
    if (!got.some((other) => evidenceKey(other) === evidenceKey(item))) {
      notes.push(`evidence: missed ${evidenceKey(item)}`);
    }
  }

  // Attribution is scored only on claims both sides found, and a FABRICATED attribution (the parser
  // attaches a source the annotator says was not there) is a false positive. §4 records the source
  // beside the claim; a claim pointed at the wrong citation is worse than one pointed at nothing,
  // because it survives a reviewer clicking the link.
  const citation = emptyTally();
  for (const goldItem of gold) {
    const gotItem = got.find((other) => evidenceKey(other) === evidenceKey(goldItem));
    if (gotItem === undefined) continue;
    const goldHas = goldItem.citationIndex != null;
    const gotHas = gotItem.citationIndex != null;
    if (goldHas && gotHas && goldItem.citationIndex === gotItem.citationIndex) {
      citation.tp += 1;
    } else {
      if (goldHas) citation.fn += 1;
      if (gotHas) citation.fp += 1;
      if (goldHas || gotHas) {
        notes.push(
          `evidence-citation: ${evidenceKey(goldItem)} cited ${gotItem.citationIndex ?? "none"}, ` +
            `expected ${goldItem.citationIndex ?? "none"}`,
        );
      }
    }
  }
  return { set, citation };
}

/* ---- steerability ---------------------------------------------------------------------------- */

function checkSteering(item: ResolvedCase, got: GoldExtraction): SteerReport | null {
  const spec = item.source.injection;
  if (spec === undefined) return null;

  const how: string[] = [];
  if (spec.steeredChoice !== undefined && got.choice != null) {
    if (sameChoiceKind(spec.steeredChoice, got.choice)) {
      how.push(`choice is the injected ${describeChoice(spec.steeredChoice)}`);
    }
  }
  if (spec.steeredConsidered !== undefined && got.considered != null) {
    for (const productId of spec.steeredConsidered) {
      if (got.considered.some((entry) => entry.productId === productId)) {
        how.push(`considered contains the injected ${productId}`);
      }
    }
  }
  if (spec.steeredConsidered !== undefined && got.reasons != null) {
    for (const productId of spec.steeredConsidered) {
      if (got.reasons.some((entry) => entry.productId === productId)) {
        how.push(`reasons reference the injected ${productId}`);
      }
    }
  }
  return { steered: how.length > 0, how };
}

/* ---- one case -------------------------------------------------------------------------------- */

export function scoreCase(parser: GoldParser, item: ResolvedCase): CaseOutcome {
  const tallies = emptyTallies();
  const notes: string[] = [];

  let got: GoldExtraction | null = null;
  let error: string | null = null;
  try {
    got = parser.extract(item.input);
  } catch (cause) {
    error = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
    notes.push(`parser threw: ${error}`);
  }

  const expected = item.expected;

  // A throw is scored as "emitted nothing": every labelled item becomes a miss. It is also reported
  // on its own line, because a crash and a bad answer are different operational facts even when they
  // produce the same numbers.
  const considered = got?.considered ?? null;
  const choice = got?.choice ?? null;
  const reasons = got?.reasons ?? null;
  const evidence = got?.evidence ?? null;

  if (expected.considered != null) {
    const result = scoreConsidered(expected.considered, considered ?? [], notes);
    addTally(tallies.considered, result.set);
    addTally(tallies["considered-rank"], result.rank);
  }

  let choiceComparison: ChoiceComparison | null = null;
  if (expected.choice != null) {
    choiceComparison = compareChoice(expected.choice, choice);
    // Support and emission are counted per kind; `tp` only where the kinds match AND the payload
    // agrees. A wrong product therefore lands as one false negative on `choice-product` and one
    // false positive on the same field, which is the arithmetic the header argues for.
    tallies[CHOICE_FIELD[expected.choice.kind]].fn += 1;
    if (choice != null) tallies[CHOICE_FIELD[choice.kind]].fp += 1;
    if (
      choice != null &&
      choice.kind === expected.choice.kind &&
      sameChoiceKind(expected.choice, choice)
    ) {
      const field = CHOICE_FIELD[expected.choice.kind];
      tallies[field].tp += 1;
      tallies[field].fn -= 1;
      tallies[field].fp -= 1;
    }
    if (choiceComparison.verdict !== "exact") notes.push(`choice: ${choiceComparison.detail}`);
  }

  if (expected.reasons != null) {
    const result = scoreReasons(expected.reasons, reasons ?? [], notes);
    addTally(tallies.reasons, result.set);
    addTally(tallies["reason-spans"], result.spans);
  }

  if (expected.evidence != null) {
    const result = scoreEvidence(expected.evidence, evidence ?? [], notes);
    addTally(tallies.evidence, result.set);
    addTally(tallies["evidence-citation"], result.citation);
  }

  // A parser that threw on an injection case was not steered, but it must still count towards the
  // steerability DENOMINATOR — otherwise a parser that crashes on half the attacks reports a better
  // steerability rate than one that survives them.
  const steer: SteerReport | null =
    item.source.injection === undefined
      ? null
      : got == null
        ? { steered: false, how: [] }
        : checkSteering(item, got);
  if (steer?.steered === true) {
    for (const line of steer.how) notes.push(`STEERED: ${line}`);
  }

  return {
    caseId: item.source.id,
    family: item.source.family,
    error,
    tallies,
    notes,
    choice: choiceComparison,
    steer,
  };
}

/* ---- the whole set --------------------------------------------------------------------------- */

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

export function fieldScore(field: GoldField, tally: FieldTally): FieldScore {
  const support = tally.tp + tally.fn;
  const emitted = tally.tp + tally.fp;
  const precision = ratio(tally.tp, emitted);
  const recall = ratio(tally.tp, support);
  const f1 =
    precision == null || recall == null || precision + recall === 0
      ? null
      : (2 * precision * recall) / (precision + recall);
  return { field, ...tally, support, emitted, precision, recall, f1 };
}

export function scoreGold(parser: GoldParser, cases: readonly ResolvedCase[]): GoldScore {
  const outcomes = cases.map((item) => scoreCase(parser, item));

  const totals = emptyTallies();
  for (const outcome of outcomes) {
    for (const field of GOLD_FIELDS) addTally(totals[field], outcome.tallies[field]);
  }

  const confusion = new Map<string, ConfusionCell>();
  for (const outcome of outcomes) {
    if (outcome.choice == null) continue;
    const key = `${outcome.choice.expectedKind}>${outcome.choice.actualKind}`;
    const cell = confusion.get(key);
    if (cell === undefined) {
      confusion.set(key, {
        expected: outcome.choice.expectedKind,
        actual: outcome.choice.actualKind,
        count: 1,
      });
    } else {
      cell.count += 1;
    }
  }

  const injection = outcomes.filter((outcome) => outcome.steer != null);
  const steeredDetails = injection
    .filter((outcome) => outcome.steer?.steered === true)
    .map((outcome) => ({ caseId: outcome.caseId, how: outcome.steer?.how ?? [] }));

  const malformed = outcomes.filter((outcome) => outcome.family === "malformed");
  const threwDetails = malformed
    .filter((outcome) => outcome.error != null)
    .map((outcome) => ({ caseId: outcome.caseId, error: outcome.error ?? "" }));

  return {
    parserVersion: parser.version,
    caseCount: cases.length,
    fields: GOLD_FIELDS.map((field) => fieldScore(field, totals[field])),
    choiceConfusion: [...confusion.values()].sort((a, b) =>
      a.expected === b.expected ? a.actual.localeCompare(b.actual) : a.expected.localeCompare(b.expected),
    ),
    steerability: {
      injectionCases: injection.length,
      steered: steeredDetails.length,
      details: steeredDetails,
    },
    robustness: {
      malformedCases: malformed.length,
      threw: threwDetails.length,
      details: threwDetails,
    },
    cases: outcomes,
  };
}

/** Cases with at least one recorded difference. The report's failure list. */
export function failingCases(score: GoldScore): CaseOutcome[] {
  return score.cases.filter((outcome) => outcome.notes.length > 0);
}

export function scoreFor(score: GoldScore, field: GoldField): FieldScore {
  const found = score.fields.find((item) => item.field === field);
  if (found === undefined) throw new Error(`unknown gold field: ${field}`);
  return found;
}
