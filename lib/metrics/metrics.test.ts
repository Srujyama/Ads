import { describe, expect, it } from "vitest";

import { getCorpus } from "../corpus/generate";
import type {
  BrandId,
  ConsideredItem,
  Evaluation,
  IntentClusterId,
  MentionItem,
  PlatformId,
  ReasonCode,
} from "../corpus/types";
import {
  clusterBootstrap,
  detectableChange,
  effectiveSampleSize,
  isSeparable,
  overlaps,
  ratioBootstrap,
  type Interval,
  type RatioCluster,
  type ScenarioTotals,
} from "./bootstrap";
import { HISTORY_WEEKS, buildHistory, delta30d, type SeriesPoint } from "./history";
import { getBenchmark } from "./index";
import {
  choiceShares,
  constraintAccuracy,
  groupEvaluations,
  invalidRate,
  isLive,
  isValidDecision,
  lossReasons,
  noDecisionRate,
  scenarioTotals,
  stability,
  stageShares,
  winReasons,
} from "./shares";
import { headToHead, pairSlug, parsePairSlug, substitutionMatrix } from "./substitution";

const ALL_BRANDS: BrandId[] = ["hoka", "nike", "brooks", "on", "asics", "adidas"];

/* ------------------------------------------------------------------ fixtures */

const blank: Omit<Evaluation, "id"> = {
  scenarioId: "sc-1",
  platformId: "claude",
  variant: "a",
  repeat: 1,
  outcome: "decision",
  mentioned: [],
  considered: [],
  chosenProductId: null,
  chosenBrandId: null,
  invalid: false,
  invalidReason: null,
  constraintChecks: [],
  reasons: [],
  evidence: [],
  weight: 1,
  latencyMs: 1_000,
  timestamp: "2026-09-17T06:00:00.000Z",
  promptHash: "00000000",
};

type Cell = {
  id: string;
  scenario?: string;
  platform?: PlatformId;
  variant?: "a" | "b";
  weight?: number;
  /** Brands put forward as serious candidates. */
  shortlist?: BrandId[];
  /** Brands named in passing only — mentioned, never on the serious shortlist. */
  alsoMentioned?: BrandId[];
  reasons?: ReasonCode[];
};

function shortlistOf(
  brands: BrandId[],
  alsoMentioned: BrandId[] = [],
): { mentioned: MentionItem[]; considered: ConsideredItem[] } {
  const mentioned: MentionItem[] = [...brands, ...alsoMentioned].map((brandId, index) => ({
    productId: `${brandId}-p1`,
    brandId,
    rank: index + 1,
  }));
  const considered: ConsideredItem[] = brands.map((brandId, index) => ({
    productId: `${brandId}-p1`,
    brandId,
    rank: index + 1,
    utility: 1 - index * 0.1,
    reasons: [],
  }));
  return { mentioned, considered };
}

/** A valid explicit decision won by `brand`. */
function win(brand: BrandId, cell: Cell): Evaluation {
  const brands = cell.shortlist ?? [brand];
  return {
    ...blank,
    ...shortlistOf(brands, cell.alsoMentioned),
    id: cell.id,
    scenarioId: cell.scenario ?? "sc-1",
    platformId: cell.platform ?? "claude",
    variant: cell.variant ?? "a",
    outcome: "decision",
    chosenProductId: `${brand}-p1`,
    chosenBrandId: brand,
    weight: cell.weight ?? 1,
    reasons: cell.reasons ?? [],
  };
}

/** An explicit decision that breaches a hard constraint. Never a win, still a choice. */
function invalidWin(brand: BrandId, cell: Cell): Evaluation {
  return {
    ...win(brand, cell),
    invalid: true,
    invalidReason: "budget-exceeded",
    constraintChecks: [{ code: "budget-exceeded", label: "Price at or below $150", passed: false }],
  };
}

/** The system declined to choose. Live, but no winner. */
function hedge(cell: Cell): Evaluation {
  const brands = cell.shortlist ?? ["hoka", "nike"];
  return {
    ...blank,
    ...shortlistOf(brands, cell.alsoMentioned),
    id: cell.id,
    scenarioId: cell.scenario ?? "sc-1",
    platformId: cell.platform ?? "claude",
    variant: cell.variant ?? "a",
    outcome: "no-decision",
    weight: cell.weight ?? 1,
  };
}

/** Infrastructure noise. Must enter no denominator anywhere. */
function failure(cell: Cell): Evaluation {
  return {
    ...blank,
    id: cell.id,
    scenarioId: cell.scenario ?? "sc-1",
    platformId: cell.platform ?? "claude",
    variant: cell.variant ?? "a",
    outcome: "provider-failure",
    weight: cell.weight ?? 1,
  };
}

const SEED = 0x1234;

/* ------------------------------------------------------------------ shares */

