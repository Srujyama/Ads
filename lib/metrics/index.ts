import { brandById, clusterById, productById } from "../corpus/catalog";
import {
  DEFAULT_CATEGORY_ID,
  REPEATS,
  categorySummaries,
  findCategoryBySlug,
  getCorpus,
} from "../corpus/generate";
import { platformById } from "../corpus/platforms";
import type {
  Brand,
  BrandId,
  CategoryId,
  Corpus,
  Evaluation,
  IntentCluster,
  IntentClusterId,
  Platform,
  PlatformId,
  Product,
  Scenario,
} from "../corpus/types";
import { detectableChange, isSeparable, overlaps, type Interval } from "./bootstrap";
import { buildHistory, delta30d, type SeriesPoint } from "./history";
import {
  choiceShares,
  constraintAccuracy,
  groupEvaluations,
  invalidRate,
  invalidWithInterval,
  isValidDecision,
  noDecisionWithInterval,
  lossReasons,
  noDecisionRate,
  sampleSize,
  stability,
  stageShares,
  winReasons,
  type BrandShare,
  type ReasonShare,
} from "./shares";
import { headToHead, substitutionMatrix, type HeadToHead, type SubstitutionRow } from "./substitution";

export type { Interval } from "./bootstrap";
export type { SeriesPoint } from "./history";
export type { ReasonShare } from "./shares";
export type { HeadToHead, SubstitutionRow, SubstitutionCell } from "./substitution";
export { pairSlug, parsePairSlug } from "./substitution";
export { overlaps, isSeparable, detectableChange } from "./bootstrap";

export type PlatformShare = {
  platform: Platform;
  share: number;
  interval: Interval;
  /** Share on this platform divided by the brand's cross-platform share. 1.0 = at baseline. */
  index: number;
  count: number;
};

export type ClusterShare = {
  cluster: IntentCluster;
  share: number;
  interval: Interval;
  rank: number;
  count: number;
};

export type BrandRecord = {
  brand: Brand;
  rank: number;
  choice: BrandShare;
  mention: { share: number; weight: number; count: number };
  consideration: { share: number; weight: number; count: number };
  conversion: number;
  stability: number;
  constraintAccuracy: number;
  history: SeriesPoint[];
  delta: number;
  significant: boolean;
  platformSplit: PlatformShare[];
  clusterShares: ClusterShare[];
  winReasons: ReasonShare[];
  lossReasons: ReasonShare[];
  substitution: SubstitutionRow;
  /**
   * Panel-wide effective sample size. Correct for Choice Share, whose denominator really is the
   * whole panel.
   */
  effectiveN: number;
  /**
   * Effective sample size over this brand's OWN decisions.
   *
   * A win/loss reason profile is computed only from decisions this brand was in, so captioning it
   * with the panel-wide n overstates the evidence behind it by roughly the number of brands. Use
   * this for any figure scoped to the brand rather than to the benchmark.
   */
  ownEffectiveN: number;
  products: Product[];
};

export type PlatformRecord = {
  platform: Platform;
  evaluationCount: number;
  decisionCount: number;
  noDecisionRate: number;
  /** Cluster-bootstrapped interval on the no-decision rate. */
  noDecisionInterval: Interval;
  invalidRate: number;
  /** Cluster-bootstrapped interval on the invalid-recommendation rate. */
  invalidInterval: Interval;
  stability: number;
  effectiveN: number;
  shares: Array<{ brand: Brand; share: number; interval: Interval; index: number }>;
  topReasons: ReasonShare[];
};

export type ClusterRecord = {
  cluster: IntentCluster;
  scenarioCount: number;
  evaluationCount: number;
  weight: number;
  noDecisionRate: number;
  invalidRate: number;
  effectiveN: number;
  shares: Array<{ brand: Brand; share: number; interval: Interval; count: number }>;
  mostDecisive: Platform;
  scenarios: Scenario[];
};

export type Mover = {
  brand: Brand;
  delta: number;
  significant: boolean;
  /** Smallest change this panel could have called at 95%, in share points. */
  detectable: number;
  share: number;
  interval: Interval;
  drivers: Array<{ cluster: IntentCluster; delta: number }>;
};

