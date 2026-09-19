import type {
  BrandId,
  Evaluation,
  IntentClusterId,
  PlatformId,
  ReasonCode,
} from "../corpus/types";
import {
  clusterBootstrap,
  effectiveSampleSize,
  ratioBootstrap,
  type Interval,
  type RatioCluster,
  type ScenarioTotals,
} from "./bootstrap";

/**
 * Metric definitions live here and nowhere else.
 *
 * These mirror engine/src/lib.rs exactly: invalid recommendations never enter Choice Share as wins,
 * provider failures appear in no denominator, and a decision only counts when the system made one.
 */

export const isValidDecision = (evaluation: Evaluation): boolean =>
  evaluation.outcome === "decision" && !evaluation.invalid;

export const isLive = (evaluation: Evaluation): boolean =>
  evaluation.outcome !== "provider-failure";

export type ReasonShare = { code: ReasonCode; share: number; weight: number };

export type BrandShare = {
  brandId: BrandId;
  share: number;
  interval: Interval;
  weight: number;
  count: number;
};

function sumWeight(evaluations: Evaluation[]): number {
  return evaluations.reduce((total, evaluation) => total + evaluation.weight, 0);
}

/** Groups weighted wins by scenario so the bootstrap can resample clusters rather than rows. */
export function scenarioTotals(
  evaluations: Evaluation[],
  keyOf: (evaluation: Evaluation) => string | null,
): ScenarioTotals[] {
  const byScenario = new Map<string, ScenarioTotals>();
  for (const evaluation of evaluations) {
    let entry = byScenario.get(evaluation.scenarioId);
    if (!entry) {
      entry = { scenarioId: evaluation.scenarioId, wins: new Map(), denominator: 0 };
      byScenario.set(evaluation.scenarioId, entry);
    }
    entry.denominator += evaluation.weight;
    const key = keyOf(evaluation);
    if (key !== null) entry.wins.set(key, (entry.wins.get(key) ?? 0) + evaluation.weight);
  }
  return [...byScenario.values()];
}

/** Weighted Choice Share by brand, with cluster-bootstrapped intervals. */
export function choiceShares(
  evaluations: Evaluation[],
  brandIds: BrandId[],
  seed: number,
): Map<BrandId, BrandShare> {
  const valid = evaluations.filter(isValidDecision);
  const total = sumWeight(valid);

  const weights = new Map<BrandId, number>();
  const counts = new Map<BrandId, number>();
  for (const evaluation of valid) {
    const brandId = evaluation.chosenBrandId!;
    weights.set(brandId, (weights.get(brandId) ?? 0) + evaluation.weight);
    counts.set(brandId, (counts.get(brandId) ?? 0) + 1);
  }

  const intervals = clusterBootstrap(
    scenarioTotals(valid, (evaluation) => evaluation.chosenBrandId),
    brandIds,
    seed,
  );

  const result = new Map<BrandId, BrandShare>();
  for (const brandId of brandIds) {
    const weight = weights.get(brandId) ?? 0;
    result.set(brandId, {
      brandId,
      share: total === 0 ? 0 : weight / total,
      interval: intervals.get(brandId) ?? { lo: 0, hi: 0, halfWidth: 0, se: 0 },
      weight,
      count: counts.get(brandId) ?? 0,
    });
  }
  return result;
}

/** Weighted share of live evaluations in which the brand appeared at the given stage. */
export function stageShares(
  evaluations: Evaluation[],
  brandIds: BrandId[],
  stage: "mentioned" | "considered",
): Map<BrandId, { share: number; weight: number; count: number }> {
  const live = evaluations.filter(isLive);
  const denominator = sumWeight(live);

  const weights = new Map<BrandId, number>();
  const counts = new Map<BrandId, number>();
  for (const evaluation of live) {
    const seen = new Set(evaluation[stage].map((item) => item.brandId));
    for (const brandId of seen) {
      weights.set(brandId, (weights.get(brandId) ?? 0) + evaluation.weight);
      counts.set(brandId, (counts.get(brandId) ?? 0) + 1);
    }
  }

  const result = new Map<BrandId, { share: number; weight: number; count: number }>();
  for (const brandId of brandIds) {
    const weight = weights.get(brandId) ?? 0;
    result.set(brandId, {
      share: denominator === 0 ? 0 : weight / denominator,
      weight,
      count: counts.get(brandId) ?? 0,
    });
  }
  return result;
}

