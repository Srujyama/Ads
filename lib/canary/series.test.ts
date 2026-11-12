import { describe, expect, it } from "vitest";
import { detectChangepoints } from "../calibration/changepoint";
import { hashSeed, Rng } from "../corpus/rng";
import { canaryFingerprint } from "./select";
import {
  buildCanarySeries,
  dailySeries,
  detectCanaryChangepoints,
  MAX_MISSING_DAYS_IN_SEGMENT,
  segmentSeries,
} from "./series";
import type { CanaryObservation, CanarySet } from "./types";

const PANEL = Array.from({ length: 24 }, (_, i) => `sc-${String(i + 1).padStart(2, "0")}`);
const set: CanarySet = {
  version: "canary-1",
  perCluster: 2,
  scenarioIds: PANEL,
  fingerprint: canaryFingerprint(PANEL),
};

const PROVIDER = "perplexity";
const REPEATS = 3;
const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);

type Plan = {
  days: number;
  /** Day index from which `flipFraction` of the panel starts answering differently. */
  flipDay?: number;
  flipFraction?: number;
  /** Probability a repeat lands on the scenario's intended answer. The rest is run-to-run churn. */
  agree?: number;
  /** Day indices that produced no captures at all. */
  skip?: number[];
};

/**
 * A synthetic canary log. Every draw is seeded from (date, scenario, repeat), so the fixture is
 * reproducible and a test that passes here passes for the same reason on the next machine.
 */
function build(plan: Plan): CanaryObservation[] {
  const { days, flipDay, flipFraction = 0, agree = 0.95, skip = [] } = plan;
  const flipped = new Set(PANEL.slice(0, Math.round(PANEL.length * flipFraction)));
  const skipped = new Set(skip);
  const out: CanaryObservation[] = [];

  for (let d = 0; d < days; d += 1) {
    if (skipped.has(d)) continue;
    for (const scenarioId of PANEL) {
      const intended =
        flipDay !== undefined && d >= flipDay && flipped.has(scenarioId)
          ? `${scenarioId}-B`
          : `${scenarioId}-A`;
      for (let repeat = 1; repeat <= REPEATS; repeat += 1) {
        const rng = new Rng(hashSeed(`${day(d)}:${scenarioId}:${repeat}`));
        out.push({
          date: day(d),
          provider: PROVIDER,
          scenarioId,
          repeat,
          chosenProductId: rng.next() < agree ? intended : `${scenarioId}-X`,
        });
      }
    }
  }
  return out;
}

describe("building the daily series", () => {
  const series = buildCanarySeries(set, build({ days: 30 }), PROVIDER);

  it("excludes the enrollment days, because agreement on them is biased upward by construction", () => {
    expect(series.reference.enrollmentDays).toHaveLength(7);
    expect(series.points[0]!.date).toBe(day(7));
    expect(series.points).toHaveLength(23);
  });

  it("emits the shape detectChangepoints consumes", () => {
    const bare = dailySeries(series);
    expect(bare[0]).toEqual({ date: day(7), value: series.points[0]!.value });
    expect(bare.every((p) => typeof p.value === "number" && p.value >= 0 && p.value <= 1)).toBe(true);
  });

  it("derives the floor from the measurement's own interval, not from taste", () => {
    expect(series.detectionFloor).toBeGreaterThan(0);
    const widths = series.points.map((p) => p.halfWidth).sort((a, b) => a - b);
    expect(series.detectionFloor).toBeCloseTo(widths[Math.floor(widths.length / 2)]!, 12);
  });

  it("is byte-identical across runs on the same input", () => {
    /* The seed for every interval is derived from the day's identity, so a backfill and an
       incremental run must produce the same file. */
    const again = buildCanarySeries(set, build({ days: 30 }), PROVIDER);
    expect(JSON.stringify(again)).toBe(JSON.stringify(series));
  });
});

describe("detecting a behaviour change", () => {
  it("finds a deliberately injected change, dated at the first changed day", () => {
    const observations = build({ days: 55, flipDay: 31, flipFraction: 0.5 });
    const series = buildCanarySeries(set, observations, PROVIDER);
    const events = detectCanaryChangepoints(series);

    expect(events).toHaveLength(1);
    expect(events[0]!.date).toBe(day(31));
    expect(events[0]!.shift).toBeLessThan(-series.detectionFloor);
  });

  it("does not fire on run-to-run churn alone", () => {
    /* Same panel, same noise process, no change in what the assistant is doing. Anything found
       here is the detector inventing events for the calibration study to explain. */
    expect(detectCanaryChangepoints(buildCanarySeries(set, build({ days: 60 }), PROVIDER))).toEqual([]);
  });

  it("does not fire on a change smaller than the floor", () => {
    /* One scenario in twenty-four flips: real, but under the resolution this panel buys. The
       canary is the instrument for abrupt change; the weekly benchmark is the one for small. */
    const series = buildCanarySeries(set, build({ days: 55, flipDay: 31, flipFraction: 1 / 24 }), PROVIDER);
    expect(detectCanaryChangepoints(series)).toEqual([]);
  });
});

describe("gaps", () => {
  const OUTAGE = Array.from({ length: 10 }, (_, i) => 32 + i);
  const observations = build({ days: 56, flipDay: 42, flipFraction: 0.5, skip: OUTAGE });
  const series = buildCanarySeries(set, observations, PROVIDER);

  it("lists missing days instead of interpolating them", () => {
    expect(series.gaps).toEqual(OUTAGE.map(day));
    for (const date of series.gaps) {
      expect(series.points.some((p) => p.date === date)).toBe(false);
    }
  });

  it("does not report a phantom transition across the outage", () => {
    /* The level after the outage really is different — but nothing observed the change happening,
       and a 14-point baseline stapled to the far side of a ten-day hole is not a before-and-after.
       The honest output is no event until a full baseline exists again. */
    expect(detectCanaryChangepoints(series)).toEqual([]);
  });

  it("and the naive call on the same points does report one — which is why segmenting exists", () => {
    const naive = detectChangepoints(dailySeries(series), series.detectionFloor);
    expect(naive.length).toBeGreaterThan(0);
  });

  it("tolerates a single missing day inside a segment", () => {
    const patchy = build({ days: 55, flipDay: 31, flipFraction: 0.5, skip: [18, 40] });
    const events = detectCanaryChangepoints(buildCanarySeries(set, patchy, PROVIDER));
    expect(events).toHaveLength(1);
    expect(events[0]!.date).toBe(day(31));
  });
});

describe("segmentation", () => {
  const points = (indices: number[]) => indices.map((i) => ({ date: day(i), value: 0.9 }));

  it("keeps one missing day together and splits on more", () => {
    expect(segmentSeries(points([0, 1, 3, 4])).map((s) => s.length)).toEqual([4]);
    expect(segmentSeries(points([0, 1, 4, 5])).map((s) => s.length)).toEqual([2, 2]);
    expect(MAX_MISSING_DAYS_IN_SEGMENT).toBe(1);
  });

  it("sorts before segmenting, so capture order cannot split a contiguous run", () => {
    expect(segmentSeries(points([3, 0, 1, 2])).map((s) => s.length)).toEqual([4]);
  });
});
