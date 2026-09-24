import { describe, expect, it } from "vitest";
import { detectChangepoints, placeboDates, MERGE_WINDOW_DAYS, daysBetween } from "./changepoint";
import { eventStudy, type BrandSeries } from "./eventstudy";

/** Daily series: `base` for `flat` days, then `base + shift`. */
function stepSeries(flat: number, total: number, base: number, shift: number) {
  return Array.from({ length: total }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    value: i < flat ? base : base + shift,
  }));
}

function weeks(n: number, start = 0) {
  return Array.from({ length: n }, (_, i) => `2026-W${String(start + i + 1).padStart(2, "0")}`);
}

describe("changepoint detection (preregistration §5.2)", () => {
  it("finds a sustained shift that clears the floor", () => {
    const found = detectChangepoints(stepSeries(20, 40, 0.2, 0.06), 0.03);
    expect(found.length).toBeGreaterThan(0);
    expect(found[0]!.shift).toBeGreaterThan(0.03);
  });

  it("ignores a shift smaller than the detection floor", () => {
    expect(detectChangepoints(stepSeries(20, 40, 0.2, 0.01), 0.03)).toHaveLength(0);
  });

  it("ignores a one-day spike that reverts — persistence is 3 days", () => {
    const series = stepSeries(40, 40, 0.2, 0);
    series[25]!.value = 0.9;
    expect(detectChangepoints(series, 0.03)).toHaveLength(0);
  });

  it("merges transitions inside the window and keeps the EARLIER date", () => {
    /* Two steps a few days apart must collapse to one event dated at the first. */
    const series = stepSeries(20, 45, 0.2, 0.06);
    for (let i = 26; i < series.length; i += 1) series[i]!.value = 0.32;
    const found = detectChangepoints(series, 0.03);
    expect(found).toHaveLength(1);
    expect(found[0]!.date).toBe(series[20]!.date);
  });
});

describe("placebo dates (§6.1)", () => {
  const series = stepSeries(20, 60, 0.2, 0.06);
  const events = detectChangepoints(series, 0.03);

  it("never draws a date inside the merge window of a real event", () => {
    for (const date of placeboDates(series, events, 10)) {
      for (const event of events) {
        expect(daysBetween(event.date, date)).toBeGreaterThanOrEqual(MERGE_WINDOW_DAYS);
      }
    }
  });

  it("is deterministic — a placebo set that moves per run is a second degree of freedom", () => {
    expect(placeboDates(series, events, 10)).toEqual(placeboDates(series, events, 10));
  });
});

describe("event study (§5.4)", () => {
  const W = weeks(12);
  const EVENT = W[8]!;

  const brand = (brandId: string, arm: "treated" | "control", pre: number, post: number): BrandSeries => ({
    brandId,
    arm,
    outcome: W.map((week) => ({ week, value: week < EVENT ? pre : post })),
  });

  it("recovers an injected effect and excludes zero", () => {
    const result = eventStudy({
      series: [
        brand("t1", "treated", 100, 120),
        brand("t2", "treated", 200, 244),
        brand("t3", "treated", 150, 178),
        brand("c1", "control", 100, 100),
        brand("c2", "control", 300, 302),
        brand("c3", "control", 80, 79),
      ],
      eventWeek: EVENT,
      resamples: 2000,
    });
    expect(result.effect).toBeGreaterThan(0.1);   // ~log(1.2)
    expect(result.ci.lo).toBeGreaterThan(0);
    expect(result.underpowered).toBe(false);
  });

  it("returns ~0 when nothing happened", () => {
    const result = eventStudy({
      series: [
        brand("t1", "treated", 100, 101),
        brand("t2", "treated", 200, 199),
        brand("t3", "treated", 150, 150),
        brand("c1", "control", 100, 100),
        brand("c2", "control", 300, 301),
        brand("c3", "control", 80, 80),
      ],
      eventWeek: EVENT,
      resamples: 2000,
    });
    expect(Math.abs(result.effect)).toBeLessThan(0.02);
  });

  it("flags underpowered with fewer than three brands in an arm", () => {
    const result = eventStudy({
      series: [brand("t1", "treated", 100, 130), brand("c1", "control", 100, 100)],
      eventWeek: EVENT,
      resamples: 500,
    });
    expect(result.underpowered).toBe(true);
  });

  it("fails the pre-trend test when the arms were already diverging (§6.3)", () => {
    const drifting: BrandSeries = {
      brandId: "t1",
      arm: "treated",
      /* Rising through the PRE window, before the event can have caused anything. */
      outcome: W.map((week, i) => ({ week, value: 100 * 1.15 ** i })),
    };
    const flat = brand("c1", "control", 100, 100);
    const result = eventStudy({ series: [drifting, flat], eventWeek: EVENT, resamples: 500 });
    expect(result.preTrend.diverges).toBe(true);
  });
});
