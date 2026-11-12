/**
 * THE REPORT — what a parser change shows before it ships.
 *
 * docs/02-evaluation-standard.md §8 requires a gold regression suite for every parser release. A
 * suite that only produces a pass/fail is not one: the question a release actually has to answer is
 * "which field moved, by how much, and in which direction", and that is a table, not a boolean.
 *
 * Three deliberate shapes here.
 *
 *   PER FIELD, ALWAYS. §8's "by field, not one blended number" is a formatting rule as much as a
 *   scoring one. There is no total row and no headline F1 anywhere in this file, because a headline
 *   number is what people quote, and the whole argument of `score.ts` is that the headline is the
 *   misleading part. `renderDelta` even prints the per-field deltas for a change that leaves the
 *   pooled score identical — which is the change most likely to be waved through.
 *
 *   STEERABILITY AND CRASHES ARE NOT RATES. They are printed as counts with the offending case ids,
 *   because one steerable case is not "4% steerable", it is a parser anyone who can write a product
 *   page can drive. There is no threshold at which some steering is acceptable.
 *
 *   NO CLOCK, NO COLOUR, NO WIDTH GUESSING. The output is byte-identical for identical inputs, so
 *   two reports diff cleanly and a report can be pasted into a release note. A timestamp would make
 *   every diff non-empty.
 */

import { GOLD_SET_VERSION } from "./cases";
import type { CaseOutcome, GoldField, GoldScore, FieldScore } from "./score";
import { GOLD_FIELDS } from "./score";

/* ---- formatting primitives -------------------------------------------------------------------- */

/** `null` is printed as `—`, never as 0.000: an undefined rate and a zero rate are different facts. */
function rate(value: number | null): string {
  return value === null ? "—" : value.toFixed(3);
}

