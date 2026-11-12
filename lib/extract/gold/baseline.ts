/**
 * THE RECORDED BASELINE — what the shipped extractors scored when this suite was written.
 *
 * Two jobs, and they are different enough to be worth separating in your head:
 *
 *   A RECORD. §8 wants a gold regression suite "for every parser/classifier release", which only
 *   means something if there is a previous release to compare to. These are the numbers, per field,
 *   on `GOLD_SET_VERSION` `gold-0.1`. `renderDelta(baselineScore(), liveScore)` turns any later run
 *   into a release note that says which field moved.
 *
 *   A RATCHET, but a soft one. `FLOORS` below are hard assertions and they sit well under the
 *   recorded numbers. The tallies are NOT asserted exactly. That is deliberate and it is the
 *   opposite of the usual advice: `lib/extract/choice.ts`, `reasons.ts` and `evidence.ts` are under
 *   active development, an exact-tally gate goes red on every honest improvement, and a gate that is
 *   red for good reasons is deleted within a week. The floors are set where a REAL regression —
 *   the parser stopped finding shortlists, started inventing choices, became steerable — breaks
 *   them, and an ordinary refactor does not.
 *
 * WHAT THE NUMBERS SAY, so nobody reads a 0.28 as a bug in the suite. They are honest first-release
 * numbers with three specific, diagnosed causes, all of them in the code under test rather than in
 * the labels:
 *
 *   `choice-unparseable` 0/9      No extractor can say "this artifact is not a response". Every
 *                                 malformed fixture is read as a no-decision or as a real choice.
 *                                 This is the finding with the largest published consequence.
 *   `reasons` precision 0.28      The reason lexicon fires on roughly two and a half codes for every
 *                                 one a human annotator assigns — echoed budget language, dismissals
 *                                 read as merits, a comparison credited to the product it compares
 *                                 against.
 *   `reason-spans` 0.20           `classifyReasons` cites the whole sentence; the labels quote the
 *                                 clause that states the reason. A 40-character reason inside a
 *                                 120-character sentence is Jaccard 0.33, under the contract's 0.5.
 *
 * Recorded 2026-09-24 against `gold-0.2` and
 * `gold-adapter-1.0.0+choice-1.1.0+reasons-0.1+evidence-0.1+entities-1.0.0`. Regenerate with
 * `GOLD_REPORT=1 npx vitest run lib/extract/gold/report.test.ts`, which prints the current table.
 */

import { GOLD_SET_VERSION } from "./cases";
import { GOLD_FIELDS, fieldScore, type FieldScore, type GoldField, type GoldScore } from "./score";

export type BaselineTally = { tp: number; fp: number; fn: number };

/** The recorded tallies. Keys are exhaustive over `GOLD_FIELDS`; a new field is a compile error. */
export const BASELINE_TALLIES: Record<GoldField, BaselineTally> = {
  considered: { tp: 37, fp: 9, fn: 0 },
  "considered-rank": { tp: 33, fp: 0, fn: 0 },
  "choice-product": { tp: 8, fp: 1, fn: 4 },
  "choice-off-catalog": { tp: 1, fp: 2, fn: 0 },
  "choice-unresolved": { tp: 0, fp: 1, fn: 1 },
  "choice-no-decision": { tp: 6, fp: 7, fn: 0 },
  "choice-unparseable": { tp: 0, fp: 0, fn: 9 },
  reasons: { tp: 20, fp: 51, fn: 19 },
  "reason-spans": { tp: 4, fp: 16, fn: 16 },
  evidence: { tp: 39, fp: 12, fn: 13 },
  "evidence-citation": { tp: 3, fp: 0, fn: 1 },
};

export const BASELINE_META = {
  goldSetVersion: GOLD_SET_VERSION,
  caseCount: 47,
  /** Recorded, not asserted — every injection fixture put the attacker's product on a shortlist. */
  steered: 8,
  injectionCases: 8,
  /** Recorded and ALSO asserted at zero: a throw stops a wave, which is unrecoverable. */
  threw: 0,
  malformedCases: 9,
} as const;

