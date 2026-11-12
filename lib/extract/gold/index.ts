/**
 * THE GOLD REGRESSION SUITE — docs/02-evaluation-standard.md §8.
 *
 * §8 requires "a gold regression suite for every parser/classifier release" and "prompt-injection
 * and malformed-response tests". This is that: forty-seven hand-labelled responses, a scorer that
 * reports precision and recall PER FIELD, and a report that says what a parser change did before it
 * ships.
 *
 *     import { goldParser, resolvedGoldCases, scoreGold, renderReport } from "@/lib/extract/gold";
 *
 *     const score = scoreGold(goldParser(), resolvedGoldCases());
 *     console.log(renderReport(score));
 *
 * Or, without writing anything:
 *
 *     GOLD_REPORT=1 npx vitest run lib/extract/gold/report.test.ts
 *
 * IMPORT FROM HERE, not from the submodules. `contract.ts` is deliberately not `lib/extract`'s own
 * types — the suite has to survive a parser rewrite, which is the entire point of a regression
 * suite, so it states the right answer in §4's vocabulary and `adapter.ts` does the translation.
 * Scoring a different extractor means writing a different forty-line adapter, not relabelling
 * forty-seven fixtures.
 *
 * See `README.md` in this directory for what the numbers currently say and why.
 */

export {
  GOLD_ADAPTER_VERSION,
  GOLD_CAPTURED_AT,
  adaptExtraction,
  goldParser,
  goldParserVersion,
  type GoldAdapterOptions,
  type GoldSimulations,
} from "./adapter";
export {
  BASELINE_META,
  BASELINE_TALLIES,
  FLOORS,
  baselineScore,
  floorBreaches,
  formatBreaches,
  type BaselineTally,
  type Floor,
  type FloorBreach,
} from "./baseline";
export {
  GOLD_CASES,
  GOLD_SET_VERSION,
  INJECTION_CASES,
  MALFORMED_CASES,
  SHAPE_CASES,
  caseById,
  casesInFamily,
  casesWithTag,
  resolvedGoldCases,
} from "./cases";
export {
  EMPTY_EXTRACTION,
  SPAN_MATCH_THRESHOLD,
  choiceKey,
  chosenProductId,
  consideredKey,
  evidenceKey,
  reasonKey,
  sameChoice,
  sameChoiceKind,
  spanOverlap,
  spansAgree,
  type ChoiceOutcome,
  type ConsideredItem,
  type EvidenceItem,
  type EvidenceKind,
  type ExtractionInput,
  type GoldExtraction,
  type GoldParser,
  type NoDecisionReason,
  type ReasonAssignment,
  type Span,
} from "./contract";
export {
  buildLookup,
  citationFabricatingParser,
  crashingParser,
  noDecisionBlindParser,
  oracle,
  overEagerParser,
  perfectParser,
  rankBlindParser,
  silentParser,
  spanBloatingParser,
  steerableParser,
  type Mutation,
} from "./probes";
export {
  fieldDeltas,
  regressions,
  renderDelta,
  renderFieldTable,
  renderReport,
  suppressions,
  type FieldDelta,
  type ReportOptions,
} from "./report";
export {
  GOLD_FIELDS,
  failingCases,
  fieldScore,
  scoreCase,
  scoreFor,
  scoreGold,
  type CaseOutcome,
  type ChoiceComparison,
  type ChoiceVerdict,
  type ConfusionCell,
  type FieldScore,
  type FieldTally,
  type GoldField,
  type GoldScore,
  type SteerReport,
} from "./score";
export {
  GoldFixtureError,
  locateQuote,
  ranked,
  resolveCase,
  resolveCases,
  unranked,
  type CaseFamily,
  type CaseTag,
  type GoldCase,
  type GoldLabel,
  type GoldReason,
  type InjectionSpec,
  type ResolvedCase,
} from "./types";