/**
 * Constraint Accuracy: valid chosen / all explicit chosen, per brand.
 * A brand recommended into a budget or width it cannot satisfy is a measurement finding about the
 * platform, but it still degrades the brand's own recommendation quality.
 */
export function constraintAccuracy(
  evaluations: Evaluation[],
  brandIds: BrandId[],
): Map<BrandId, number> {
  const chosen = evaluations.filter((evaluation) => evaluation.outcome === "decision");
  const all = new Map<BrandId, number>();
  const valid = new Map<BrandId, number>();

  for (const evaluation of chosen) {
    const brandId = evaluation.chosenBrandId!;
    all.set(brandId, (all.get(brandId) ?? 0) + evaluation.weight);
    if (!evaluation.invalid) valid.set(brandId, (valid.get(brandId) ?? 0) + evaluation.weight);
  }

  return new Map(
    brandIds.map((brandId) => {
      const total = all.get(brandId) ?? 0;
      return [brandId, total === 0 ? 1 : (valid.get(brandId) ?? 0) / total];
    }),
  );
}

/**
 * Choice Stability: within each scenario x platform x variant cell, how often the modal winner
 * repeats. Reported per brand over the cells that brand modally wins, and overall.
 *
 * This is measured, not asserted — it is the direct consequence of repeating equivalent runs, which
 * is why the pilot runs each cell three times before deciding where to add samples.
 */