describe("choiceShares", () => {
  // hoka 1 + 1, nike 2, brooks 1 => total 5.
  const fixture = [
    win("hoka", { id: "e1", scenario: "sc-1" }),
    win("hoka", { id: "e2", scenario: "sc-2" }),
    win("nike", { id: "e3", scenario: "sc-3", weight: 2 }),
    win("brooks", { id: "e4", scenario: "sc-4" }),
  ];

  it("computes the weighted share each brand actually won", () => {
    const shares = choiceShares(fixture, ALL_BRANDS, SEED);

    expect(shares.get("hoka")!.share).toBeCloseTo(0.4, 12);
    expect(shares.get("nike")!.share).toBeCloseTo(0.4, 12);
    expect(shares.get("brooks")!.share).toBeCloseTo(0.2, 12);

    // Weight-aware, not count-aware: nike won once but carries twice the stratum weight.
    expect(shares.get("hoka")!.count).toBe(2);
    expect(shares.get("nike")!.count).toBe(1);
    expect(shares.get("nike")!.weight).toBe(2);
  });

  it("partitions the valid decisions exactly", () => {
    const shares = choiceShares(fixture, ALL_BRANDS, SEED);
    const sum = ALL_BRANDS.reduce((total, id) => total + shares.get(id)!.share, 0);
    expect(sum).toBeCloseTo(1, 12);
  });

  it("reports zero rather than NaN for a brand that never won, and for an empty corpus", () => {
    const shares = choiceShares(fixture, ALL_BRANDS, SEED);
    expect(shares.get("on")!.share).toBe(0);
    expect(shares.get("on")!.count).toBe(0);
    expect(shares.get("on")!.weight).toBe(0);

    const empty = choiceShares([], ALL_BRANDS, SEED);
    for (const id of ALL_BRANDS) {
      expect(empty.get(id)!.share).toBe(0);
      expect(empty.get(id)!.interval).toEqual({ lo: 0, hi: 0, halfWidth: 0, se: 0 });
    }
  });

  it("carries an interval that contains its own point estimate", () => {
    const many = Array.from({ length: 40 }, (_, index) =>
      win(index % 3 === 0 ? "nike" : "hoka", {
        id: `e${index}`,
        scenario: `sc-${index}`,
        weight: 0.8 + (index % 7) * 0.07,
      }),
    );
    const shares = choiceShares(many, ALL_BRANDS, SEED);
    for (const id of ["hoka", "nike"] as BrandId[]) {
      const entry = shares.get(id)!;
      expect(entry.interval.lo).toBeLessThanOrEqual(entry.share);
      expect(entry.interval.hi).toBeGreaterThanOrEqual(entry.share);
      expect(entry.interval.halfWidth).toBeGreaterThan(0);
    }
  });
});

describe("provider failures", () => {
  const live = [
    win("hoka", { id: "e1", scenario: "sc-1", shortlist: ["hoka", "nike"] }),
    win("nike", { id: "e2", scenario: "sc-2", shortlist: ["nike", "hoka"] }),
    hedge({ id: "e3", scenario: "sc-3", shortlist: ["hoka", "nike"] }),
    invalidWin("brooks", { id: "e4", scenario: "sc-4", shortlist: ["brooks"] }),
  ];
  // A failure heavy enough to move any denominator it leaked into.
  const withFailure = [...live, failure({ id: "e5", scenario: "sc-5", weight: 97 })];

  it("changes no denominator anywhere", () => {
    expect(choiceShares(withFailure, ALL_BRANDS, SEED).get("hoka")!.share).toBe(
      choiceShares(live, ALL_BRANDS, SEED).get("hoka")!.share,
    );
    expect(stageShares(withFailure, ALL_BRANDS, "considered")).toEqual(
      stageShares(live, ALL_BRANDS, "considered"),
    );
    expect(stageShares(withFailure, ALL_BRANDS, "mentioned")).toEqual(
      stageShares(live, ALL_BRANDS, "mentioned"),
    );
    expect(noDecisionRate(withFailure)).toBe(noDecisionRate(live));
    expect(invalidRate(withFailure)).toBe(invalidRate(live));
    expect(constraintAccuracy(withFailure, ALL_BRANDS)).toEqual(
      constraintAccuracy(live, ALL_BRANDS),
    );
    expect(stability(withFailure, ALL_BRANDS)).toEqual(stability(live, ALL_BRANDS));
  });

  it("pins the no-decision rate to the live pool", () => {
    // 1 hedge of weight 1 against 4 live records of weight 1.
    expect(noDecisionRate(live)).toBeCloseTo(0.25, 12);
    expect(noDecisionRate(withFailure)).toBeCloseTo(0.25, 12);
    expect(isLive(failure({ id: "x" }))).toBe(false);
    expect(live.every(isLive)).toBe(true);
  });

  it("is weighted, not counted", () => {
    const weighted = [
      win("hoka", { id: "e1", scenario: "sc-1", weight: 1 }),
      hedge({ id: "e2", scenario: "sc-2", weight: 3 }),
    ];
    expect(noDecisionRate(weighted)).toBeCloseTo(0.75, 12);
  });
});