export type FunnelStage = {
  id: "mentioned" | "considered" | "chosen" | "purchased";
  label: string;
  note: string;
  value: number | null;
};

export type Benchmark = {
  meta: {
    version: string;
    runId: string;
    runDate: string;
    market: string;
    category: string;
    categorySlug: string;
    scenarioCount: number;
    platformCount: number;
    repeatCount: number;
    variantCount: number;
    evaluationCount: number;
    validDecisionCount: number;
    effectiveN: number;
  };
  brands: BrandRecord[];
  platforms: PlatformRecord[];
  clusters: ClusterRecord[];
  movers: Mover[];
  /** Funnel for the brand with the widest mention-to-choice gap — the most instructive case. */
  funnel: FunnelStage[];
  funnelBrand: Brand;
  overall: {
    stability: number;
    stabilityCells: number;
    noDecisionRate: number;
    noDecisionInterval: Interval;
    invalidRate: number;
    invalidInterval: Interval;
    providerFailureRate: number;
  };
};

/**
 * Mentioned -> Considered -> Chosen for one brand, plus the stage CHOSEN cannot measure alone.
 * "Purchased" stays null on purpose: claiming it without a calibration partner would be exactly the
 * overreach docs/05-failure-gates.md forbids.
 */
export function buildFunnel(record: BrandRecord): FunnelStage[] {
  return [
    /*
     * Named / Shortlisted / Picked — the same three words the index table puts at the top of its
     * columns, and the same three the stat labels use everywhere else.
     *
     * These read "Mentioned / Considered / Chosen", which meant the figure titled "ASICS: named,
     * shortlisted, picked" labelled its own three bars with a different set of words. Two
     * vocabularies for one ladder, inside one figure. docs/15 settles which set wins: the table's.
     */
    {
      id: "mentioned",
      label: "Named",
      note: "Anywhere in the answer",
      value: record.mention.share,
    },
    {
      id: "considered",
      label: "Shortlisted",
      note: "Put forward as a serious candidate",
      value: record.consideration.share,
    },
    {
      id: "chosen",
      label: "Picked",
      note: "And it met what the shopper asked for",
      value: record.choice.share,
    },
    {
      id: "purchased",
      label: "Bought",
      note: "Requires a calibration partner \u2014 not measured here",
      value: null,
    },
  ];
}