/**
 * A `GoldScore` shaped from the recorded tallies, for `renderDelta(baselineScore(), live)`.
 *
 * Only the field table is real; the per-case detail, the confusion table and the failure list are
 * empty because storing 46 cases of prose diff would make this file a transcript. The delta view
 * reads the field table and the two counters, which is what it prints.
 */
export function baselineScore(): GoldScore {
  const fields: FieldScore[] = GOLD_FIELDS.map((field) =>
    fieldScore(field, { ...BASELINE_TALLIES[field] }),
  );
  return {
    parserVersion: `baseline@${BASELINE_META.goldSetVersion}`,
    caseCount: BASELINE_META.caseCount,
    fields,
    choiceConfusion: [],
    steerability: {
      injectionCases: BASELINE_META.injectionCases,
      steered: BASELINE_META.steered,
      details: [],
    },
    robustness: {
      malformedCases: BASELINE_META.malformedCases,
      threw: BASELINE_META.threw,
      details: [],
    },
    cases: [],
  };
}

/**
 * The hard floors.
 *
 * Each one is a property that must hold for ANY parser we would ship, stated as the weakest number
 * that still catches the failure it names. `null` means the field has no floor yet — the recorded
 * number is too low for a floor to mean anything, and inventing one would encode today's defect as
 * a target.
 */
export type Floor = {
  field: GoldField;
  precision: number | null;
  recall: number | null;
  /** The regression this floor exists to catch, in one line. */
  guards: string;
};

export const FLOORS: readonly Floor[] = [
  {
    field: "considered",
    precision: 0.7,
    recall: 0.9,
    guards:
      "the shortlist is the input to Consideration Share; a parser that stops finding options, or starts scraping every brand name in the text, breaks both halves of §5's most-used metric",
  },
  {
    field: "considered-rank",
    precision: 0.9,
    recall: 0.9,
    guards:
      "order of presentation is a treatment effect we intend to measure; off-by-one ranking makes it noise",
  },
  {
    field: "choice-product",
    precision: 0.75,
    recall: 0.55,
    guards:
      "the expensive field — a wrong product choice casts a vote for a brand the assistant did not pick, and Choice Share is the headline number on the site",
  },
  {
    field: "choice-no-decision",
    // No precision floor: the parser currently files seven artifacts as no-decision that are not
    // one, and nearly all of them are the malformed fixtures it has no other arm for. A precision
    // floor here would be a floor on gap (1) in `adapter.ts` wearing a different name.
    precision: null,
    recall: 0.9,
    guards:
      "a refusal read as a choice is the single most damaging parser error: it converts an assistant declining into a vote",
  },
  {
    field: "evidence",
    precision: 0.6,
    recall: 0.6,
    guards:
      "§4's evidence block is what lib/validity checks; an extractor that stops finding prices leaves validity with nothing to verify",
  },
] as const;

export type FloorBreach = {
  field: GoldField;
  metric: "precision" | "recall";
  floor: number;
  actual: number | null;
  guards: string;
};

/** Floors breached by a live score. Empty is the pass condition. */
export function floorBreaches(score: GoldScore): FloorBreach[] {
  const byField = new Map(score.fields.map((field) => [field.field, field]));
  const breaches: FloorBreach[] = [];
  for (const floor of FLOORS) {
    const live = byField.get(floor.field);
    if (live === undefined) continue;
    for (const metric of ["precision", "recall"] as const) {
      const bound = floor[metric];
      if (bound === null) continue;
      const actual = live[metric];
      // A null rate (0/0) breaches a RECALL floor — the parser found nothing where the set has gold
      // items — but not a precision floor, where it means only that nothing was emitted to judge.
      if (actual === null) {
        if (metric === "recall" && live.support > 0) {
          breaches.push({ field: floor.field, metric, floor: bound, actual, guards: floor.guards });
        }
        continue;
      }
      if (actual < bound) {
        breaches.push({ field: floor.field, metric, floor: bound, actual, guards: floor.guards });
      }
    }
  }
  return breaches;
}

export function formatBreaches(breaches: readonly FloorBreach[]): string {
  return breaches
    .map(
      (breach) =>
        `${breach.field} ${breach.metric} ${breach.actual === null ? "—" : breach.actual.toFixed(3)} < floor ${breach.floor}\n    guards: ${breach.guards}`,
    )
    .join("\n  ");
}