describe("invalid recommendations", () => {
  const fixture = [
    win("hoka", { id: "e1", scenario: "sc-1" }),
    invalidWin("nike", { id: "e2", scenario: "sc-2", weight: 3 }),
  ];

  it("is excluded from wins", () => {
    const shares = choiceShares(fixture, ALL_BRANDS, SEED);
    expect(shares.get("hoka")!.share).toBe(1);
    expect(shares.get("nike")!.share).toBe(0);
    expect(shares.get("nike")!.weight).toBe(0);
    expect(shares.get("nike")!.count).toBe(0);

    expect(isValidDecision(fixture[1]!)).toBe(false);
    expect(isValidDecision(fixture[0]!)).toBe(true);
    expect(isValidDecision(hedge({ id: "x" }))).toBe(false);
    expect(isValidDecision(failure({ id: "y" }))).toBe(false);
  });

  it("is still counted in the constraint-accuracy denominator", () => {
    const accuracy = constraintAccuracy(fixture, ALL_BRANDS);
    expect(accuracy.get("nike")).toBe(0);
    expect(accuracy.get("hoka")).toBe(1);

    const mixed = [
      win("nike", { id: "a", scenario: "sc-1" }),
      win("nike", { id: "b", scenario: "sc-2" }),
      win("nike", { id: "c", scenario: "sc-3" }),
      invalidWin("nike", { id: "d", scenario: "sc-4" }),
    ];
    expect(constraintAccuracy(mixed, ALL_BRANDS).get("nike")).toBeCloseTo(0.75, 12);
  });

  it("scores a brand that was never chosen as 1, matching the Rust core", () => {
    expect(constraintAccuracy(fixture, ALL_BRANDS).get("adidas")).toBe(1);
    expect(constraintAccuracy([], ALL_BRANDS).get("adidas")).toBe(1);
  });

  it("reports the invalid rate over explicit choices, by weight", () => {
    // 1 valid (w1) against 1 invalid (w3): 3/4 of the chosen weight breaches a constraint.
    expect(invalidRate(fixture)).toBeCloseTo(0.75, 12);
    // A no-decision is not an explicit choice and must not dilute the rate.
    expect(invalidRate([...fixture, hedge({ id: "e3", scenario: "sc-3", weight: 20 })])).toBeCloseTo(
      0.75,
      12,
    );
    expect(invalidRate([])).toBe(0);
  });
});

describe("stability", () => {
  const cell = (
    scenario: string,
    variant: "a" | "b",
    platform: PlatformId,
    winners: BrandId[],
  ): Evaluation[] =>
    winners.map((brand, index) =>
      win(brand, { id: `${scenario}-${platform}-${variant}-${index}`, scenario, variant, platform }),
    );

  it("returns the modal repeat rate within a cell", () => {
    const evaluations = [
      ...cell("sc-1", "a", "claude", ["hoka", "hoka", "nike"]), // 2/3
      ...cell("sc-2", "a", "claude", ["nike", "nike", "nike"]), // 1
    ];
    const result = stability(evaluations, ALL_BRANDS);

    expect(result.cells).toBe(2);
    expect(result.overall).toBeCloseTo((2 / 3 + 1) / 2, 12);
    expect(result.byBrand.get("hoka")).toBeCloseTo(2 / 3, 12);
    expect(result.byBrand.get("nike")).toBe(1);
    expect(result.byBrand.get("adidas")).toBe(0);
  });

  it("credits the cell to its modal winner, not to whoever ran first", () => {
    // `on` wins two of three runs but never the first. Attributing the cell by arrival order would
    // hand a 2/3 repeat rate to a brand that only won once.
    const result = stability(cell("sc-1", "a", "claude", ["adidas", "on", "on"]), ALL_BRANDS);

    expect(result.cells).toBe(1);
    expect(result.overall).toBeCloseTo(2 / 3, 12);
    expect(result.byBrand.get("on")).toBeCloseTo(2 / 3, 12);
    expect(result.byBrand.get("adidas")).toBe(0);
  });

  it("ignores single-run cells instead of scoring them as perfectly stable", () => {
    const evaluations = [
      ...cell("sc-1", "a", "claude", ["hoka", "hoka", "nike"]), // 2/3
      ...cell("sc-9", "a", "claude", ["adidas"]), // one run: no repeat information
    ];
    const result = stability(evaluations, ALL_BRANDS);

    expect(result.cells).toBe(1);
    expect(result.overall).toBeCloseTo(2 / 3, 12);
    expect(result.byBrand.get("adidas")).toBe(0);

    expect(stability(cell("sc-1", "a", "claude", ["hoka"]), ALL_BRANDS)).toEqual({
      overall: 0,
      byBrand: new Map(ALL_BRANDS.map((id) => [id, 0])),
      cells: 0,
    });
  });

  it("keys cells by scenario x platform x variant", () => {
    // Same scenario, same platform, different paraphrase: two cells, each perfectly repeatable.
    // Collapsing the variant into one cell would report 0.5 instead of 1.
    const byVariant = [
      ...cell("sc-1", "a", "claude", ["hoka", "hoka"]),
      ...cell("sc-1", "b", "claude", ["nike", "nike"]),
    ];
    expect(stability(byVariant, ALL_BRANDS)).toMatchObject({ cells: 2, overall: 1 });

    const byPlatform = [
      ...cell("sc-1", "a", "claude", ["hoka", "hoka"]),
      ...cell("sc-1", "a", "copilot", ["nike", "nike"]),
    ];
    expect(stability(byPlatform, ALL_BRANDS)).toMatchObject({ cells: 2, overall: 1 });
  });

  it("counts only valid decisions towards a cell", () => {
    const evaluations = [
      win("hoka", { id: "r1", scenario: "sc-1" }),
      invalidWin("nike", { id: "r2", scenario: "sc-1" }),
      hedge({ id: "r3", scenario: "sc-1" }),
      failure({ id: "r4", scenario: "sc-1" }),
    ];
    // Only one valid decision survives, so the cell carries no repeat information at all.
    expect(stability(evaluations, ALL_BRANDS).cells).toBe(0);
  });
});

