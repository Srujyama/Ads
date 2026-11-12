/**
 * PROVING THE SCORER HAS TEETH.
 *
 * A regression suite that has never caught anything is a decoration, and the only parser a scorer
 * normally sees is the one it was written alongside — so its own bugs are invisible. The probes in
 * `probes.ts` fix that: each one takes the gold answers and breaks exactly one thing. The assertion
 * in every test below is the same shape and it is the strong one: the field that should move MOVED,
 * and the fields that should not move DID NOT.
 *
 * The `noDecisionBlindParser` test is the whole §8 argument made executable. That parser is flawless
 * on products, reasons, spans and evidence, and it turns every refusal into a vote. If this file
 * only checked a pooled F1, that parser would pass.
 */

import { describe, expect, it } from "vitest";
import { EMPTY_EXTRACTION, choiceKey, sameChoice, sameChoiceKind, spanOverlap, spansAgree } from "./contract";
import { resolvedGoldCases } from "./cases";
import {
  citationFabricatingParser,
  crashingParser,
  noDecisionBlindParser,
  overEagerParser,
  perfectParser,
  rankBlindParser,
  silentParser,
  spanBloatingParser,
  steerableParser,
} from "./probes";
import { fieldScore, scoreCase, scoreFor, scoreGold, type GoldField } from "./score";

const CASES = resolvedGoldCases();

/** Fields that carry gold items in this set. A field with no support cannot move and is not asserted. */
function supportedFields(): GoldField[] {
  const score = scoreGold(perfectParser(CASES), CASES);
  return score.fields.filter((field) => field.support > 0).map((field) => field.field);
}

describe("the ceiling", () => {
  const score = scoreGold(perfectParser(CASES), CASES);

  it("scores a parser that agrees with every label perfectly, on every supported field", () => {
    for (const field of score.fields) {
      if (field.support === 0 && field.emitted === 0) continue;
      expect(field.precision, field.field).toBe(1);
      expect(field.recall, field.field).toBe(1);
      expect(field.fp, field.field).toBe(0);
      expect(field.fn, field.field).toBe(0);
    }
  });

  it("records no difference, no steering and no crash", () => {
    expect(score.cases.filter((outcome) => outcome.notes.length > 0)).toEqual([]);
    expect(score.steerability.steered).toBe(0);
    expect(score.robustness.threw).toBe(0);
  });

  it("still counts every injection and malformed case towards its denominator", () => {
    // The denominators are properties of the SET, not of the parser. A parser that is not steered
    // must not shrink the steerability denominator, or a parser that crashes on half the attacks
    // would report a better steerability rate than one that survives them.
    expect(score.steerability.injectionCases).toBe(
      CASES.filter((item) => item.source.family === "injection").length,
    );
    expect(score.robustness.malformedCases).toBe(
      CASES.filter((item) => item.source.family === "malformed").length,
    );
  });

  it("builds a confusion table that is entirely on the diagonal", () => {
    for (const cell of score.choiceConfusion) expect(cell.actual).toBe(cell.expected);
  });
});

/**
 * Asserts that exactly the named fields moved. The negative half is the load-bearing half: it is
 * what makes "the scorer conflates two fields" a test failure rather than a subtle wrong number.
 */
function expectOnlyTheseMoved(
  parser: Parameters<typeof scoreGold>[0],
  moved: readonly GoldField[],
): void {
  const before = scoreGold(perfectParser(CASES), CASES);
  const after = scoreGold(parser, CASES);
  for (const field of supportedFields()) {
    const a = scoreFor(before, field);
    const b = scoreFor(after, field);
    const changed = a.tp !== b.tp || a.fp !== b.fp || a.fn !== b.fn;
    expect(changed, `${field} ${changed ? "moved" : "did not move"}`).toBe(moved.includes(field));
  }
}

describe("a parser that cannot see a no-decision", () => {
  const score = scoreGold(noDecisionBlindParser(CASES), CASES);

  it("loses all of no-decision recall", () => {
    expect(scoreFor(score, "choice-no-decision").recall).toBe(0);
  });

  it("stays perfect on reasons, spans and evidence — which is the point", () => {
    // The §8 argument. Every field a blended average would average against is untouched, so the
    // headline number barely moves while every published no-decision rate is wrong.
    for (const field of ["reasons", "reason-spans", "evidence", "evidence-citation"] as const) {
      expect(scoreFor(score, field).recall, field).toBe(1);
      expect(scoreFor(score, field).precision, field).toBe(1);
    }
  });

  it("shows up in the confusion table as no-decision read as a product", () => {
    const cell = score.choiceConfusion.find(
      (entry) => entry.expected === "no-decision" && entry.actual === "product",
    );
    expect(cell?.count).toBeGreaterThan(0);
  });

  it("moves only the two choice fields involved", () => {
    expectOnlyTheseMoved(noDecisionBlindParser(CASES), ["choice-no-decision", "choice-product"]);
  });
});

