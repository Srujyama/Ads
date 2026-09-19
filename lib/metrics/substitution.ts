import type { BrandId, Evaluation, IntentClusterId, PlatformId } from "../corpus/types";
import { isValidDecision } from "./shares";

export type SubstitutionCell = {
  winnerId: BrandId;
  /** Share of this brand's lost decisions that the winner took. */
  share: number;
  weight: number;
  count: number;
};

export type SubstitutionRow = {
  brandId: BrandId;
  lostWeight: number;
  lostCount: number;
  cells: SubstitutionCell[];
};

/**
 * "When this brand is a serious candidate and loses, who takes the decision?"
 *
 * Restricted to decisions where the brand actually made the shortlist, because losing a decision
 * you were never in is an awareness problem, not a substitution one — and conflating the two is
 * how a choice metric degrades back into a visibility metric.
 */
export function substitutionMatrix(
  evaluations: Evaluation[],
  brandIds: BrandId[],
): Map<BrandId, SubstitutionRow> {
  const rows = new Map<BrandId, SubstitutionRow>(
    brandIds.map((brandId) => [brandId, { brandId, lostWeight: 0, lostCount: 0, cells: [] }]),
  );
  const tally = new Map<BrandId, Map<BrandId, { weight: number; count: number }>>(
    brandIds.map((brandId) => [brandId, new Map()]),
  );

  for (const evaluation of evaluations) {
    if (!isValidDecision(evaluation)) continue;
    const winner = evaluation.chosenBrandId!;
    const candidates = new Set(evaluation.considered.map((item) => item.brandId));

    for (const brandId of candidates) {
      if (brandId === winner) continue;
      const row = rows.get(brandId);
      if (!row) continue;
      row.lostWeight += evaluation.weight;
      row.lostCount += 1;
      const bucket = tally.get(brandId)!;
      const cell = bucket.get(winner) ?? { weight: 0, count: 0 };
      cell.weight += evaluation.weight;
      cell.count += 1;
      bucket.set(winner, cell);
    }
  }

  for (const [brandId, row] of rows) {
    row.cells = [...tally.get(brandId)!]
      .map(([winnerId, cell]) => ({
        winnerId,
        weight: cell.weight,
        count: cell.count,
        share: row.lostWeight === 0 ? 0 : cell.weight / row.lostWeight,
      }))
      .sort((a, b) => b.weight - a.weight);
  }

  return rows;
}

export type PairBreakdown<K extends string> = {
  key: K;
  aWeight: number;
  bWeight: number;
  aShare: number;
  bShare: number;
  count: number;
};

export type HeadToHead = {
  a: BrandId;
  b: BrandId;
  /** Decisions where both brands were serious candidates. */
  contestedCount: number;
  contestedWeight: number;
  aWins: number;
  bWins: number;
  otherWins: number;
  aShare: number;
  bShare: number;
  byCluster: PairBreakdown<IntentClusterId>[];
  byPlatform: PairBreakdown<PlatformId>[];
  aSamples: Evaluation[];
  bSamples: Evaluation[];
};

/**
 * Head-to-head over contested decisions only — the ones where both brands were actually on the
 * table. Shares are expressed within the contest, and `otherWins` is kept visible so the pair is
 * never made to look like a two-horse race when a third brand took the decision.
 */
export function headToHead(
  evaluations: Evaluation[],
  a: BrandId,
  b: BrandId,
  clusterOf: (scenarioId: string) => IntentClusterId,
): HeadToHead {
  const contested = evaluations.filter((evaluation) => {
    if (!isValidDecision(evaluation)) return false;
    const candidates = new Set(evaluation.considered.map((item) => item.brandId));
    return candidates.has(a) && candidates.has(b);
  });

  const contestedWeight = contested.reduce((sum, evaluation) => sum + evaluation.weight, 0);
  let aWeight = 0;
  let bWeight = 0;
  let aWins = 0;
  let bWins = 0;
  let otherWins = 0;

  const clusters = new Map<IntentClusterId, { a: number; b: number; count: number }>();
  const platforms = new Map<PlatformId, { a: number; b: number; count: number }>();

  for (const evaluation of contested) {
    const winner = evaluation.chosenBrandId!;
    const clusterId = clusterOf(evaluation.scenarioId);
    const cluster = clusters.get(clusterId) ?? { a: 0, b: 0, count: 0 };
    const platform = platforms.get(evaluation.platformId) ?? { a: 0, b: 0, count: 0 };
    cluster.count += 1;
    platform.count += 1;

    if (winner === a) {
      aWeight += evaluation.weight;
      aWins += 1;
      cluster.a += evaluation.weight;
      platform.a += evaluation.weight;
    } else if (winner === b) {
      bWeight += evaluation.weight;
      bWins += 1;
      cluster.b += evaluation.weight;
      platform.b += evaluation.weight;
    } else {
      otherWins += 1;
    }

    clusters.set(clusterId, cluster);
    platforms.set(evaluation.platformId, platform);
  }

  const toBreakdown = <K extends string>(
    source: Map<K, { a: number; b: number; count: number }>,
  ): PairBreakdown<K>[] =>
    [...source]
      .map(([key, value]) => {
        const pairTotal = value.a + value.b;
        return {
          key,
          aWeight: value.a,
          bWeight: value.b,
          aShare: pairTotal === 0 ? 0 : value.a / pairTotal,
          bShare: pairTotal === 0 ? 0 : value.b / pairTotal,
          count: value.count,
        };
      })
      .sort((x, y) => y.count - x.count);

  const samplesFor = (brandId: BrandId) =>
    contested.filter((evaluation) => evaluation.chosenBrandId === brandId).slice(0, 3);

  return {
    a,
    b,
    contestedCount: contested.length,
    contestedWeight,
    aWins,
    bWins,
    otherWins,
    aShare: contestedWeight === 0 ? 0 : aWeight / contestedWeight,
    bShare: contestedWeight === 0 ? 0 : bWeight / contestedWeight,
    byCluster: toBreakdown(clusters),
    byPlatform: toBreakdown(platforms),
    aSamples: samplesFor(a),
    bSamples: samplesFor(b),
  };
}

/** Canonical ordered pair slug, so `/compare/a-vs-b` and `/compare/b-vs-a` never both exist. */
export function pairSlug(a: string, b: string): string {
  return [a, b].sort().join("-vs-");
}

export function parsePairSlug(slug: string): [string, string] | null {
  const parts = slug.split("-vs-");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return [parts[0], parts[1]];
}