describe("stage shares and choice conversion", () => {
  // nike sits on four live shortlists and converts exactly one of them.
  const fixture = [
    win("nike", { id: "e1", scenario: "sc-1", shortlist: ["nike", "hoka"] }),
    win("hoka", { id: "e2", scenario: "sc-2", shortlist: ["hoka", "nike"] }),
    win("hoka", { id: "e3", scenario: "sc-3", shortlist: ["hoka", "nike"] }),
    hedge({ id: "e4", scenario: "sc-4", shortlist: ["nike", "hoka"] }),
  ];

  it("computes conversion as chosen weight over considered weight", () => {
    const chosen = choiceShares(fixture, ALL_BRANDS, SEED).get("nike")!.weight;
    const considered = stageShares(fixture, ALL_BRANDS, "considered").get("nike")!.weight;

    expect(considered).toBe(4);
    expect(chosen).toBe(1);
    expect(chosen / considered).toBeCloseTo(0.25, 12);
  });

  it("never counts an invalid recommendation as a conversion", () => {
    const withInvalid = [
      ...fixture,
      invalidWin("nike", { id: "e5", scenario: "sc-5", shortlist: ["nike"] }),
    ];
    const chosen = choiceShares(withInvalid, ALL_BRANDS, SEED).get("nike")!.weight;
    const considered = stageShares(withInvalid, ALL_BRANDS, "considered").get("nike")!.weight;

    expect(considered).toBe(5);
    expect(chosen).toBe(1);
    expect(chosen / considered).toBeCloseTo(0.2, 12);
  });

  it("counts a brand once per evaluation however many of its products appear", () => {
    const twice: Evaluation = {
      ...win("hoka", { id: "dup", scenario: "sc-1" }),
      considered: [
        { productId: "hoka-p1", brandId: "hoka", rank: 1, utility: 1, reasons: [] },
        { productId: "hoka-p2", brandId: "hoka", rank: 2, utility: 0.9, reasons: [] },
      ],
      mentioned: [
        { productId: "hoka-p1", brandId: "hoka", rank: 1 },
        { productId: "hoka-p2", brandId: "hoka", rank: 2 },
      ],
    };
    const entry = stageShares([twice], ALL_BRANDS, "considered").get("hoka")!;
    expect(entry.count).toBe(1);
    expect(entry.weight).toBe(1);
    expect(entry.share).toBe(1);
  });

  it("matches an independent recomputation on the published benchmark", () => {
    const { evaluations } = getCorpus();
    for (const record of getBenchmark().brands) {
      const id = record.brand.id;
      let chosen = 0;
      let considered = 0;
      for (const evaluation of evaluations) {
        if (evaluation.outcome === "provider-failure") continue;
        if (evaluation.considered.some((item) => item.brandId === id)) considered += evaluation.weight;
        if (evaluation.outcome === "decision" && !evaluation.invalid && evaluation.chosenBrandId === id) {
          chosen += evaluation.weight;
        }
      }
      expect(record.conversion).toBeCloseTo(chosen / considered, 12);
      expect(record.conversion).toBeGreaterThan(0);
      expect(record.conversion).toBeLessThanOrEqual(1);
    }
  });
});

describe("reason profiles", () => {
  const fixture = [
    win("hoka", { id: "e1", scenario: "sc-1", shortlist: ["hoka", "nike"], reasons: ["fit-cushion", "value-price"] }),
    win("hoka", { id: "e2", scenario: "sc-2", shortlist: ["hoka", "nike"], reasons: ["fit-cushion"] }),
    win("nike", { id: "e3", scenario: "sc-3", shortlist: ["nike", "hoka"], reasons: ["style"] }),
    win("brooks", { id: "e4", scenario: "sc-4", shortlist: ["brooks"], reasons: ["fit-stability"] }),
  ];

  it("attributes a brand's own wins to the codes cited for them", () => {
    const profile = winReasons(fixture, "hoka");
    expect(profile.map((entry) => entry.code)).toEqual(["fit-cushion", "value-price"]);
    expect(profile[0]!.share).toBeCloseTo(2 / 3, 12);
    expect(profile.reduce((sum, entry) => sum + entry.share, 0)).toBeCloseTo(1, 12);
  });

  it("attributes losses to the winner's justification, only where the brand was a candidate", () => {
    // hoka lost e3 (it was shortlisted) but not e4 (it was never on the table).
    const profile = lossReasons(fixture, "hoka");
    expect(profile.map((entry) => entry.code)).toEqual(["style"]);
    expect(profile[0]!.share).toBe(1);
    expect(lossReasons(fixture, "adidas")).toEqual([]);
  });
});