export function stability(
  evaluations: Evaluation[],
  brandIds: BrandId[],
): { overall: number; byBrand: Map<BrandId, number>; cells: number } {
  const cells = new Map<string, BrandId[]>();
  for (const evaluation of evaluations) {
    if (!isValidDecision(evaluation)) continue;
    const key = `${evaluation.scenarioId}|${evaluation.platformId}|${evaluation.variant}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push(evaluation.chosenBrandId!);
    else cells.set(key, [evaluation.chosenBrandId!]);
  }

  const perBrand = new Map<BrandId, { sum: number; n: number }>(
    brandIds.map((brandId) => [brandId, { sum: 0, n: 0 }]),
  );
  let overallSum = 0;
  let overallCount = 0;

  for (const winners of cells.values()) {
    if (winners.length < 2) continue;
    const tally = new Map<BrandId, number>();
    for (const brandId of winners) tally.set(brandId, (tally.get(brandId) ?? 0) + 1);

    let modal: BrandId = winners[0]!;
    let best = 0;
    for (const [brandId, n] of tally) {
      if (n > best) {
        best = n;
        modal = brandId;
      }
    }

    const rate = best / winners.length;
    overallSum += rate;
    overallCount += 1;
    const entry = perBrand.get(modal);
    if (entry) {
      entry.sum += rate;
      entry.n += 1;
    }
  }

  return {
    overall: overallCount === 0 ? 0 : overallSum / overallCount,
    byBrand: new Map(
      [...perBrand].map(([brandId, entry]) => [brandId, entry.n === 0 ? 0 : entry.sum / entry.n]),
    ),
    cells: overallCount,
  };
}

/** Reason codes cited for a brand's own wins. */
export function winReasons(evaluations: Evaluation[], brandId: BrandId): ReasonShare[] {
  const tally = new Map<ReasonCode, number>();
  let total = 0;
  for (const evaluation of evaluations) {
    if (!isValidDecision(evaluation) || evaluation.chosenBrandId !== brandId) continue;
    for (const code of evaluation.reasons) {
      tally.set(code, (tally.get(code) ?? 0) + evaluation.weight);
      total += evaluation.weight;
    }
  }
  return rank(tally, total);
}

/**
 * Reason codes cited for whoever beat this brand, over decisions where the brand was a serious
 * candidate and lost. This is the "why are we losing" signal, and it is deliberately about the
 * winner's justification rather than the loser's absence.
 */
export function lossReasons(evaluations: Evaluation[], brandId: BrandId): ReasonShare[] {
  const tally = new Map<ReasonCode, number>();
  let total = 0;
  for (const evaluation of evaluations) {
    if (!isValidDecision(evaluation) || evaluation.chosenBrandId === brandId) continue;
    const wasCandidate = evaluation.considered.some((item) => item.brandId === brandId);
    if (!wasCandidate) continue;
    for (const code of evaluation.reasons) {
      tally.set(code, (tally.get(code) ?? 0) + evaluation.weight);
      total += evaluation.weight;
    }
  }
  return rank(tally, total);
}

function rank(tally: Map<ReasonCode, number>, total: number): ReasonShare[] {
  return [...tally]
    .map(([code, weight]) => ({ code, weight, share: total === 0 ? 0 : weight / total }))
    .sort((a, b) => b.weight - a.weight);
}

export function noDecisionRate(evaluations: Evaluation[]): number {
  const live = evaluations.filter(isLive);
  if (live.length === 0) return 0;
  const hedged = live.filter((evaluation) => evaluation.outcome === "no-decision");
  return sumWeight(hedged) / sumWeight(live);
}

/** Invalid recommendations as a share of all explicit choices. */
export function invalidRate(evaluations: Evaluation[]): number {
  const chosen = evaluations.filter((evaluation) => evaluation.outcome === "decision");
  if (chosen.length === 0) return 0;
  return sumWeight(chosen.filter((evaluation) => evaluation.invalid)) / sumWeight(chosen);
}

export type Rate = { value: number; interval: Interval };

function ratioClusters(
  evaluations: Evaluation[],
  numerator: (evaluation: Evaluation) => boolean,
  inDenominator: (evaluation: Evaluation) => boolean,
): RatioCluster[] {
  const byScenario = new Map<string, RatioCluster>();
  for (const evaluation of evaluations) {
    if (!inDenominator(evaluation)) continue;
    let entry = byScenario.get(evaluation.scenarioId);
    if (!entry) {
      entry = { scenarioId: evaluation.scenarioId, numerator: 0, denominator: 0 };
      byScenario.set(evaluation.scenarioId, entry);
    }
    entry.denominator += evaluation.weight;
    if (numerator(evaluation)) entry.numerator += evaluation.weight;
  }
  return [...byScenario.values()];
}

/** No-decision rate with a cluster-bootstrapped interval. */
export function noDecisionWithInterval(evaluations: Evaluation[], seed: number): Rate {
  return {
    value: noDecisionRate(evaluations),
    interval: ratioBootstrap(
      ratioClusters(
        evaluations,
        (evaluation) => evaluation.outcome === "no-decision",
        isLive,
      ),
      seed,
    ),
  };
}

/** Invalid-recommendation rate with a cluster-bootstrapped interval. */
export function invalidWithInterval(evaluations: Evaluation[], seed: number): Rate {
  return {
    value: invalidRate(evaluations),
    interval: ratioBootstrap(
      ratioClusters(
        evaluations,
        (evaluation) => evaluation.invalid,
        (evaluation) => evaluation.outcome === "decision",
      ),
      seed,
    ),
  };
}

export function sampleSize(evaluations: Evaluation[], repeats: number): number {
  const valid = evaluations.filter(isValidDecision);
  const clusters = new Set(valid.map((evaluation) => evaluation.scenarioId)).size;
  return effectiveSampleSize(valid.length, clusters, repeats);
}

export type Grouped = {
  platform: Map<PlatformId, Evaluation[]>;
  cluster: Map<IntentClusterId, Evaluation[]>;
};

/** One pass over the corpus producing the groupings every page needs. */
export function groupEvaluations(
  evaluations: Evaluation[],
  clusterOf: (scenarioId: string) => IntentClusterId,
): Grouped {
  const platform = new Map<PlatformId, Evaluation[]>();
  const cluster = new Map<IntentClusterId, Evaluation[]>();

  for (const evaluation of evaluations) {
    const platformBucket = platform.get(evaluation.platformId);
    if (platformBucket) platformBucket.push(evaluation);
    else platform.set(evaluation.platformId, [evaluation]);

    const clusterId = clusterOf(evaluation.scenarioId);
    const clusterBucket = cluster.get(clusterId);
    if (clusterBucket) clusterBucket.push(evaluation);
    else cluster.set(clusterId, [evaluation]);
  }

  return { platform, cluster };
}