function buildBenchmark(categoryId: CategoryId): Benchmark {
  /*
   * `as Corpus` is the one cast in this file and it is a claim about what the metrics layer reads,
   * not about what is on the shelf. `getCorpus(<any category>)` is typed `AnyCorpus`, whose
   * products and scenarios are only guaranteed to carry the universal attributes — and nothing
   * below touches a footwear facet. Every figure here is computed from `Evaluation`, `Brand`,
   * `IntentCluster` and `Platform`, which are category-independent by construction
   * (`lib/corpus/model.ts`). The cast surfaces on `BrandRecord.products` and
   * `ClusterRecord.scenarios`, which routes that render a facet must narrow themselves.
   */
  const corpus = getCorpus(categoryId) as Corpus;
  const evaluations = corpus.evaluations;
  const brandIds = corpus.brands.map((brand) => brand.id);
  /** This category's own bootstrap stream. The pilot's is `CORPUS_SEED`, unchanged. */
  const SEED = corpus.meta.seed;
  const brandOf = new Map(corpus.brands.map((brand) => [brand.id, brand]));

  const scenarioCluster = new Map(
    corpus.scenarios.map((scenario) => [scenario.id, scenario.cluster]),
  );
  const clusterOf = (scenarioId: string) => scenarioCluster.get(scenarioId)!;

  const grouped = groupEvaluations(evaluations, clusterOf);
  const overallChoice = choiceShares(evaluations, brandIds, SEED);
  const mention = stageShares(evaluations, brandIds, "mentioned");
  const consideration = stageShares(evaluations, brandIds, "considered");
  const accuracy = constraintAccuracy(evaluations, brandIds);
  const stabilityResult = stability(evaluations, brandIds);
  const substitution = substitutionMatrix(evaluations, brandIds);

  const history = buildHistory(
    new Map(
      brandIds.map((brandId) => [
        brandId,
        { share: overallChoice.get(brandId)!.share, interval: overallChoice.get(brandId)!.interval },
      ]),
    ),
    corpus.meta.runDate,
    SEED,
  );

  // Per-platform and per-cluster shares, each with their own cluster-bootstrapped intervals.
  const platformShares = new Map<PlatformId, Map<BrandId, BrandShare>>();
  for (const [platformId, subset] of grouped.platform) {
    platformShares.set(platformId, choiceShares(subset, brandIds, SEED ^ platformId.length * 977));
  }

  const clusterShares = new Map<IntentClusterId, Map<BrandId, BrandShare>>();
  for (const [clusterId, subset] of grouped.cluster) {
    clusterShares.set(clusterId, choiceShares(subset, brandIds, SEED ^ clusterId.length * 613));
  }

  const productsByBrand = new Map<BrandId, Product[]>();
  for (const product of corpus.products) {
    const bucket = productsByBrand.get(product.brandId);
    if (bucket) bucket.push(product);
    else productsByBrand.set(product.brandId, [product]);
  }

  const ranked = [...overallChoice.values()].sort((a, b) => b.share - a.share);

  const brands: BrandRecord[] = ranked.map((share, index) => {
    const brand = brandOf.get(share.brandId)!;
    const series = history.get(share.brandId)!;
    const delta = delta30d(series);
    const previous = series[series.length - 5];

    const splits: PlatformShare[] = corpus.platforms.map((platform) => {
      const entry = platformShares.get(platform.id)!.get(share.brandId)!;
      return {
        platform,
        share: entry.share,
        interval: entry.interval,
        index: share.share === 0 ? 0 : entry.share / share.share,
        count: entry.count,
      };
    });

    const clusterList: ClusterShare[] = corpus.clusters.map((cluster) => {
      const table = clusterShares.get(cluster.id)!;
      const entry = table.get(share.brandId)!;
      const order = [...table.values()].sort((a, b) => b.share - a.share);
      return {
        cluster,
        share: entry.share,
        interval: entry.interval,
        rank: order.findIndex((item) => item.brandId === share.brandId) + 1,
        count: entry.count,
      };
    });

    return {
      brand,
      rank: index + 1,
      choice: share,
      mention: mention.get(share.brandId)!,
      consideration: consideration.get(share.brandId)!,
      conversion:
        consideration.get(share.brandId)!.weight === 0
          ? 0
          : share.weight / consideration.get(share.brandId)!.weight,
      stability: stabilityResult.byBrand.get(share.brandId) ?? 0,
      constraintAccuracy: accuracy.get(share.brandId) ?? 1,
      history: series,
      delta,
      significant: previous
        ? isSeparable(delta, share.interval.se, previous.interval.se)
        : false,
      platformSplit: splits,
      clusterShares: clusterList,
      winReasons: winReasons(evaluations, share.brandId),
      lossReasons: lossReasons(evaluations, share.brandId),
      substitution: substitution.get(share.brandId)!,
      effectiveN: sampleSize(evaluations, REPEATS),
      ownEffectiveN: sampleSize(
        evaluations.filter(
          (evaluation) =>
            evaluation.chosenBrandId === share.brandId ||
            evaluation.considered.some((item) => item.brandId === share.brandId),
        ),
        REPEATS,
      ),
      products: productsByBrand.get(share.brandId) ?? [],
    };
  });

  const platforms: PlatformRecord[] = corpus.platforms.map((platform) => {
    const subset = grouped.platform.get(platform.id)!;
    const table = platformShares.get(platform.id)!;
    const seed = SEED ^ (platform.id.length * 4409);
    const hedged = noDecisionWithInterval(subset, seed);
    const invalid = invalidWithInterval(subset, seed ^ 0x51);
    const reasons = new Map<string, number>();
    for (const evaluation of subset) {
      if (!isValidDecision(evaluation)) continue;
      for (const code of evaluation.reasons) {
        reasons.set(code, (reasons.get(code) ?? 0) + evaluation.weight);
      }
    }
    const reasonTotal = [...reasons.values()].reduce((sum, value) => sum + value, 0);

    return {
      platform,
      evaluationCount: subset.length,
      decisionCount: subset.filter(isValidDecision).length,
      noDecisionRate: hedged.value,
      noDecisionInterval: hedged.interval,
      invalidRate: invalid.value,
      invalidInterval: invalid.interval,
      stability: stability(subset, brandIds).overall,
      effectiveN: sampleSize(subset, REPEATS),
      shares: corpus.brands
        .map((brand) => {
          const entry = table.get(brand.id)!;
          const baseline = overallChoice.get(brand.id)!.share;
          return {
            brand,
            share: entry.share,
            interval: entry.interval,
            index: baseline === 0 ? 0 : entry.share / baseline,
          };
        })
        .sort((a, b) => b.share - a.share),
      topReasons: [...reasons]
        .map(([code, weight]) => ({
          code: code as ReasonShare["code"],
          weight,
          share: reasonTotal === 0 ? 0 : weight / reasonTotal,
        }))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 6),
    };
  });

  const clusters: ClusterRecord[] = corpus.clusters.map((cluster) => {
    const subset = grouped.cluster.get(cluster.id)!;
    const table = clusterShares.get(cluster.id)!;
    const scenarios = corpus.scenarios.filter((scenario) => scenario.cluster === cluster.id);

    let mostDecisive = corpus.platforms[0]!;
    let lowest = Number.POSITIVE_INFINITY;
    for (const platform of corpus.platforms) {
      const slice = subset.filter((evaluation) => evaluation.platformId === platform.id);
      const rate = noDecisionRate(slice);
      if (rate < lowest) {
        lowest = rate;
        mostDecisive = platform;
      }
    }

    return {
      cluster,
      scenarioCount: scenarios.length,
      evaluationCount: subset.length,
      weight: scenarios.reduce((sum, scenario) => sum + scenario.weight, 0),
      noDecisionRate: noDecisionRate(subset),
      invalidRate: invalidRate(subset),
      effectiveN: sampleSize(subset, REPEATS),
      shares: corpus.brands
        .map((brand) => {
          const entry = table.get(brand.id)!;
          return { brand, share: entry.share, interval: entry.interval, count: entry.count };
        })
        .sort((a, b) => b.share - a.share),
      mostDecisive,
      scenarios,
    };
  });

  const movers: Mover[] = brands
    .map((record) => ({
      brand: record.brand,
      delta: record.delta,
      significant: record.significant,
      detectable: detectableChange(
        record.choice.interval.se,
        record.history[record.history.length - 5]?.interval.se ?? record.choice.interval.se,
      ),
      share: record.choice.share,
      interval: record.choice.interval,
      drivers: record.clusterShares
        .slice()
        .sort((a, b) => b.share - a.share)
        .slice(0, 2)
        .map((entry) => ({ cluster: entry.cluster, delta: entry.share - record.choice.share })),
    }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  // The funnel is per brand. Measured across all evaluations it degenerates to "did the model name
  // anything at all", which is ~100% and says nothing. Per brand it carries the entire argument
  // against visibility metrics: being named is not being chosen.
  const overallHedged = noDecisionWithInterval(evaluations, SEED ^ 0x9e1);
  const overallInvalid = invalidWithInterval(evaluations, SEED ^ 0x9e2);

  const widestGap = brands.reduce((worst, record) =>
    record.mention.share - record.choice.share > worst.mention.share - worst.choice.share
      ? record
      : worst,
  );

  return {
    meta: {
      version: corpus.meta.version,
      runId: corpus.meta.runId,
      runDate: corpus.meta.runDate,
      market: corpus.meta.market,
      category: corpus.meta.category,
      categorySlug: corpus.meta.categorySlug,
      scenarioCount: corpus.meta.scenarioCount,
      platformCount: corpus.meta.platformCount,
      repeatCount: corpus.meta.repeatCount,
      variantCount: corpus.meta.variantCount,
      evaluationCount: corpus.meta.evaluationCount,
      validDecisionCount: corpus.meta.validDecisionCount,
      effectiveN: sampleSize(evaluations, REPEATS),
    },
    brands,
    platforms,
    clusters,
    movers,
    funnel: buildFunnel(widestGap),
    funnelBrand: widestGap.brand,
    overall: {
      stability: stabilityResult.overall,
      stabilityCells: stabilityResult.cells,
      noDecisionRate: overallHedged.value,
      noDecisionInterval: overallHedged.interval,
      invalidRate: overallInvalid.value,
      invalidInterval: overallInvalid.interval,
      providerFailureRate: corpus.meta.providerFailureCount / corpus.meta.evaluationCount,
    },
  };
}

/**
 * One benchmark per category, computed once per process.
 *
 * A `Map` rather than the single `let cached` this replaced: the instrument now points at more
 * than one shelf, and a demo that switches between them must pay the generation cost once each
 * and then show the identical numbers on every reload. Memoisation is what makes the category
 * switcher instant; the seeded generator is what makes it stable.
 */
const cached = new Map<CategoryId, Benchmark>();

/**
 * The benchmark for a category. Server-only.
 *
 * The parameter is optional and defaults to the pilot, so every one of the ~40 existing call
 * sites — the masthead, the palette, every `/brands/[slug]` — reads exactly what it always did.
 */
export function getBenchmark(categoryId: CategoryId = DEFAULT_CATEGORY_ID): Benchmark {
  let benchmark = cached.get(categoryId);
  if (!benchmark) {
    benchmark = buildBenchmark(categoryId);
    cached.set(categoryId, benchmark);
  }
  return benchmark;
}

/**
 * Every category with a run behind it, each with the one figure that says so.
 *
 * One definition, because three surfaces state this list — the masthead switcher, `/index`'s
 * "what we measure" section, and `/index`'s own validation of `?category=` — and a roster that
 * three call sites assemble separately is three rosters that drift. The `n` is `effectiveN`, the
 * same number the index caption prints, so a reader who opens the switcher and then reads the
 * caption sees one figure twice rather than two figures that nearly agree.
 *
 * Building every category's benchmark is what makes this honest and it is also why it is cheap:
 * `getBenchmark` memoises per category, and the switcher is rendered on all thirty routes in the
 * same process.
 */
export function liveCategories(): Array<{
  id: CategoryId;
  slug: string;
  name: string;
  effectiveN: number;
}> {
  return categorySummaries().map((category) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    effectiveN: getBenchmark(category.id).meta.effectiveN,
  }));
}