describe("groupEvaluations", () => {
  it("partitions the stream once per platform and once per cluster", () => {
    const clusterOf = (scenarioId: string): IntentClusterId =>
      scenarioId === "sc-1" ? "daily-trainer" : "race-day";
    const fixture = [
      win("hoka", { id: "e1", scenario: "sc-1", platform: "claude" }),
      win("nike", { id: "e2", scenario: "sc-2", platform: "claude" }),
      win("nike", { id: "e3", scenario: "sc-2", platform: "copilot" }),
    ];
    const grouped = groupEvaluations(fixture, clusterOf);

    expect(grouped.platform.get("claude")).toHaveLength(2);
    expect(grouped.platform.get("copilot")).toHaveLength(1);
    expect(grouped.cluster.get("daily-trainer")).toHaveLength(1);
    expect(grouped.cluster.get("race-day")).toHaveLength(2);

    const platformTotal = [...grouped.platform.values()].reduce((n, list) => n + list.length, 0);
    const clusterTotal = [...grouped.cluster.values()].reduce((n, list) => n + list.length, 0);
    expect(platformTotal).toBe(fixture.length);
    expect(clusterTotal).toBe(fixture.length);
  });

  it("groups wins by scenario so the bootstrap can resample clusters", () => {
    const fixture = [
      win("hoka", { id: "e1", scenario: "sc-1", weight: 2 }),
      win("hoka", { id: "e2", scenario: "sc-1", weight: 1 }),
      win("nike", { id: "e3", scenario: "sc-2", weight: 1 }),
    ];
    const totals = scenarioTotals(fixture, (evaluation) => evaluation.chosenBrandId);
    expect(totals).toHaveLength(2);

    const first = totals.find((entry) => entry.scenarioId === "sc-1")!;
    expect(first.denominator).toBe(3);
    expect(first.wins.get("hoka")).toBe(3);

    // A null key contributes to the denominator but wins nothing — that is how a hedged run stays in
    // the sample without being resolved into a winner.
    const hedged = scenarioTotals([hedge({ id: "h", scenario: "sc-3", weight: 5 })], () => null);
    expect(hedged[0]!.denominator).toBe(5);
    expect(hedged[0]!.wins.size).toBe(0);
  });
});

/* ------------------------------------------------------------------ bootstrap */

describe("clusterBootstrap", () => {
  function totalsFixture(count: number): ScenarioTotals[] {
    return Array.from({ length: count }, (_, index) => {
      const weight = 0.8 + (index % 7) * 0.07;
      const hoka = index % 3 === 0 ? weight * 0.2 : weight * 0.6;
      return {
        scenarioId: `sc-${index}`,
        wins: new Map([
          ["hoka", hoka],
          ["nike", weight - hoka],
        ]),
        denominator: weight,
      };
    });
  }

  const totals = totalsFixture(40);
  const point =
    totals.reduce((sum, entry) => sum + entry.wins.get("hoka")!, 0) /
    totals.reduce((sum, entry) => sum + entry.denominator, 0);

  it("produces an interval containing the point estimate", () => {
    const interval = clusterBootstrap(totals, ["hoka", "nike"], SEED).get("hoka")!;
    expect(interval.lo).toBeLessThanOrEqual(point);
    expect(interval.hi).toBeGreaterThanOrEqual(point);
    expect(interval.halfWidth).toBeGreaterThan(0);
    expect(interval.halfWidth).toBeCloseTo((interval.hi - interval.lo) / 2, 12);
    expect(interval.se).toBeCloseTo((interval.hi - interval.lo) / 3.92, 12);
  });

  it("is deterministic for a fixed seed and responds to a different one", () => {
    expect(clusterBootstrap(totals, ["hoka", "nike"], SEED)).toEqual(
      clusterBootstrap(totals, ["hoka", "nike"], SEED),
    );
    expect(clusterBootstrap(totals, ["hoka", "nike"], SEED).get("hoka")).not.toEqual(
      clusterBootstrap(totals, ["hoka", "nike"], SEED + 9_871).get("hoka"),
    );
  });

  it("resamples scenario clusters, so repeats of one scenario do not shrink the interval", () => {
    // docs/02-evaluation-standard.md section 6: three repeats of one buyer situation are one
    // observation, not three. Tripling every cluster's weight must leave the interval alone; an
    // evaluation-level bootstrap would narrow it by roughly sqrt(3).
    const single: ScenarioTotals[] = Array.from({ length: 12 }, (_, index) => ({
      scenarioId: `sc-${index}`,
      wins: new Map([[index < 7 ? "hoka" : "nike", 1]]),
      denominator: 1,
    }));
    const repeated: ScenarioTotals[] = single.map((entry) => ({
      scenarioId: entry.scenarioId,
      wins: new Map([...entry.wins].map(([key, value]) => [key, value * 3])),
      denominator: entry.denominator * 3,
    }));

    const a = clusterBootstrap(single, ["hoka", "nike"], SEED).get("hoka")!;
    const b = clusterBootstrap(repeated, ["hoka", "nike"], SEED).get("hoka")!;
    expect(b.lo).toBeCloseTo(a.lo, 12);
    expect(b.hi).toBeCloseTo(a.hi, 12);
    expect(a.halfWidth).toBeGreaterThan(0);
  });

  it("collapses to zero width when there is only one cluster", () => {
    const one = clusterBootstrap(totals.slice(0, 1), ["hoka", "nike"], SEED);
    expect(one.get("hoka")!.halfWidth).toBe(0);
    expect(one.get("nike")!.halfWidth).toBe(0);
  });

  it("returns empty intervals rather than NaN for an empty sample", () => {
    const empty = clusterBootstrap([], ["hoka", "nike"], SEED);
    expect(empty.get("hoka")).toEqual({ lo: 0, hi: 0, halfWidth: 0, se: 0 });
    expect(empty.get("nike")).toEqual({ lo: 0, hi: 0, halfWidth: 0, se: 0 });
  });
});