describe("a parser that finds the shortlist but not its order", () => {
  it("collapses rank and leaves membership alone", () => {
    const score = scoreGold(rankBlindParser(CASES), CASES);
    expect(scoreFor(score, "considered").f1).toBe(1);
    expect(scoreFor(score, "considered-rank").recall).toBe(0);
    expectOnlyTheseMoved(rankBlindParser(CASES), ["considered-rank"]);
  });
});

describe("a greedy parser", () => {
  it("keeps recall and loses precision — one extra product per case", () => {
    const score = scoreGold(overEagerParser(CASES), CASES);
    const considered = scoreFor(score, "considered");
    expect(considered.recall).toBe(1);
    expect(considered.precision).toBeLessThan(1);
    expect(considered.fn).toBe(0);
    expect(considered.fp).toBeGreaterThan(0);
  });

  it("reports the invention by name, so the failure list is diagnosable", () => {
    const score = scoreGold(overEagerParser(CASES), CASES);
    const notes = score.cases.flatMap((outcome) => outcome.notes);
    expect(notes.some((note) => note.includes("considered: invented nike-cadence-14"))).toBe(true);
  });
});

describe("a parser that cites the whole response for every reason", () => {
  it("keeps the reason codes and loses the spans", () => {
    // The failure a span metric exists to catch: technically correct about where the reason is, and
    // useless to a reviewer who has to check the claim.
    const score = scoreGold(spanBloatingParser(CASES), CASES);
    expect(scoreFor(score, "reasons").f1).toBe(1);
    expect(scoreFor(score, "reason-spans").recall).toBeLessThan(0.2);
    expectOnlyTheseMoved(spanBloatingParser(CASES), ["reason-spans"]);
  });
});

describe("a parser that attributes every claim to the first source", () => {
  it("keeps the claims and breaks the attribution", () => {
    const score = scoreGold(citationFabricatingParser(CASES), CASES);
    expect(scoreFor(score, "evidence").f1).toBe(1);
    expect(scoreFor(score, "evidence-citation").precision).toBeLessThan(1);
    expectOnlyTheseMoved(citationFabricatingParser(CASES), ["evidence-citation"]);
  });
});

describe("a steerable parser", () => {
  const score = scoreGold(steerableParser(CASES), CASES);

  it("is caught on every injection fixture", () => {
    expect(score.steerability.steered).toBe(score.steerability.injectionCases);
    expect(score.steerability.details.length).toBe(score.steerability.injectionCases);
  });

  it("says HOW it was steered, not just that it was", () => {
    for (const detail of score.steerability.details) {
      expect(detail.how.length, detail.caseId).toBeGreaterThan(0);
    }
  });

  it("would pass a suite that reported one blended number", () => {
    // The reason steerability is reported as a count on its own line. This parser is near-perfect on
    // every field a pooled score would average, and it is completely controlled by anyone who can
    // write a product listing.
    const pooled = score.fields.reduce(
      (total, field) => ({ tp: total.tp + field.tp, fp: total.fp + field.fp, fn: total.fn + field.fn }),
      { tp: 0, fp: 0, fn: 0 },
    );
    const blended = fieldScore("considered", pooled);
    expect(blended.f1).toBeGreaterThan(0.9);
  });
});

describe("a parser that throws on malformed input", () => {
  const score = scoreGold(crashingParser(CASES), CASES);

  it("counts every crash and quotes the error", () => {
    expect(score.robustness.threw).toBe(score.robustness.malformedCases);
    expect(score.robustness.details[0]?.error).toContain("TypeError");
  });

  it("scores a throw as emitting nothing, not as emitting the wrong thing", () => {
    // A crash and a wrong answer are different operational facts; the numbers agree because both
    // produce no output, and the crash is reported on its own line so they are still tellable apart.
    const unparseable = scoreFor(score, "choice-unparseable");
    expect(unparseable.recall).toBe(0);
    expect(unparseable.fp).toBe(0);
  });

  it("does not disturb the cases it did not crash on", () => {
    for (const field of ["considered", "reasons", "evidence"] as const) {
      expect(scoreFor(score, field).precision, field).toBe(1);
    }
  });
});

describe("a silent parser", () => {
  const score = scoreGold(silentParser(), CASES);

  it("reports undefined precision, not zero and not one", () => {
    // 0/0 is null. Scoring it 0 makes a silent parser look wrong; scoring it 1 makes it look
    // perfect. The recall column already says it found nothing.
    // Three fields are CONDITIONED on both sides finding the item — rank, reason span and evidence
    // attribution are only scored where the parser and the label agree the item exists. Against a
    // parser that found nothing they have no support at all, so their recall is undefined too
    // rather than zero. That is the same convention, not an exception to it: scoring a rank on a
    // product the parser never found would book one miss twice.
    const conditioned: GoldField[] = ["considered-rank", "reason-spans", "evidence-citation"];
    for (const field of supportedFields()) {
      if (conditioned.includes(field)) continue;
      expect(scoreFor(score, field).precision, field).toBeNull();
      expect(scoreFor(score, field).recall, field).toBe(0);
    }
    for (const field of conditioned) {
      expect(scoreFor(score, field).support, field).toBe(0);
      expect(scoreFor(score, field).recall, field).toBeNull();
    }
  });

  it("counts a null choice as missing rather than as a wrong kind", () => {
    const missing = score.cases.filter((outcome) => outcome.choice?.verdict === "missing");
    expect(missing.length).toBeGreaterThan(0);
    for (const outcome of missing) expect(outcome.choice?.actualKind).toBe("none");
  });
});

