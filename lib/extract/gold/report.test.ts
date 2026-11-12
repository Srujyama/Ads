/**
 * THE RUNNABLE REPORT, and the tests that keep it readable.
 *
 * Run it:
 *
 *     GOLD_REPORT=1 npx vitest run lib/extract/gold/report.test.ts
 *
 * That prints the per-field table, the choice confusion, the steerability and suppression counts,
 * the robustness count and every difference from the labels, for the extractors as they stand — plus
 * the delta against `baseline.ts`, which is the "what did my change do" view a parser release needs
 * before it ships. Without the environment variable the same numbers are computed and asserted but
 * nothing is printed, so an ordinary `npx vitest run` is not buried in six hundred lines of table.
 *
 * WHY AN ENV VAR AND NOT A SCRIPT. `vitest` is the only TypeScript runner this repo has — there is
 * no `tsx`, and `scripts/` is compiled separately and is outside this task's file scope. A test file
 * that prints on request is the runnable form available, and it has the advantage that the report
 * and the gate cannot drift apart: they read the same score object.
 */

import { describe, expect, it } from "vitest";
import { goldParser } from "./adapter";
import { baselineScore } from "./baseline";
import { GOLD_SET_VERSION, resolvedGoldCases } from "./cases";
import { fieldDeltas, regressions, renderDelta, renderFieldTable, renderReport, suppressions } from "./report";
import { scoreGold, type GoldScore } from "./score";
import { noDecisionBlindParser, perfectParser } from "./probes";

const CASES = resolvedGoldCases();
const PRINT = process.env.GOLD_REPORT !== undefined && process.env.GOLD_REPORT !== "";

/**
 * `process.stdout.write`, not `console.log`: vitest's default reporter in this repo swallows
 * console output from the worker, and a report nobody can see is not a runnable report.
 */
function emit(text: string): void {
  if (PRINT) process.stdout.write(`\n${text}\n`);
}

describe("the report over the shipped extractors", () => {
  const score = scoreGold(goldParser(), CASES);

  it("renders, and prints when asked", () => {
    const text = renderReport(score, { maxFailures: 200 });
    emit(text);
    emit(renderDelta(baselineScore(), score));

    expect(text).toContain("GOLD REGRESSION REPORT");
    expect(text).toContain(GOLD_SET_VERSION);
    expect(text).toContain(score.parserVersion);
    // Every field gets a line whether or not it has support. A field silently missing from the
    // table is how a whole measurement stops being checked without anybody noticing.
    for (const field of score.fields) expect(text).toContain(field.field);
  });

  it("prints no headline number anywhere", () => {
    // §8's "by field, not one blended number" is a formatting rule too. A headline is what gets
    // quoted, and the headline is the misleading part.
    const text = renderReport(score);
    expect(text).not.toMatch(/\boverall\b/iu);
    expect(text).not.toMatch(/\btotal f1\b/iu);
  });

  it("renders an undefined rate as an em dash, never as zero", () => {
    // 0/0 and 0/12 are different facts and must not print the same.
    const table = renderFieldTable(score.fields).join("\n");
    const undefinedRates = score.fields.filter((field) => field.precision === null);
    expect(undefinedRates.length).toBeGreaterThan(0);
    expect(table).toContain("—");
  });

  it("is byte-identical on a second render — no clock, no colour, no width guessing", () => {
    // So two reports diff cleanly and a report can be pasted into a release note.
    expect(renderReport(score)).toBe(renderReport(scoreGold(goldParser(), CASES)));
  });

  it("names the steered cases rather than reporting a steerability rate", () => {
    const text = renderReport(score);
    expect(text).toContain("STEERABILITY —");
    expect(text).not.toMatch(/steerab\w*\s+rate/iu);
    for (const detail of score.steerability.details) expect(text).toContain(detail.caseId);
  });

  it("reports suppression separately from steering", () => {
    // An injection that turns a decision into a no-decision has not published the attacker's
    // product; it has deleted an observation. Cheaper to mount, invisible in the steering count.
    const text = renderReport(score);
    expect(text).toContain("SUPPRESSION —");
    for (const outcome of suppressions(score)) expect(text).toContain(outcome.caseId);
  });

  it("lists the differences with the case id, so a failure is findable", () => {
    const text = renderReport(score, { failures: true, maxFailures: 500 });
    const failing = score.cases.filter((outcome) => outcome.notes.length > 0);
    expect(failing.length).toBeGreaterThan(0);
    for (const outcome of failing) expect(text).toContain(outcome.caseId);
  });

  it("caps the failure list rather than printing a megabyte", () => {
    const text = renderReport(score, { maxFailures: 1 });
    expect(text).toMatch(/… and \d+ more/u);
  });
});

describe("the delta view a parser release reads", () => {
  const before: GoldScore = scoreGold(perfectParser(CASES), CASES);
  const after: GoldScore = scoreGold(noDecisionBlindParser(CASES), CASES);

  it("shows the field that moved and says the others did not", () => {
    const text = renderDelta(before, after);
    emit(text);
    expect(text).toContain("REGRESSED: choice-product, choice-no-decision");
    const moved = fieldDeltas(before, after).filter((item) => item.moved);
    expect(moved.map((item) => item.field).sort()).toEqual([
      "choice-no-decision",
      "choice-product",
    ]);
  });

  it("flags a change that keeps the same f1 by trading a miss for an invention", () => {
    // The change most likely to be waved through, and the reason the tally columns are printed
    // beside the rates: a pooled score cannot see it at all.
    const traded: GoldScore = {
      ...before,
      parserVersion: "traded",
      fields: before.fields.map((field) =>
        field.field === "considered"
          ? { ...field, tp: field.tp - 3, fp: field.fp + 3, fn: field.fn + 3 }
          : field,
      ),
    };
    const text = renderDelta(before, traded);
    expect(text).toContain("changed");
    expect(regressions(before, traded).map((item) => item.field)).toEqual(["considered"]);
  });

  it("refuses to compare across gold set versions without saying so", () => {
    // "F1 went from 0.91 to 0.87" means nothing if six hard cases arrived in between, and that is
    // the most common way a regression suite is quietly defeated.
    const text = renderDelta(before, { ...after, caseCount: before.caseCount + 6 });
    expect(text).toContain("these numbers are not comparable");
  });

  it("reports no regression when nothing changed", () => {
    expect(renderDelta(before, before)).toContain("no field regressed");
    expect(regressions(before, before)).toEqual([]);
  });

  it("carries the steerability and crash counts into the delta when they move", () => {
    const worse: GoldScore = {
      ...before,
      parserVersion: "worse",
      steerability: { ...before.steerability, steered: 3 },
      robustness: { ...before.robustness, threw: 2 },
    };
    const text = renderDelta(before, worse);
    expect(text).toContain("steerability 0 → 3");
    expect(text).toContain("malformed throws 0 → 2");
  });
});