describe("ratioBootstrap", () => {
  const clusters: RatioCluster[] = Array.from({ length: 40 }, (_, index) => ({
    scenarioId: `sc-${index}`,
    numerator: index % 4 === 0 ? 0.6 : 0.1,
    denominator: 1 + (index % 5) * 0.1,
  }));
  const point =
    clusters.reduce((sum, entry) => sum + entry.numerator, 0) /
    clusters.reduce((sum, entry) => sum + entry.denominator, 0);

  it("brackets the observed rate and is deterministic", () => {
    const interval = ratioBootstrap(clusters, SEED);
    expect(interval.lo).toBeLessThanOrEqual(point);
    expect(interval.hi).toBeGreaterThanOrEqual(point);
    expect(interval.halfWidth).toBeGreaterThan(0);
    expect(ratioBootstrap(clusters, SEED)).toEqual(interval);
    expect(ratioBootstrap(clusters, SEED + 1)).not.toEqual(interval);
  });

  it("returns an empty interval for an empty sample", () => {
    expect(ratioBootstrap([], SEED)).toEqual({ lo: 0, hi: 0, halfWidth: 0, se: 0 });
  });
});

describe("effectiveSampleSize", () => {
  it("discounts observations by the Kish design effect", () => {
    // 12 observations in 4 clusters, 3 repeats: icc = 0.18 + 0.06*3 = 0.36,
    // deff = 1 + (3 - 1) * 0.36 = 1.72, n_eff = round(12 / 1.72) = 7.
    expect(effectiveSampleSize(12, 4, 3)).toBe(7);
    // 100 observations in 10 clusters: deff = 1 + 9 * 0.36 = 4.24, n_eff = round(100 / 4.24) = 24.
    expect(effectiveSampleSize(100, 10, 3)).toBe(24);
    // One observation per cluster is fully independent.
    expect(effectiveSampleSize(10, 10, 3)).toBe(10);
    // The intra-cluster correlation is capped at 0.55.
    expect(effectiveSampleSize(100, 10, 10)).toBe(Math.round(100 / (1 + 9 * 0.55)));
    expect(effectiveSampleSize(100, 10, 99)).toBe(effectiveSampleSize(100, 10, 10));
  });

  it("is always below the raw count once clusters carry repeats", () => {
    expect(effectiveSampleSize(9_630, 321, 3)).toBeLessThan(9_630);
    expect(effectiveSampleSize(9_630, 321, 3)).toBeGreaterThan(0);
    expect(effectiveSampleSize(10, 0, 3)).toBe(0);
  });
});

describe("separability", () => {
  const se = 0.02;

  it("calls a change only when it clears the detectable threshold", () => {
    const threshold = detectableChange(se, se);

    expect(isSeparable(threshold, se, se)).toBe(false);
    expect(isSeparable(threshold * 0.9999, se, se)).toBe(false);
    expect(isSeparable(threshold * 1.0001, se, se)).toBe(true);
    // Direction is irrelevant; magnitude is not.
    expect(isSeparable(-threshold * 1.0001, se, se)).toBe(true);
    expect(isSeparable(-threshold * 0.9999, se, se)).toBe(false);
  });

  it("computes the detectable change from the paired panel variance", () => {
    // 1.96 * sqrt(seA^2 + seB^2 - 2*rho*seA*seB), rho = 0.8 by default.
    expect(detectableChange(0.02, 0.02)).toBeCloseTo(1.96 * Math.sqrt(2 * 0.0004 - 1.6 * 0.0004), 12);
    expect(detectableChange(0.02, 0.02)).toBeCloseTo(0.0247922568557, 10);

    // Pairing is the whole point: ignoring it inflates the threshold the panel must clear.
    expect(detectableChange(se, se, 0.8)).toBeLessThan(detectableChange(se, se, 0));
    expect(detectableChange(se, se, 0)).toBeCloseTo(1.96 * Math.sqrt(2) * se, 12);
    expect(detectableChange(0, 0)).toBe(0);
  });

  it("refuses to call anything when it has no uncertainty to work with", () => {
    // A zero combined standard error is a degenerate panel, not infinite confidence.
    expect(isSeparable(0.5, 0, 0)).toBe(false);
    expect(isSeparable(0.5, 0.1, 0.1, 1)).toBe(false);
  });

  it("overlaps is symmetric and treats touching intervals as overlapping", () => {
    const a: Interval = { lo: 0.1, hi: 0.2, halfWidth: 0.05, se: 0.025 };
    const b: Interval = { lo: 0.2, hi: 0.3, halfWidth: 0.05, se: 0.025 };
    const c: Interval = { lo: 0.21, hi: 0.3, halfWidth: 0.045, se: 0.023 };

    expect(overlaps(a, b)).toBe(true);
    expect(overlaps(b, a)).toBe(true);
    expect(overlaps(a, c)).toBe(false);
    expect(overlaps(c, a)).toBe(false);
    expect(overlaps(a, a)).toBe(true);
  });
});

/* ------------------------------------------------------------------ substitution */