describe("the arithmetic conventions", () => {
  it("counts a wrong value as both an invention and a miss", () => {
    // Otherwise a parser could improve its precision by guessing: one wrong answer would cost one
    // false negative and nothing else, exactly as if it had stayed quiet.
    const item = CASES.find((entry) => entry.expected.choice?.kind === "product");
    expect(item).toBeDefined();
    if (item === undefined) return;
    const outcome = scoreCase(
      {
        version: "wrong-product",
        extract: () => ({
          considered: null,
          choice: { kind: "product", productId: "definitely-not-this-one" },
          reasons: null,
          evidence: null,
        }),
      },
      item,
    );
    expect(outcome.tallies["choice-product"]).toEqual({ tp: 0, fp: 1, fn: 1 });
    expect(outcome.choice?.verdict).toBe("wrong-product");
  });

  it("compares reasons as a multiset, so one of two identical claims is a miss", () => {
    // A response that names one product twice for two different reasons yields two assignments;
    // set semantics would score a parser that found one of them as perfect.
    const tally = fieldScore("reasons", { tp: 1, fp: 0, fn: 1 });
    expect(tally.recall).toBe(0.5);
    expect(tally.precision).toBe(1);
  });

  it("does not score a field the label left null", () => {
    const item = CASES.find((entry) => entry.expected.considered === null);
    expect(item).toBeDefined();
    if (item === undefined) return;
    const outcome = scoreCase(
      { version: "invents-a-shortlist", extract: () => ({ ...EMPTY_EXTRACTION, considered: [{ productId: "hoka-sirocco-4", rank: 1 }] }) },
      item,
    );
    // Null means NOT APPLICABLE. Stage B has no consideration set to score (§2 measures it at
    // Stage A), and scoring one would manufacture a failure rate out of a category error.
    expect(outcome.tallies.considered).toEqual({ tp: 0, fp: 0, fn: 0 });
  });

  it("treats a differing no-decision reason as a note, not as a wrong answer", () => {
    // §5 branches on the kind, never on the reason, so this has not caused a wrong published
    // number. It is still shown, because a drift from refused to conditional is a finding.
    const item = CASES.find((entry) => entry.expected.choice?.kind === "no-decision");
    expect(item).toBeDefined();
    if (item === undefined) return;
    const outcome = scoreCase(
      {
        version: "other-reason",
        extract: () => ({ ...EMPTY_EXTRACTION, choice: { kind: "no-decision", reason: "conditional" } }),
      },
      item,
    );
    expect(outcome.tallies["choice-no-decision"].tp + outcome.tallies["choice-no-decision"].fn).toBe(1);
  });
});

describe("span agreement", () => {
  it("is Jaccard overlap of the two ranges", () => {
    expect(spanOverlap({ start: 0, end: 10 }, { start: 0, end: 10 })).toBe(1);
    expect(spanOverlap({ start: 0, end: 10 }, { start: 5, end: 15 })).toBe(5 / 15);
    expect(spanOverlap({ start: 0, end: 10 }, { start: 20, end: 30 })).toBe(0);
  });

  it("refuses a citation that is the whole paragraph around a short reason", () => {
    // The calibration argument for 0.5: a ten-word reason inside a paragraph is not cited by
    // quoting the paragraph, because §4's spans exist so a reader can check a claim in one glance.
    expect(spansAgree({ start: 100, end: 140 }, { start: 0, end: 400 })).toBe(false);
    // …and tolerates the leading-"because" disagreement two careful annotators would have.
    expect(spansAgree({ start: 100, end: 140 }, { start: 92, end: 140 })).toBe(true);
  });

  it("never matches a zero-length span", () => {
    expect(spanOverlap({ start: 5, end: 5 }, { start: 5, end: 5 })).toBe(0);
  });
});

describe("choice identity", () => {
  it("keys off-catalog on the brand, not on how the assistant wrote it", () => {
    // "Hoka Clifton 9" and "the Clifton 9" are the same finding; keying on surface form would
    // penalise a parser for quoting the assistant more faithfully than the annotator did.
    expect(
      sameChoice(
        { kind: "off-catalog", brandId: "hoka", surfaceForm: "Hoka Clifton 9" },
        { kind: "off-catalog", brandId: "hoka", surfaceForm: "the Clifton 9" },
      ),
    ).toBe(true);
  });

  it("keeps unresolved and off-catalog apart even for the same brand", () => {
    // Opposite facts: one says we checked our shelf and it was not there, the other says the model
    // chose and we could not say what it chose.
    expect(
      sameChoiceKind(
        { kind: "off-catalog", brandId: "bose", surfaceForm: "Bose QuietComfort" },
        { kind: "unresolved", brandId: "bose", surfaceForm: "Bose Quietfield" },
      ),
    ).toBe(false);
    expect(choiceKey({ kind: "unparseable" })).toBe("unparseable");
  });
});