/**
 * The category a `?category=` slug addresses, or the pilot when it addresses nothing.
 *
 * An unknown slug resolves to the pilot rather than to a 404, for the same reason `/index`
 * tolerates a stale `?platform=`: a hand-edited or out-of-date URL should still render the
 * benchmark, not a dead end.
 */
export function resolveCategoryId(slug: string | undefined): CategoryId {
  const category = slug ? findCategoryBySlug(slug) : undefined;
  return category ? category.id : DEFAULT_CATEGORY_ID;
}

/** True for the published pilot — the one category whose URLs never carry a `?category=`. */
export function isPilotCategory(categoryId: CategoryId): boolean {
  return categoryId === DEFAULT_CATEGORY_ID;
}

export function getBrandRecord(slug: string): BrandRecord | undefined {
  return getBenchmark().brands.find((record) => record.brand.slug === slug);
}

export function getPlatformRecord(slug: string): PlatformRecord | undefined {
  return getBenchmark().platforms.find((record) => record.platform.slug === slug);
}

export function getClusterRecord(slug: string): ClusterRecord | undefined {
  return getBenchmark().clusters.find((record) => record.cluster.slug === slug);
}

export function getHeadToHead(aSlug: string, bSlug: string): HeadToHead | null {
  const corpus = getCorpus();
  const a = corpus.brands.find((brand) => brand.slug === aSlug);
  const b = corpus.brands.find((brand) => brand.slug === bSlug);
  if (!a || !b || a.id === b.id) return null;
  const scenarioCluster = new Map(
    corpus.scenarios.map((scenario) => [scenario.id, scenario.cluster]),
  );
  return headToHead(corpus.evaluations, a.id, b.id, (id) => scenarioCluster.get(id)!);
}