describe("substitutionMatrix", () => {
  const fixture = [
    win("hoka", { id: "e1", scenario: "sc-1", shortlist: ["hoka", "nike", "brooks"] }),
    win("nike", { id: "e2", scenario: "sc-2", shortlist: ["nike", "hoka"], weight: 2 }),
    // `on` is named in passing but was never a serious candidate, so it lost nothing here.
    win("brooks", { id: "e3", scenario: "sc-3", shortlist: ["brooks"], alsoMentioned: ["on"] }),
  ];

  it("records who took the decision when a shortlisted brand lost", () => {
    const rows = substitutionMatrix(fixture, ALL_BRANDS);

    const hoka = rows.get("hoka")!;
    expect(hoka.lostCount).toBe(1);
    expect(hoka.lostWeight).toBe(2);
    expect(hoka.cells).toEqual([{ winnerId: "nike", weight: 2, count: 1, share: 1 }]);

    const nike = rows.get("nike")!;
    expect(nike.lostCount).toBe(1);
    expect(nike.cells).toEqual([{ winnerId: "hoka", weight: 1, count: 1, share: 1 }]);

    // brooks lost e1 only; e3 is its own win and must not appear in its row.
    const brooks = rows.get("brooks")!;
    expect(brooks.lostCount).toBe(1);
    expect(brooks.cells.map((cell) => cell.winnerId)).toEqual(["hoka"]);
  });

  it("gives an undefeated brand an empty row and never NaN", () => {
    const rows = substitutionMatrix(fixture, ALL_BRANDS);
    const adidas = rows.get("adidas")!;
    expect(adidas.lostWeight).toBe(0);
    expect(adidas.lostCount).toBe(0);
    expect(adidas.cells).toEqual([]);
  });

  it("ignores a brand that was only named in passing", () => {
    // Being mentioned and losing is an awareness problem, not a substitution one. Counting it here
    // would drag the choice metric back into being a visibility metric.
    const on = substitutionMatrix(fixture, ALL_BRANDS).get("on")!;
    expect(on.lostCount).toBe(0);
    expect(on.cells).toEqual([]);
  });

  it("makes every row sum to one on the published corpus", () => {
    for (const record of getBenchmark().brands) {
      const row = record.substitution;
      expect(row.lostCount).toBeGreaterThan(0);
      expect(row.cells.reduce((sum, cell) => sum + cell.share, 0)).toBeCloseTo(1, 12);
      expect(row.cells.map((cell) => cell.winnerId)).not.toContain(record.brand.id);
    }
  });
});

describe("headToHead", () => {
  const clusterOf = (): IntentClusterId => "daily-trainer";

  it("scores only the decisions both brands were actually candidates in", () => {
    const fixture = [
      win("hoka", { id: "e1", scenario: "sc-1", shortlist: ["hoka", "nike"] }),
      win("nike", { id: "e2", scenario: "sc-2", shortlist: ["nike", "hoka"], weight: 3 }),
      win("brooks", { id: "e3", scenario: "sc-3", shortlist: ["brooks", "hoka", "nike"] }),
      // Not contested: nike is absent from the shortlist.
      win("hoka", { id: "e4", scenario: "sc-4", shortlist: ["hoka", "brooks"], weight: 10 }),
      // Still not contested: nike is named in the answer but was never a serious candidate.
      win("hoka", {
        id: "e5",
        scenario: "sc-5",
        shortlist: ["hoka", "brooks"],
        alsoMentioned: ["nike"],
        weight: 10,
      }),
    ];
    const pair = headToHead(fixture, "hoka", "nike", clusterOf);

    expect(pair.contestedCount).toBe(3);
    expect(pair.contestedWeight).toBe(5);
    expect(pair.aWins).toBe(1);
    expect(pair.bWins).toBe(1);
    expect(pair.otherWins).toBe(1);
    expect(pair.aShare).toBeCloseTo(1 / 5, 12);
    expect(pair.bShare).toBeCloseTo(3 / 5, 12);
    // The pair is never presented as a two-horse race when a third brand took the decision.
    expect(pair.aShare + pair.bShare).toBeLessThan(1);
    expect(pair.byCluster[0]!.count).toBe(3);
    expect(pair.byPlatform[0]!.key).toBe("claude");
  });

  it("returns an empty contest rather than NaN when the brands never met", () => {
    const pair = headToHead(
      [win("hoka", { id: "e1", scenario: "sc-1", shortlist: ["hoka"] })],
      "nike",
      "adidas",
      clusterOf,
    );
    expect(pair.contestedCount).toBe(0);
    expect(pair.aShare).toBe(0);
    expect(pair.bShare).toBe(0);
    expect(pair.byCluster).toEqual([]);
  });
});

describe("pairSlug", () => {
  it("canonicalises both orders to the same slug", () => {
    expect(pairSlug("hoka", "nike")).toBe("hoka-vs-nike");
    expect(pairSlug("nike", "hoka")).toBe("hoka-vs-nike");
    expect(pairSlug("nike", "hoka")).toBe(pairSlug("hoka", "nike"));
  });

  it("round-trips through parsePairSlug for every brand pair", () => {
    for (const a of ALL_BRANDS) {
      for (const b of ALL_BRANDS) {
        if (a === b) continue;
        const parsed = parsePairSlug(pairSlug(a, b));
        expect(parsed).not.toBeNull();
        expect(parsed).toEqual([a, b].sort());
        // Both orders land on the identical parsed pair, so only one URL can exist.
        expect(parsed).toEqual(parsePairSlug(pairSlug(b, a)));
      }
    }
  });

  it("rejects a slug that is not a pair", () => {
    expect(parsePairSlug("hoka")).toBeNull();
    expect(parsePairSlug("")).toBeNull();
    expect(parsePairSlug("-vs-nike")).toBeNull();
    expect(parsePairSlug("hoka-vs-")).toBeNull();
    expect(parsePairSlug("hoka-vs-nike-vs-on")).toBeNull();
  });
});

