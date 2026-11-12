import { describe, expect, it } from "vitest";
import { canaryFingerprint } from "./select";
import {
  dayStatistic,
  enrollReference,
  MIN_REFERENCE_STABILITY,
  NO_DECISION,
} from "./statistic";
import type { CanaryObservation, CanarySet } from "./types";

const PANEL = ["sc-01", "sc-02", "sc-03", "sc-04", "sc-05"];
const set: CanarySet = {
  version: "canary-1",
  perCluster: 1,
  scenarioIds: PANEL,
  fingerprint: canaryFingerprint(PANEL),
};

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);

type Choice = string | null;

/** `choose(dayIndex, scenarioId, repeat)` returns the chosen id, or null for a no-decision. */
function build(
  dayCount: number,
  choose: (dayIndex: number, scenarioId: string, repeat: number) => Choice,
  repeats = 3,
  provider = "perplexity",
): CanaryObservation[] {
  const out: CanaryObservation[] = [];
  for (let d = 0; d < dayCount; d += 1) {
    for (const scenarioId of PANEL) {
      for (let r = 1; r <= repeats; r += 1) {
        out.push({
          date: day(d),
          provider,
          scenarioId,
          repeat: r,
          chosenProductId: choose(d, scenarioId, r),
        });
      }
    }
  }
  return out;
}

/** Every scenario has one stable answer, `${id}-A`. */
const stable = (_d: number, scenarioId: string) => `${scenarioId}-A`;

describe("reference enrollment", () => {
  it("freezes the modal choice over the enrollment window and never moves it", () => {
    /* Day 9 onward the assistant switches. The reference must still be the enrolled answer —
       a rolling reference would chase the model and erase the very step we are looking for. */
    const observations = build(12, (d, id) => (d < 9 ? `${id}-A` : `${id}-B`));
    const reference = enrollReference(set, observations, "perplexity");

    expect(reference.enrollmentDays).toEqual([0, 1, 2, 3, 4, 5, 6].map(day));
    expect(reference.panel).toEqual(PANEL);
    for (const id of PANEL) expect(reference.choices[id]).toBe(`${id}-A`);

    expect(dayStatistic(reference, observations, day(8)).value).toBe(1);
    expect(dayStatistic(reference, observations, day(10)).value).toBe(0);
  });

  it("treats a reliable refusal as a reference, so starting to commit is a change", () => {
    const observations = build(10, (d, id) => (id === "sc-03" ? null : `${id}-A`));
    const reference = enrollReference(set, observations, "perplexity");
    expect(reference.choices["sc-03"]).toBe(NO_DECISION);

    const committing = build(10, (d, id) => (id === "sc-03" && d >= 7 ? "sc-03-A" : id === "sc-03" ? null : `${id}-A`));
    expect(dayStatistic(reference, committing, day(8)).value).toBeCloseTo(0.8, 10);
  });

  it("excludes a scenario whose enrolled winner is a coin flip", () => {
    /* sc-02 alternates by repeat: no majority, so it contributes variance forever and signal
       only under a large change. It is dropped, and dropping it is recorded. */
    const observations = build(10, (d, id, r) => (id === "sc-02" ? `sc-02-${r % 2 ? "A" : "B"}` : `${id}-A`), 2);
    const reference = enrollReference(set, observations, "perplexity");
    expect(reference.unstable).toEqual(["sc-02"]);
    expect(reference.panel).not.toContain("sc-02");
    /* An exact 50/50 split is not a majority: the mode would be settled by the tie-break. */
    expect(MIN_REFERENCE_STABILITY).toBe(0.5);

    /* And it is gone from the denominator too — its absence must not read as lost coverage. */
    expect(dayStatistic(reference, observations, day(8)).coverage).toBe(1);
  });

  it("records a scenario that never produced a usable capture during enrollment", () => {
    const observations = build(10, stable).map((o) =>
      o.scenarioId === "sc-04" ? { ...o, providerFailure: true } : o,
    );
    const reference = enrollReference(set, observations, "perplexity");
    expect(reference.unresolved).toEqual(["sc-04"]);
    expect(reference.panel).toEqual(["sc-01", "sc-02", "sc-03", "sc-05"]);
  });

  it("refuses to freeze a reference on a short window", () => {
    expect(() => enrollReference(set, build(3, stable), "perplexity")).toThrow(/need 7/);
  });

  it("ignores other providers entirely", () => {
    const mine = build(8, stable, 3, "perplexity");
    const theirs = build(8, (_d, id) => `${id}-Z`, 3, "chatgpt");
    const reference = enrollReference(set, [...mine, ...theirs], "perplexity");
    for (const id of PANEL) expect(reference.choices[id]).toBe(`${id}-A`);
    expect(dayStatistic(reference, [...mine, ...theirs], day(7)).value).toBe(1);
  });
});

describe("the daily statistic", () => {
  const observations = build(8, stable);
  const reference = enrollReference(set, observations, "perplexity");

  it("drops provider failures instead of scoring them as disagreement", () => {
    /* An outage on our side is not the model behaving differently. If it scored as disagreement,
       every rate-limited afternoon would read as a transition. */
    const withFailure = observations.map((o) =>
      o.date === day(7) && o.scenarioId === "sc-01" && o.repeat === 1
        ? { ...o, providerFailure: true, chosenProductId: null }
        : o,
    );
    const stat = dayStatistic(reference, withFailure, day(7));
    expect(stat.value).toBe(1);
    expect(stat.attempts).toBe(14);
    expect(stat.coverage).toBe(1);
  });

  it("scores an explicit no-decision as disagreement", () => {
    const hedging = observations.map((o) =>
      o.date === day(7) && o.scenarioId === "sc-01" ? { ...o, chosenProductId: null } : o,
    );
    expect(dayStatistic(reference, hedging, day(7)).value).toBeCloseTo(0.8, 10);
  });

  it("reports no value at all when too little of the panel reported", () => {
    /* A thin day is a GAP, not a low reading. Scoring 2 of 5 scenarios as if it were the panel
       publishes a number whose movement is the sample, not the model. */
    const thin = observations.filter(
      (o) => o.date !== day(7) || o.scenarioId === "sc-01" || o.scenarioId === "sc-02",
    );
    const stat = dayStatistic(reference, thin, day(7));
    expect(stat.value).toBeNull();
    expect(stat.coverage).toBeCloseTo(0.4, 10);
  });

  it("exposes per-scenario clusters, sorted, for the interval", () => {
    const stat = dayStatistic(reference, observations, day(7));
    expect(stat.clusters.map((c) => c.scenarioId)).toEqual(PANEL);
    expect(stat.clusters.every((c) => c.denominator === 3)).toBe(true);
  });
});