/** Adjacent ranks whose intervals overlap are not separable at 95% and must be shown as such. */
export function separabilityFlags(): boolean[] {
  const { brands } = getBenchmark();
  return brands.map((record, index) => {
    const next = brands[index + 1];
    return next ? !overlaps(record.choice.interval, next.choice.interval) : true;
  });
}

export function lookupProduct(productId: string): Product | undefined {
  return productById.get(productId);
}

export function lookupBrand(brandId: BrandId): Brand | undefined {
  return brandById.get(brandId);
}

export function lookupCluster(clusterId: IntentClusterId): IntentCluster | undefined {
  return clusterById.get(clusterId);
}

export function lookupPlatform(platformId: PlatformId): Platform | undefined {
  return platformById.get(platformId);
}

export function lookupScenario(scenarioId: string): Scenario | undefined {
  return getCorpus().scenarios.find((scenario) => scenario.id === scenarioId);
}

export type LedgerFilter = {
  platform?: PlatformId;
  brand?: BrandId;
  cluster?: IntentClusterId;
  outcome?: "decision" | "no-decision" | "invalid";
};

/**
 * Deterministically stratified ledger sample.
 *
 * Sorted by timestamp so the stream reads as a capture log, and the filter deliberately exposes
 * no-decisions and invalid recommendations as first-class outcomes. A ledger that shows only clean
 * wins is marketing, not an audit trail.
 */