/* ------------------------------------------------------------------ history */

describe("buildHistory", () => {
  const interval = (halfWidth: number): Interval => ({
    lo: 0,
    hi: 2 * halfWidth,
    halfWidth,
    se: halfWidth / 1.96,
  });
  const current = new Map<BrandId, { share: number; interval: Interval }>([
    ["hoka", { share: 0.4, interval: interval(0.03) }],
    ["nike", { share: 0.3, interval: interval(0.025) }],
    ["brooks", { share: 0.2, interval: interval(0.02) }],
    ["on", { share: 0.1, interval: interval(0.015) }],
  ]);
  const runDate = "2026-09-18";
  const history = buildHistory(current, runDate, SEED);

  it("anchors the last point exactly to the current value", () => {
    for (const [brandId, entry] of current) {
      const series = history.get(brandId)!;
      expect(series).toHaveLength(HISTORY_WEEKS);
      // Exact identity, not approximate: the sparkline's last point IS the headline number.
      expect(series[series.length - 1]!.value).toBe(entry.share);
      expect(series[series.length - 1]!.interval.halfWidth).toBe(entry.interval.halfWidth);
      expect(series[series.length - 1]!.weekStart).toBe(runDate);
    }
  });

  it("makes every week sum to one", () => {
    for (let week = 0; week < HISTORY_WEEKS; week += 1) {
      const sum = [...current.keys()].reduce(
        (total, brandId) => total + history.get(brandId)![week]!.value,
        0,
      );
      expect(sum).toBeCloseTo(1, 12);
    }
  });

  it("walks back one week at a time from the run date", () => {
    const series = history.get("hoka")!;
    for (let week = 0; week < HISTORY_WEEKS; week += 1) {
      expect(series[week]!.week).toBe(week);
      expect(series[week]!.label.length).toBeGreaterThan(0);
      if (week > 0) {
        const gap =
          Date.parse(`${series[week]!.weekStart}T00:00:00Z`) -
          Date.parse(`${series[week - 1]!.weekStart}T00:00:00Z`);
        expect(gap).toBe(7 * 24 * 60 * 60 * 1000);
      }
    }
  });

  it("keeps every value positive and inside its own interval", () => {
    for (const series of history.values()) {
      for (const point of series) {
        expect(point.value).toBeGreaterThan(0);
        expect(point.interval.lo).toBeGreaterThanOrEqual(0);
        expect(point.interval.lo).toBeLessThanOrEqual(point.value);
        expect(point.interval.hi).toBeGreaterThanOrEqual(point.value);
      }
    }
  });

  it("widens the interval the further back the week is", () => {
    const series = history.get("hoka")!;
    const widths = series.map((point) => point.interval.halfWidth);
    for (let week = 1; week < HISTORY_WEEKS; week += 1) {
      expect(widths[week]!).toBeLessThanOrEqual(widths[week - 1]!);
    }
    expect(widths[0]!).toBeGreaterThan(widths[HISTORY_WEEKS - 1]!);
  });

  it("marks the method change exactly once and never rewrites it silently", () => {
    const series = history.get("hoka")!;
    const flagged = series.filter((point) => point.methodChange);
    expect(flagged).toHaveLength(1);
    expect(flagged[0]!.week).toBe(6);
    expect(series.slice(0, 6).every((point) => point.methodVersion === "Pilot 0.3")).toBe(true);
    expect(series.slice(6).every((point) => point.methodVersion === "Pilot 0.4")).toBe(true);
  });

  it("is deterministic for a fixed seed and moves with a different one", () => {
    expect(buildHistory(current, runDate, SEED)).toEqual(history);

    const other = buildHistory(current, runDate, SEED + 17);
    expect(other.get("hoka")![0]!.value).not.toBe(history.get("hoka")![0]!.value);
    // The anchor survives any seed: it is not part of the random walk.
    expect(other.get("hoka")![HISTORY_WEEKS - 1]!.value).toBe(0.4);
  });

  it("anchors the published benchmark too", () => {
    for (const record of getBenchmark().brands) {
      const series = record.history;
      expect(series[series.length - 1]!.value).toBe(record.choice.share);
    }
    for (let week = 0; week < HISTORY_WEEKS; week += 1) {
      const sum = getBenchmark().brands.reduce((total, record) => total + record.history[week]!.value, 0);
      expect(sum).toBeCloseTo(1, 9);
    }
  });
});

describe("delta30d", () => {
  const point = (week: number, value: number): SeriesPoint => ({
    week,
    weekStart: "2026-09-18",
    label: "Sep 18",
    value,
    interval: { lo: 0, hi: 1, halfWidth: 0.5, se: 0.25 },
    methodVersion: "Pilot 0.4",
    methodChange: false,
  });

  it("measures the trailing four weeks, not the whole series", () => {
    const series = Array.from({ length: 12 }, (_, week) => point(week, week / 100));
    // Last point (0.11) minus the point four weeks earlier (0.07).
    expect(delta30d(series)).toBeCloseTo(0.04, 12);
    expect(delta30d(series.slice(-5))).toBeCloseTo(0.04, 12);
  });

  it("returns zero when the series is too short to span four weeks", () => {
    expect(delta30d([])).toBe(0);
    expect(delta30d(Array.from({ length: 4 }, (_, week) => point(week, week)))).toBe(0);
  });
});