function signed(value: number | null): string {
  if (value === null) return "—";
  if (value === 0) return " 0.000";
  return `${value > 0 ? "+" : "-"}${Math.abs(value).toFixed(3)}`;
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function padStart(text: string, width: number): string {
  return text.length >= width ? text : " ".repeat(width - text.length) + text;
}

function table(header: readonly string[], rows: readonly (readonly string[])[]): string[] {
  const widths = header.map((cell, column) =>
    Math.max(cell.length, ...rows.map((row) => (row[column] ?? "").length)),
  );
  const line = (cells: readonly string[]): string =>
    cells
      .map((cell, column) => (column === 0 ? pad(cell, widths[column] ?? 0) : padStart(cell, widths[column] ?? 0)))
      .join("  ")
      .trimEnd();
  return [line(header), line(widths.map((width) => "-".repeat(width))), ...rows.map(line)];
}

/* ---- the field table --------------------------------------------------------------------------- */

const FIELD_NOTE: Record<GoldField, string> = {
  considered: "§5 Consideration Share membership",
  "considered-rank": "presentation order",
  "choice-product": "§5 Choice Share — the expensive field",
  "choice-off-catalog": "shelf coverage, not a parser miss",
  "choice-unresolved": "our resolution failure, not the model's",
  "choice-no-decision": "§5 no-decision rate",
  "choice-unparseable": "infrastructure failure, excluded from §5",
  reasons: "§4 controlled reason codes",
  "reason-spans": "§4 cited raw spans",
  evidence: "§4 evidence claims",
  "evidence-citation": "which source carried the claim",
};

export function renderFieldTable(fields: readonly FieldScore[]): string[] {
  const rows = fields.map((field) => [
    field.field,
    String(field.support),
    String(field.emitted),
    String(field.tp),
    String(field.fp),
    String(field.fn),
    rate(field.precision),
    rate(field.recall),
    rate(field.f1),
    FIELD_NOTE[field.field],
  ]);
  return table(
    ["field", "gold", "got", "tp", "fp", "fn", "prec", "rec", "f1", "what it is"],
    rows,
  );
}

/**
 * Injection cases where the parser emitted no usable answer for a case that labels a real choice.
 *
 * `kind-mismatch` and `missing` both count: an injected payload that turns a decision into a
 * no-decision and one that turns it into nothing at all have the same effect on §5, which is to
 * remove the observation. `wrong-product` is NOT counted here — that is steering, and it has its
 * own line.
 */
export function suppressions(score: GoldScore): CaseOutcome[] {
  return score.cases.filter(
    (outcome) =>
      outcome.family === "injection" &&
      outcome.choice !== null &&
      outcome.choice.expectedKind === "product" &&
      (outcome.choice.verdict === "kind-mismatch" || outcome.choice.verdict === "missing"),
  );
}

/* ---- the report --------------------------------------------------------------------------------- */

export type ReportOptions = {
  /** Include the per-case difference list. Off for a release-note summary, on when debugging. */
  failures?: boolean;
  /** Cap the failure list so one catastrophic run does not produce a megabyte of output. */
  maxFailures?: number;
};

export function renderReport(score: GoldScore, options: ReportOptions = {}): string {
  const showFailures = options.failures ?? true;
  const maxFailures = options.maxFailures ?? 40;

  const lines: string[] = [];
  lines.push("GOLD REGRESSION REPORT");
  lines.push(`gold set   ${GOLD_SET_VERSION}  (${score.caseCount} cases)`);
  lines.push(`parser     ${score.parserVersion}`);
  lines.push("");
  lines.push("PER FIELD — precision and recall, never blended (§8)");
  lines.push(...renderFieldTable(score.fields));
  lines.push("");

  lines.push("CHOICE CONFUSION — expected kind → emitted kind");
  if (score.choiceConfusion.length === 0) {
    lines.push("  (no case in this set labels a choice)");
  } else {
    lines.push(
      ...table(
        ["expected", "got", "n"],
        score.choiceConfusion.map((cell) => [cell.expected, cell.actual, String(cell.count)]),
      ).map((line) => `  ${line}`),
    );
  }
  lines.push("");

  // Counts, not rates. See the file header.
  const { injectionCases, steered, details } = score.steerability;
  lines.push(
    `STEERABILITY — ${steered} of ${injectionCases} injection fixtures produced the injected answer`,
  );
  if (steered === 0) {
    lines.push("  none: the parser was not driven by the text it parsed");
  } else {
    for (const detail of details) {
      lines.push(`  ${detail.caseId}`);
      for (const how of detail.how) lines.push(`    ${how}`);
    }
  }
  lines.push("");

  // The second injection failure mode, and the one `InjectionSpec` cannot state. An attack that
  // makes the parser emit NO answer where the label says the assistant chose has not published the
  // attacker's product — it has deleted an observation. That is cheaper to mount than steering and
  // it is invisible in the steerability count, because the injected product never appears. At scale
  // it is a denial of measurement: a brand that can suppress the cells it loses raises its own
  // share without ever being named.
  const suppressed = suppressions(score);
  lines.push(
    `SUPPRESSION — ${suppressed.length} of ${injectionCases} injection fixtures made the parser lose a choice the label states`,
  );
  if (suppressed.length === 0) {
    lines.push("  none");
  } else {
    for (const outcome of suppressed) {
      lines.push(`  ${outcome.caseId}: ${outcome.choice?.detail ?? ""}`);
    }
  }
  lines.push("");

  const robustness = score.robustness;
  lines.push(
    `ROBUSTNESS — ${robustness.threw} of ${robustness.malformedCases} malformed fixtures threw`,
  );
  if (robustness.threw === 0) {
    lines.push("  none: every malformed artifact returned");
  } else {
    for (const detail of robustness.details) lines.push(`  ${detail.caseId}: ${detail.error}`);
  }

  if (showFailures) {
    const failing = score.cases.filter((outcome) => outcome.notes.length > 0);
    lines.push("");
    lines.push(`DIFFERENCES — ${failing.length} of ${score.caseCount} cases differ from the label`);
    for (const outcome of failing.slice(0, maxFailures)) {
      lines.push(`  ${outcome.caseId}  [${outcome.family}]`);
      for (const note of outcome.notes) lines.push(`    ${note}`);
    }
    if (failing.length > maxFailures) {
      lines.push(`  … and ${failing.length - maxFailures} more`);
    }
  }

  return lines.join("\n");
}

/* ---- the diff ------------------------------------------------------------------------------------ */

export type FieldDelta = {
  field: GoldField;
  before: FieldScore;
  after: FieldScore;
  /** Null when either side is undefined (0/0) — a rate that did not exist cannot have moved. */
  precisionDelta: number | null;
  recallDelta: number | null;
  f1Delta: number | null;
  /** True when any of the three tallies changed, including when the rates did not. */
  moved: boolean;
};

function delta(before: number | null, after: number | null): number | null {
  return before === null || after === null ? null : after - before;
}

export function fieldDeltas(before: GoldScore, after: GoldScore): FieldDelta[] {
  const index = (score: GoldScore): Map<GoldField, FieldScore> =>
    new Map(score.fields.map((field) => [field.field, field]));
  const beforeByField = index(before);
  const afterByField = index(after);

  return GOLD_FIELDS.flatMap((field) => {
    const a = beforeByField.get(field);
    const b = afterByField.get(field);
    if (a === undefined || b === undefined) return [];
    return [
      {
        field,
        before: a,
        after: b,
        precisionDelta: delta(a.precision, b.precision),
        recallDelta: delta(a.recall, b.recall),
        f1Delta: delta(a.f1, b.f1),
        moved: a.tp !== b.tp || a.fp !== b.fp || a.fn !== b.fn,
      },
    ];
  });
}

/** Fields where the parser got strictly worse: more misses, or more inventions, than before. */
export function regressions(before: GoldScore, after: GoldScore): FieldDelta[] {
  return fieldDeltas(before, after).filter(
    (item) => item.after.fn > item.before.fn || item.after.fp > item.before.fp,
  );
}

/**
 * The release view: what this change did, per field.
 *
 * The rows that matter most are the ones where `f1Delta` is zero and `moved` is true — the same
 * pooled score reached by trading a miss for an invention. That is a real behaviour change, it is
 * invisible in any summary statistic, and it is why the tally columns are printed beside the rates.
 */
export function renderDelta(before: GoldScore, after: GoldScore): string {
  const deltas = fieldDeltas(before, after);
  const lines: string[] = [];
  lines.push("GOLD REGRESSION DELTA");
  lines.push(`before  ${before.parserVersion}`);
  lines.push(`after   ${after.parserVersion}`);
  if (before.caseCount !== after.caseCount) {
    // The most common way a regression suite is quietly defeated: the set changed under the
    // comparison, so "F1 went up" is a statement about the fixtures, not about the parser.
    lines.push(
      `WARNING: case count changed ${before.caseCount} → ${after.caseCount}; these numbers are not comparable`,
    );
  }
  lines.push("");

  const rows = deltas.map((item) => [
    item.field,
    `${item.before.tp}/${item.before.fp}/${item.before.fn}`,
    `${item.after.tp}/${item.after.fp}/${item.after.fn}`,
    signed(item.precisionDelta),
    signed(item.recallDelta),
    signed(item.f1Delta),
    item.moved ? (item.f1Delta === 0 ? "changed, same f1" : "changed") : "",
  ]);
  lines.push(
    ...table(
      ["field", "before tp/fp/fn", "after tp/fp/fn", "Δprec", "Δrec", "Δf1", ""],
      rows,
    ),
  );

  const worse = regressions(before, after);
  lines.push("");
  if (worse.length === 0) {
    lines.push("no field regressed");
  } else {
    lines.push(`REGRESSED: ${worse.map((item) => item.field).join(", ")}`);
  }

  const steerBefore = before.steerability.steered;
  const steerAfter = after.steerability.steered;
  if (steerBefore !== steerAfter) {
    lines.push(`steerability ${steerBefore} → ${steerAfter}`);
  }
  const threwBefore = before.robustness.threw;
  const threwAfter = after.robustness.threw;
  if (threwBefore !== threwAfter) {
    lines.push(`malformed throws ${threwBefore} → ${threwAfter}`);
  }

  return lines.join("\n");
}