export function getLedger(filter: LedgerFilter = {}, limit = 60): Evaluation[] {
  const corpus = getCorpus();
  const scenarioCluster = new Map(
    corpus.scenarios.map((scenario) => [scenario.id, scenario.cluster]),
  );

  return corpus.evaluations
    .filter((evaluation) => {
      if (filter.platform && evaluation.platformId !== filter.platform) return false;
      if (filter.cluster && scenarioCluster.get(evaluation.scenarioId) !== filter.cluster) return false;
      if (filter.brand) {
        const involved =
          evaluation.chosenBrandId === filter.brand ||
          evaluation.considered.some((item) => item.brandId === filter.brand);
        if (!involved) return false;
      }
      if (filter.outcome === "invalid") return evaluation.invalid;
      if (filter.outcome === "decision") return isValidDecision(evaluation);
      if (filter.outcome === "no-decision") return evaluation.outcome === "no-decision";
      return evaluation.outcome !== "provider-failure";
    })
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id))
    .slice(0, limit);
}

export function getLedgerEntry(id: string): Evaluation | undefined {
  return getCorpus().evaluations.find((evaluation) => evaluation.id === id);
}

/** A stable, stratified set of records to prerender and to link from editorial surfaces. */
export function featuredLedgerIds(count = 24): string[] {
  const corpus = getCorpus();
  const picks: Evaluation[] = [];
  for (const platform of corpus.platforms) {
    for (const outcome of ["decision", "no-decision", "invalid"] as const) {
      const match = corpus.evaluations.find(
        (evaluation) =>
          evaluation.platformId === platform.id &&
          (outcome === "invalid"
            ? evaluation.invalid
            : outcome === "decision"
              ? isValidDecision(evaluation)
              : evaluation.outcome === "no-decision"),
      );
      if (match && !picks.includes(match)) picks.push(match);
    }
  }
  const extra = corpus.evaluations
    .filter(isValidDecision)
    .filter((evaluation) => !picks.includes(evaluation))
    .slice(0, Math.max(0, count - picks.length));
  return [...picks, ...extra].slice(0, count).map((evaluation) => evaluation.id);
}

export { getCorpus };
export { getExperiments, getExperiment, type Experiment, type Effect } from "./experiments";
