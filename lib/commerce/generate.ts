/**
 * The commerce model — TRAFFIC and PURCHASE, modelled from the choice corpus.
 *
 * `docs/26-ai-commerce-measurement.md` (amendment): the demo ships modelled commerce data, and the
 * one condition is that it keeps the `EXAMPLE DATA` stamp. The second condition the doc sets is
 * harder and is the reason this file is arithmetic rather than a table of nice-looking constants:
 *
 * > Modelled FROM the choice corpus, not independent of it. […] The point of the product is that
 * > these three things relate, so the demo data must actually relate — a reviewer who checks will
 * > find the correlation is real arithmetic on the series, not a hardcoded `+0.72`.
 *
 * So nothing here is drawn free-hand. Sessions are a power transform of the published Share of
 * Choice, orders are sessions times a per-platform conversion, revenue is orders times an average
 * order value computed from the prices of the products the assistants actually picked, and the
 * correlation on the calibration page is Pearson's r over those series. Delete the corpus and this
 * file has nothing to say, which is the correct dependency for a company whose claim is that AI
 * choice moves commerce.
 *
 * ## The five decisions the model makes, and why each one
 *
 * 1. **Traffic follows choice with an elasticity above 1.** A brand that wins the recommendation
 *    does not gain traffic in proportion to its share; it gains more, because being the answer is
 *    worth more than being one of six names. `TRAFFIC_ELASTICITY = 1.5` on the share, then
 *    normalised across brands so a platform's sessions are always fully allocated.
 * 2. **The response is lagged.** Doc 26's question is whether a brand *subsequently* gains sales.
 *    A shopper who reads a recommendation on Tuesday may buy the following week, so this week's
 *    sessions respond to a blend of this week's and last week's choice (`DEMAND_RESPONSE`). That
 *    lag is what makes the calibration figure a claim about direction rather than a coincidence:
 *    the correlation peaks at lag 1, and the code finds that peak rather than asserting it.
 * 3. **Conversion is a platform property.** An assistant that hands over one named product with a
 *    link sends a shopper who has already decided; one that answers in chat and gets clicked out of
 *    curiosity sends a browser. The spread is ~4.1%–5.7%, which is enough for the table to say
 *    something other than "bigger is bigger".
 * 4. **The attribution gap is modelled, because it is the argument for the panel.** Referral
 *    analytics see the orders that arrive with a referrer. They cannot see the shopper who read the
 *    recommendation, closed the tab and typed the brand into a browser two days later — the
 *    merchant logs that as direct. So AI-ATTRIBUTED orders are a strict subset of AI-INFLUENCED
 *    demand, the ratio is a property of how a platform links out, and the gap is a first-class
 *    figure rather than a footnote.
 * 5. **Everything is platform-level.** Commerce is never reported per model version (doc 26,
 *    "A precision rule the site must state, not blur").
 *
 * ## Determinism
 *
 * Every draw comes from `mulberry32` seeded by the identity of the thing being drawn, exactly as
 * `lib/corpus/rng.ts` requires: no `Math.random`, no clock, no dependence on call order. Adding a
 * platform or a brand does not move any other platform's or brand's numbers. A figure that flickers
 * between reloads in front of a co-founder is worse than no figure.
 *
 * This file NEVER writes to the choice corpus. `CORPUS_SEED` and `METHOD_VERSION` are read, never
 * changed, and no running-shoes number moves because this module exists.
 */

import { CORPUS_SEED, METHOD_VERSION, RUN_DATE } from "../corpus/generate";
import { Rng, hashSeed } from "../corpus/rng";
import type { BrandId, Platform, PlatformId } from "../corpus/types";
import { getBenchmark, getCorpus } from "../metrics";
import type {
  AttributionGap,
  Calibration,
  CalibrationPoint,
  CommerceDeltas,
  CommerceModel,
  CommercePlatform,
  CommerceRecord,
  CommerceSeriesPoint,
  CommerceTotals,
  CommerceWeek,
} from "./types";

/* -------------------------------------------------------------------------------------------- */
/* Identity                                                                                       */
/* -------------------------------------------------------------------------------------------- */

/** Bumped when the model changes. Independent of `METHOD_VERSION`, which versions the instrument. */
export const COMMERCE_MODEL_VERSION = "Commerce model 0.1";

/**
 * Derived from the corpus identity rather than declared beside it, so the commerce series is a
 * function of the choice run it describes and cannot be re-seeded by accident.
 */
export const COMMERCE_SEED = (CORPUS_SEED ^ hashSeed(`commerce|${COMMERCE_MODEL_VERSION}`)) >>> 0;

/** The stamp. Doc 26's amendment makes this non-negotiable on every modelled figure. */
export const COMMERCE_DISCLOSURE =
  "EXAMPLE DATA — modelled, not observed. Sessions, orders and revenue are generated from the " +
  "choice corpus for product demonstration. No commerce source is connected and no merchant has " +
  "sent a single order record. These figures must not be published, cited or read as any brand's " +
  "actual performance.";

/** The model in one sentence, for a methods note under a figure. */
export const COMMERCE_BASIS =
  "Sessions are modelled from measured Share of Choice at an elasticity of 1.5, lagged one week; " +
  "orders are sessions at a per-platform conversion rate; revenue is orders at an average order " +
  "value computed from the prices of the products each platform actually picked.";

/* -------------------------------------------------------------------------------------------- */
/* Model constants                                                                                */
/* -------------------------------------------------------------------------------------------- */

/**
 * Category-wide AI-referred sessions per week across every brand on the shelf, at the start of the
 * window. Scaled so a mid-sized brand in this panel reads in the low tens of thousands of AI
 * sessions a week — small next to its total traffic, which is the honest shape of AI commerce now.
 */
const CATEGORY_WEEKLY_SESSIONS = 460_000;

/** Traffic gains more than proportionally with choice. See decision 1 in the header. */
const TRAFFIC_ELASTICITY = 1.5;

/** How this week's demand splits across this week's and last week's choice. Sums to 1. */
const DEMAND_RESPONSE = [0.35, 0.65] as const;

/** Lags tested when locating the strongest choice→purchase relationship. */
const CALIBRATION_LAGS = [0, 1, 2, 3] as const;

/** A basket is not one product: accessories, multiples and shipping sit on top of the list price. */
const BASKET_FACTOR = 1.18;

/** Log-scale dispersion. Each one is the amount of honest noise between two linked quantities. */
const INDEX_STEP = 0.035; // week-to-week drift of a platform's choice index
const CATEGORY_NOISE = 0.02; // platform-level weekly session noise
const CAPTURE_DISPERSION = 0.022; // how loosely traffic tracks choice
const CONVERSION_NOISE = 0.015;
const ATTRIBUTION_NOISE = 0.03;
const AOV_NOISE = 0.012;

const CONVERSION_FLOOR = 0.03;
const CONVERSION_CEILING = 0.07;
const ATTRIBUTION_FLOOR = 0.28;
const ATTRIBUTION_CEILING = 0.72;

type PlatformModel = {
  /** Share of the category's AI-referred sessions at the start of the window. Sums to 1. */
  reach: number;
  /** Weekly compound growth in that platform's AI-referred sessions. */
  growth: number;
  /** Baseline session→order conversion. */
  conversion: number;
  /** Baseline share of caused demand that arrives with a referrer a merchant can attribute. */
  attribution: number;
  /** Why this platform's three numbers differ from its neighbours'. Printable. */
  note: string;
};

/**
 * Platform temperaments on the commerce side.
 *
 * `lib/corpus/platforms.ts` models what each platform *chooses*; this models what happens after it
 * chooses. The two are deliberately separate files: a platform that picks well can still convert
 * badly, and collapsing the two into one "quality" number would hide the finding.
 */
const PLATFORM_MODEL: Record<PlatformId, PlatformModel> = {
  chatgpt: {
    reach: 0.52,
    growth: 1.012,
    conversion: 0.043,
    attribution: 0.41,
    note: "Largest AI referrer by far, and the hardest to attribute: most of the conversation never leaves the chat, so the purchase arrives later and looks direct.",
  },
  gemini: {
    reach: 0.19,
    growth: 1.028,
    conversion: 0.048,
    attribution: 0.47,
    note: "Growing fastest, and better attributed than chat-first surfaces because its answers sit beside results a shopper clicks.",
  },
  claude: {
    reach: 0.07,
    growth: 1.022,
    conversion: 0.057,
    attribution: 0.38,
    note: "Smallest referrer and the best converter: the shoppers who arrive have been talked through a specific requirement. Almost none of it is attributable.",
  },
  perplexity: {
    reach: 0.11,
    growth: 1.01,
    conversion: 0.052,
    attribution: 0.58,
    note: "Citation-first by design, so more of what it causes is visible in referral data than anywhere else here.",
  },
  copilot: {
    reach: 0.11,
    growth: 1.004,
    conversion: 0.041,
    attribution: 0.52,
    note: "Converts worst of the five, consistent with its constraint record on the choice side: more of its picks do not match what the shopper asked for.",
  },
};

/* -------------------------------------------------------------------------------------------- */
/* Helpers                                                                                        */
/* -------------------------------------------------------------------------------------------- */

const clamp = (value: number, low: number, high: number) =>
  value < low ? low : value > high ? high : value;

/** A seed from the identity of the draw, never from its position in a loop. */
function seedFor(kind: string, ...parts: string[]): number {
  return (hashSeed(`${kind}|${parts.join("|")}`) ^ COMMERCE_SEED) >>> 0;
}

/**
 * A shared category-demand wave. The same multiplier for every platform in a given week, so it adds
 * realistic common movement to sessions WITHOUT adding any spurious choice→purchase correlation —
 * it is, deliberately, one of the confounders `/dashboard/calibration` names.
 */
function categoryWave(week: number): number {
  return 1 + 0.035 * Math.sin((2 * Math.PI * (week + 2)) / 12);
}

/** Geometric blend of the current and previous week's choice share. See `DEMAND_RESPONSE`. */
function respondedChoice(series: number[], week: number): number {
  let logSum = 0;
  for (let back = 0; back < DEMAND_RESPONSE.length; back += 1) {
    const index = Math.max(0, week - back);
    logSum += DEMAND_RESPONSE[back]! * Math.log(Math.max(series[index]!, 1e-6));
  }
  return Math.exp(logSum);
}

function pearson(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i += 1) {
    mx += xs[i]!;
    my += ys[i]!;
  }
  mx /= n;
  my /= n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx <= 0 || syy <= 0) return 0;
  return sxy / Math.sqrt(sxx * syy);
}

/** Week-over-week log change. Returns null where either endpoint is non-positive. */
function logChange(series: number[], week: number): number | null {
  const now = series[week];
  const before = series[week - 1];
  if (now === undefined || before === undefined || now <= 0 || before <= 0) return null;
  return Math.log(now) - Math.log(before);
}

function sumTotals(parts: CommerceTotals[]): CommerceTotals {
  return parts.reduce<CommerceTotals>(
    (total, part) => ({
      sessions: total.sessions + part.sessions,
      attributedOrders: total.attributedOrders + part.attributedOrders,
      influencedOrders: total.influencedOrders + part.influencedOrders,
      revenue: total.revenue + part.revenue,
      influencedRevenue: total.influencedRevenue + part.influencedRevenue,
    }),
    { sessions: 0, attributedOrders: 0, influencedOrders: 0, revenue: 0, influencedRevenue: 0 },
  );
}

const ratio = (numerator: number, denominator: number) =>
  denominator === 0 ? 0 : numerator / denominator;

/** Trailing four-week change as a fraction of the earlier value. */
const growthOver = (series: number[]) => {
  const latest = series[series.length - 1];
  const earlier = series[series.length - 5];
  if (latest === undefined || earlier === undefined || earlier === 0) return 0;
  return (latest - earlier) / earlier;
};

/* -------------------------------------------------------------------------------------------- */
/* Stage 1 — the choice input, decomposed by platform                                             */
/* -------------------------------------------------------------------------------------------- */

/**
 * A weekly Share of Choice for every (brand, platform), built so that BOTH published anchors hold:
 *
 *   - week 11 on a platform is exactly the per-platform share `/brands/[slug]` prints, because the
 *     platform index is anchored at its measured value and multiplied by the published history;
 *   - the cross-platform series is exactly `BrandRecord.history`, untouched.
 *
 * Only the platform INDEX moves over time, as a seeded walk backwards from the measured index —
 * the same "anchor at the present" trick `lib/metrics/history.ts` uses, and for the same reason: a
 * sparkline's last point must be the number printed beside it. Each week's indices are then
 * rescaled so their decision-weighted mean matches the run week's, which keeps the decomposition
 * from drifting away from the cross-platform total it decomposes.
 */
function buildChoiceSeries(): Map<BrandId, Map<PlatformId, number[]>> {
  const benchmark = getBenchmark();
  const result = new Map<BrandId, Map<PlatformId, number[]>>();

  for (const record of benchmark.brands) {
    const weekCount = record.history.length;
    const indices = new Map<PlatformId, number[]>();

    for (const split of record.platformSplit) {
      const rng = new Rng(seedFor("choice-index", record.brand.id, split.platform.id));
      const drift = rng.range(-0.018, 0.018);
      const series = new Array<number>(weekCount);
      series[weekCount - 1] = split.index;
      for (let week = weekCount - 2; week >= 0; week -= 1) {
        const step = drift + rng.normal(0, INDEX_STEP);
        series[week] = Math.max(series[week + 1]! * Math.exp(-step), 0.2);
      }
      indices.set(split.platform.id, series);
    }

    const weights = new Map(record.platformSplit.map((split) => [split.platform.id, split.count]));
    const weightTotal = [...weights.values()].reduce((sum, value) => sum + value, 0);
    const weightedIndex = (week: number) =>
      weightTotal === 0
        ? 1
        : record.platformSplit.reduce(
            (sum, split) => sum + weights.get(split.platform.id)! * indices.get(split.platform.id)![week]!,
            0,
          ) / weightTotal;

    const target = weightedIndex(weekCount - 1);
    for (let week = 0; week < weekCount - 1; week += 1) {
      const actual = weightedIndex(week);
      if (actual <= 0) continue;
      const scale = target / actual;
      for (const series of indices.values()) series[week] = series[week]! * scale;
    }

    const perPlatform = new Map<PlatformId, number[]>();
    for (const [platformId, index] of indices) {
      perPlatform.set(
        platformId,
        index.map((value, week) => clamp(record.history[week]!.value * value, 0.002, 0.98)),
      );
    }
    result.set(record.brand.id, perPlatform);
  }

  return result;
}

/* -------------------------------------------------------------------------------------------- */
/* Stage 2 — average order value, from what the assistants actually picked                        */
/* -------------------------------------------------------------------------------------------- */

/**
 * Per (brand, platform) average order value, computed as the decision-weighted mean price of the
 * products that platform actually chose from that brand, times a basket factor.
 *
 * This is the one place the commerce model reaches all the way into the evaluation records, and it
 * is worth it: it means AOV differs by platform for a reason a reader can audit — a platform that
 * leans on price picks the cheaper shoe in the line and books a lower average order.
 */
function buildAov(): Map<string, number> {
  const corpus = getCorpus();
  const priceOf = new Map(corpus.products.map((product) => [product.id, product.price]));
  const weighted = new Map<string, { price: number; weight: number }>();

  for (const evaluation of corpus.evaluations) {
    if (evaluation.outcome !== "decision" || evaluation.invalid) continue;
    if (!evaluation.chosenProductId || !evaluation.chosenBrandId) continue;
    const price = priceOf.get(evaluation.chosenProductId);
    if (price === undefined) continue;
    const key = `${evaluation.chosenBrandId}|${evaluation.platformId}`;
    const entry = weighted.get(key) ?? { price: 0, weight: 0 };
    entry.price += price * evaluation.weight;
    entry.weight += evaluation.weight;
    weighted.set(key, entry);
  }

  // Brand-level fallback for a (brand, platform) cell with no valid decision in the run.
  const brandMean = new Map<BrandId, { price: number; count: number }>();
  for (const product of corpus.products) {
    const entry = brandMean.get(product.brandId) ?? { price: 0, count: 0 };
    entry.price += product.price;
    entry.count += 1;
    brandMean.set(product.brandId, entry);
  }

  const result = new Map<string, number>();
  for (const brand of corpus.brands) {
    const fallback = brandMean.get(brand.id);
    for (const platform of corpus.platforms) {
      const key = `${brand.id}|${platform.id}`;
      const entry = weighted.get(key);
      const base =
        entry && entry.weight > 0
          ? entry.price / entry.weight
          : fallback && fallback.count > 0
            ? fallback.price / fallback.count
            : 150;
      result.set(key, base * BASKET_FACTOR);
    }
  }
  return result;
}

/* -------------------------------------------------------------------------------------------- */
/* Stage 3 — the market                                                                           */
/* -------------------------------------------------------------------------------------------- */

type Cell = {
  sessions: number[];
  attributedOrders: number[];
  influencedOrders: number[];
  revenue: number[];
  influencedRevenue: number[];
  aov: number[];
};

function buildModel(): CommerceModel {
  const benchmark = getBenchmark();
  const corpus = getCorpus();
  const platforms: Platform[] = corpus.platforms;
  const records = benchmark.brands;
  const weekCount = records[0]!.history.length;
  const weekMeta = records[0]!.history.map((point) => ({
    week: point.week,
    weekStart: point.weekStart,
    label: point.label,
  }));

  const choice = buildChoiceSeries();
  const aovBase = buildAov();

  // --- the category's AI-referred sessions, per platform per week ------------------------------
  const categorySessions = new Map<PlatformId, number[]>();
  for (const platform of platforms) {
    const model = PLATFORM_MODEL[platform.id];
    const rng = new Rng(seedFor("category-sessions", platform.id));
    const series = new Array<number>(weekCount);
    for (let week = 0; week < weekCount; week += 1) {
      series[week] =
        CATEGORY_WEEKLY_SESSIONS *
        model.reach *
        Math.pow(model.growth, week) *
        categoryWave(week) *
        Math.exp(rng.normal(0, CATEGORY_NOISE));
    }
    categorySessions.set(platform.id, series);
  }

  // --- each brand's capture of those sessions ---------------------------------------------------
  // Raw capture is the responded choice share at the traffic elasticity, jittered; it is then
  // normalised across brands so a platform's sessions are fully allocated and `sessionShare` is a
  // share of something real rather than an unbounded index.
  const rawCapture = new Map<string, number[]>();
  for (const record of records) {
    for (const platform of platforms) {
      const series = choice.get(record.brand.id)!.get(platform.id)!;
      const rng = new Rng(seedFor("capture", record.brand.id, platform.id));
      const raw = new Array<number>(weekCount);
      for (let week = 0; week < weekCount; week += 1) {
        raw[week] =
          Math.pow(respondedChoice(series, week), TRAFFIC_ELASTICITY) *
          Math.exp(rng.normal(0, CAPTURE_DISPERSION));
      }
      rawCapture.set(`${record.brand.id}|${platform.id}`, raw);
    }
  }

  // --- conversion, attribution and AOV, then the integers everything else is derived from -------
  const cells = new Map<string, Cell>();
  for (const record of records) {
    const brandConversionRng = new Rng(seedFor("brand-conversion", record.brand.id));
    // A brand-level conversion factor, small enough that the PLATFORM spread stays the story.
    const brandConversion = brandConversionRng.range(0.93, 1.07);

    for (const platform of platforms) {
      const model = PLATFORM_MODEL[platform.id];
      const key = `${record.brand.id}|${platform.id}`;
      const raw = rawCapture.get(key)!;
      const category = categorySessions.get(platform.id)!;
      const conversionRng = new Rng(seedFor("conversion", record.brand.id, platform.id));
      const attributionRng = new Rng(seedFor("attribution", record.brand.id, platform.id));
      const aovRng = new Rng(seedFor("aov", record.brand.id, platform.id));
      const base = aovBase.get(key)!;

      const cell: Cell = {
        sessions: [],
        attributedOrders: [],
        influencedOrders: [],
        revenue: [],
        influencedRevenue: [],
        aov: [],
      };

      for (let week = 0; week < weekCount; week += 1) {
        const captureTotal = records.reduce(
          (sum, other) => sum + rawCapture.get(`${other.brand.id}|${platform.id}`)![week]!,
          0,
        );
        const capture = captureTotal === 0 ? 0 : raw[week]! / captureTotal;
        const sessions = Math.max(1, Math.round(category[week]! * capture));

        const conversion = clamp(
          model.conversion * brandConversion * Math.exp(conversionRng.normal(0, CONVERSION_NOISE)),
          CONVERSION_FLOOR,
          CONVERSION_CEILING,
        );
        const attributedOrders = Math.min(sessions, Math.max(0, Math.round(sessions * conversion)));

        const attributionRate = clamp(
          model.attribution * Math.exp(attributionRng.normal(0, ATTRIBUTION_NOISE)),
          ATTRIBUTION_FLOOR,
          ATTRIBUTION_CEILING,
        );
        const influencedOrders = Math.max(
          attributedOrders,
          Math.round(attributedOrders / attributionRate),
        );

        const aov =
          Math.round(base * Math.exp(aovRng.normal(0, AOV_NOISE)) * 100) / 100;

        cell.sessions.push(sessions);
        cell.attributedOrders.push(attributedOrders);
        cell.influencedOrders.push(influencedOrders);
        cell.aov.push(aov);
        cell.revenue.push(Math.round(attributedOrders * aov));
        cell.influencedRevenue.push(Math.round(influencedOrders * aov));
      }

      cells.set(key, cell);
    }
  }

  // --- shares, computed from the stored integers rather than from the model's intermediates -----
  const platformWeekSessions = new Map<PlatformId, number[]>();
  const platformWeekOrders = new Map<PlatformId, number[]>();
  for (const platform of platforms) {
    const sessions = new Array<number>(weekCount).fill(0);
    const orders = new Array<number>(weekCount).fill(0);
    for (const record of records) {
      const cell = cells.get(`${record.brand.id}|${platform.id}`)!;
      for (let week = 0; week < weekCount; week += 1) {
        sessions[week] = sessions[week]! + cell.sessions[week]!;
        orders[week] = orders[week]! + cell.attributedOrders[week]!;
      }
    }
    platformWeekSessions.set(platform.id, sessions);
    platformWeekOrders.set(platform.id, orders);
  }

  // Every (brand, platform) choice/purchase pair in the panel. This is the evidence base for the
  // calibration model doc 26 calls the moat: "the historical mapping between AI decisions and
  // economic outcomes" is estimated across brands, not from one brand's twelve weeks.
  const panelSeries: ChoicePurchaseSeries[] = [];
  for (const record of records) {
    for (const platform of platforms) {
      panelSeries.push({
        platformId: platform.id,
        platform,
        choice: choice.get(record.brand.id)!.get(platform.id)!,
        orders: cells.get(`${record.brand.id}|${platform.id}`)!.attributedOrders,
      });
    }
  }
  const panelCalibration = estimateCalibration(panelSeries, panelSeries, weekMeta);

  const brandRecords = records.map((record) =>
    buildBrandRecord(record.brand.id, record.brand.name, record.brand.slug, {
      platforms,
      weekCount,
      weekMeta,
      choice: choice.get(record.brand.id)!,
      history: record.history.map((point) => point.value),
      cells,
      platformWeekSessions,
      platformWeekOrders,
      panelSeries,
      panelLagWeeks: panelCalibration.lagWeeks,
      choiceDelta: record.delta,
    }),
  );

  const byPlatform = platforms.map((platform) => {
    const totals = sumTotals(
      records.map((record) => cellTotals(cells.get(`${record.brand.id}|${platform.id}`)!)),
    );
    return { platformId: platform.id, platform, totals };
  });
  const categoryTotals = sumTotals(byPlatform.map((entry) => entry.totals));

  return {
    modelVersion: COMMERCE_MODEL_VERSION,
    disclosure: COMMERCE_DISCLOSURE,
    window: {
      start: weekMeta[0]!.weekStart,
      end: weekMeta[weekCount - 1]!.weekStart,
      weeks: weekCount,
      runDate: RUN_DATE,
    },
    brands: brandRecords,
    byPlatform: byPlatform.map((entry) => ({
      ...entry,
      reachShare: ratio(entry.totals.sessions, categoryTotals.sessions),
      conversion: ratio(entry.totals.attributedOrders, entry.totals.sessions),
      attributionRate: ratio(entry.totals.attributedOrders, entry.totals.influencedOrders),
      aov: ratio(entry.totals.revenue, entry.totals.attributedOrders),
    })),
    totals: categoryTotals,
    calibration: panelCalibration,
    attribution: attributionGap(
      categoryTotals,
      byPlatform.map((entry) => ({
        platformId: entry.platformId,
        platform: entry.platform,
        totals: entry.totals,
      })),
    ),
  };
}

function cellTotals(cell: Cell): CommerceTotals {
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  return {
    sessions: sum(cell.sessions),
    attributedOrders: sum(cell.attributedOrders),
    influencedOrders: sum(cell.influencedOrders),
    revenue: sum(cell.revenue),
    influencedRevenue: sum(cell.influencedRevenue),
  };
}

function attributionGap(
  totals: CommerceTotals,
  parts: Array<{ platformId: PlatformId; platform: Platform; totals: CommerceTotals }>,
): AttributionGap {
  const coverage = ratio(totals.attributedOrders, totals.influencedOrders);
  return {
    attributedOrders: totals.attributedOrders,
    influencedOrders: totals.influencedOrders,
    unattributedOrders: totals.influencedOrders - totals.attributedOrders,
    attributedRevenue: totals.revenue,
    influencedRevenue: totals.influencedRevenue,
    unattributedRevenue: totals.influencedRevenue - totals.revenue,
    coverage,
    gap: 1 - coverage,
    byPlatform: parts.map((part) => {
      const partCoverage = ratio(part.totals.attributedOrders, part.totals.influencedOrders);
      return {
        platformId: part.platformId,
        platform: part.platform,
        coverage: partCoverage,
        gap: 1 - partCoverage,
        unattributedOrders: part.totals.influencedOrders - part.totals.attributedOrders,
        unattributedRevenue: part.totals.influencedRevenue - part.totals.revenue,
      };
    }),
  };
}

type BrandInputs = {
  platforms: Platform[];
  weekCount: number;
  weekMeta: Array<{ week: number; weekStart: string; label: string }>;
  choice: Map<PlatformId, number[]>;
  history: number[];
  cells: Map<string, Cell>;
  platformWeekSessions: Map<PlatformId, number[]>;
  platformWeekOrders: Map<PlatformId, number[]>;
  /** Every brand's series, for the panel-wide per-platform estimate. */
  panelSeries: ChoicePurchaseSeries[];
  /** The lag estimated on the panel. Locked, not re-searched per brand. */
  panelLagWeeks: number;
  choiceDelta: number;
};

function buildBrandRecord(
  brandId: BrandId,
  brandName: string,
  brandSlug: string,
  input: BrandInputs,
): CommerceRecord {
  const { platforms, weekCount, weekMeta, choice, history, cells } = input;

  // Per-week totals for this brand across platforms, needed for the channel mix.
  const brandWeekSessions = new Array<number>(weekCount).fill(0);
  const brandWeekOrders = new Array<number>(weekCount).fill(0);
  const brandWeekInfluenced = new Array<number>(weekCount).fill(0);
  const brandWeekRevenue = new Array<number>(weekCount).fill(0);
  const brandWeekInfluencedRevenue = new Array<number>(weekCount).fill(0);
  for (const platform of platforms) {
    const cell = cells.get(`${brandId}|${platform.id}`)!;
    for (let week = 0; week < weekCount; week += 1) {
      brandWeekSessions[week] = brandWeekSessions[week]! + cell.sessions[week]!;
      brandWeekOrders[week] = brandWeekOrders[week]! + cell.attributedOrders[week]!;
      brandWeekInfluenced[week] = brandWeekInfluenced[week]! + cell.influencedOrders[week]!;
      brandWeekRevenue[week] = brandWeekRevenue[week]! + cell.revenue[week]!;
      brandWeekInfluencedRevenue[week] =
        brandWeekInfluencedRevenue[week]! + cell.influencedRevenue[week]!;
    }
  }

  // Reach share is a property of the platform, not of this brand: the platform's share of the
  // CATEGORY's AI sessions, computed from every brand's sessions rather than only this one's.
  const categoryWindow = new Map<PlatformId, number>(
    platforms.map((platform) => [
      platform.id,
      input.platformWeekSessions.get(platform.id)!.reduce((sum, value) => sum + value, 0),
    ]),
  );
  const categoryTotal = [...categoryWindow.values()].reduce((sum, value) => sum + value, 0);

  const calibration = estimateCalibration(
    platforms.map((platform) => ({
      platformId: platform.id,
      platform,
      choice: choice.get(platform.id)!,
      orders: cells.get(`${brandId}|${platform.id}`)!.attributedOrders,
    })),
    input.panelSeries,
    weekMeta,
    input.panelLagWeeks,
  );
  const perPlatformR = new Map(calibration.byPlatform.map((entry) => [entry.platformId, entry.r]));

  const commercePlatforms: CommercePlatform[] = platforms.map((platform) => {
    const cell = cells.get(`${brandId}|${platform.id}`)!;
    const choiceSeries = choice.get(platform.id)!;
    const platformSessions = input.platformWeekSessions.get(platform.id)!;
    const platformOrders = input.platformWeekOrders.get(platform.id)!;

    const weeks: CommerceWeek[] = weekMeta.map((meta, week) => {
      const sessions = cell.sessions[week]!;
      const attributedOrders = cell.attributedOrders[week]!;
      const influencedOrders = cell.influencedOrders[week]!;
      return {
        week: meta.week,
        weekStart: meta.weekStart,
        label: meta.label,
        choiceShare: choiceSeries[week]!,
        sessions,
        attributedOrders,
        influencedOrders,
        conversion: ratio(attributedOrders, sessions),
        aov: cell.aov[week]!,
        revenue: cell.revenue[week]!,
        influencedRevenue: cell.influencedRevenue[week]!,
        attributionRate: ratio(attributedOrders, influencedOrders),
        sessionShare: ratio(sessions, platformSessions[week]!),
        orderShare: ratio(attributedOrders, platformOrders[week]!),
        trafficMix: ratio(sessions, brandWeekSessions[week]!),
        purchaseMix: ratio(attributedOrders, brandWeekOrders[week]!),
      };
    });

    const totals = cellTotals(cell);
    const latest = weeks[weeks.length - 1]!;
    const windowPlatformSessions = platformSessions.reduce((sum, value) => sum + value, 0);
    const windowPlatformOrders = platformOrders.reduce((sum, value) => sum + value, 0);
    const windowBrandSessions = brandWeekSessions.reduce((sum, value) => sum + value, 0);
    const windowBrandOrders = brandWeekOrders.reduce((sum, value) => sum + value, 0);

    return {
      platformId: platform.id,
      platform,
      weeks,
      latest,
      totals,
      reachShare: ratio(categoryWindow.get(platform.id)!, categoryTotal),
      choiceShare: latest.choiceShare,
      sessionShare: ratio(totals.sessions, windowPlatformSessions),
      orderShare: ratio(totals.attributedOrders, windowPlatformOrders),
      trafficMix: ratio(totals.sessions, windowBrandSessions),
      purchaseMix: ratio(totals.attributedOrders, windowBrandOrders),
      conversion: ratio(totals.attributedOrders, totals.sessions),
      attributionRate: ratio(totals.attributedOrders, totals.influencedOrders),
      aov: ratio(totals.revenue, totals.attributedOrders),
      correlation: perPlatformR.get(platform.id) ?? 0,
      deltas: {
        sessions: growthOver(cell.sessions),
        orders: growthOver(cell.attributedOrders),
        revenue: growthOver(cell.revenue),
        choice: choiceSeries[weekCount - 1]! - (choiceSeries[weekCount - 5] ?? choiceSeries[0]!),
      },
    };
  });

  const series: CommerceSeriesPoint[] = weekMeta.map((meta, week) => ({
    week: meta.week,
    weekStart: meta.weekStart,
    label: meta.label,
    choiceShare: history[week]!,
    sessions: brandWeekSessions[week]!,
    attributedOrders: brandWeekOrders[week]!,
    influencedOrders: brandWeekInfluenced[week]!,
    revenue: brandWeekRevenue[week]!,
    influencedRevenue: brandWeekInfluencedRevenue[week]!,
    conversion: ratio(brandWeekOrders[week]!, brandWeekSessions[week]!),
  }));

  const totals = sumTotals(commercePlatforms.map((entry) => entry.totals));
  const deltas: CommerceDeltas = {
    sessions: growthOver(brandWeekSessions),
    orders: growthOver(brandWeekOrders),
    revenue: growthOver(brandWeekRevenue),
    choice: input.choiceDelta,
  };

  return {
    brandId,
    brandName,
    brandSlug,
    window: {
      start: weekMeta[0]!.weekStart,
      end: weekMeta[weekCount - 1]!.weekStart,
      weeks: weekCount,
      runDate: RUN_DATE,
    },
    platforms: commercePlatforms,
    totals,
    series,
    latest: series[series.length - 1]!,
    deltas,
    conversion: ratio(totals.attributedOrders, totals.sessions),
    aov: ratio(totals.revenue, totals.attributedOrders),
    attribution: attributionGap(
      totals,
      commercePlatforms.map((entry) => ({
        platformId: entry.platformId,
        platform: entry.platform,
        totals: entry.totals,
      })),
    ),
    calibration,
    modelled: true,
    modelVersion: COMMERCE_MODEL_VERSION,
    disclosure: COMMERCE_DISCLOSURE,
    basis: COMMERCE_BASIS,
  };
}

/* -------------------------------------------------------------------------------------------- */
/* Stage 4 — calibration                                                                          */
/* -------------------------------------------------------------------------------------------- */

/**
 * Pearson's r between the week-over-week log change in Share of Choice and the week-over-week log
 * change in AI-attributed orders `lag` weeks later, pooled over every (platform, week) pair.
 *
 * Why changes and not levels: see the note on `Calibration` in `./types`. Why pooled and not one
 * series: five platforms × twelve weeks is fifty-odd paired observations, which is enough to put an
 * r on a page; one platform's ten points is not. The per-platform numbers are reported beside it so
 * a reader can see the pooled figure is not carried by a single surface.
 */
type ChoicePurchaseSeries = {
  platformId: PlatformId;
  platform: Platform;
  choice: number[];
  orders: number[];
};

/**
 * Pearson's r between the week-over-week log change in Share of Choice and the week-over-week log
 * change in AI-attributed orders `lag` weeks later, pooled over every (series, week) pair given.
 *
 * Why changes and not levels: see the note on `Calibration` in `./types`. Why pooled: one series of
 * twelve weeks yields ten paired observations, and an r on ten points has a standard error near
 * 0.3 — large enough that a platform can print a NEGATIVE correlation out of pure sampling noise
 * while the relationship is real. Pooling is not decoration here; it is the difference between an
 * estimate and a coin flip. `byPlatform` is therefore always estimated across every brand in the
 * panel, which is also the honest scope for the question it answers: "does choice move purchases on
 * Gemini?" is a question about Gemini, and the evidence is every brand's series on it.
 */
function estimateCalibration(
  series: ChoicePurchaseSeries[],
  panelSeries: ChoicePurchaseSeries[],
  weekMeta: Array<{ week: number; weekStart: string; label: string }>,
  lockedLag?: number,
): Calibration {
  const pairsAt = (source: ChoicePurchaseSeries[], lag: number) => {
    const xs: number[] = [];
    const ys: number[] = [];
    const points: CalibrationPoint[] = [];
    for (const entry of source) {
      for (let week = 1; week + lag < entry.choice.length; week += 1) {
        const x = logChange(entry.choice, week);
        const y = logChange(entry.orders, week + lag);
        if (x === null || y === null) continue;
        xs.push(x);
        ys.push(y);
        points.push({
          platformId: entry.platformId,
          week: weekMeta[week]!.week,
          weekStart: weekMeta[week]!.weekStart,
          choiceChange: x,
          purchaseChange: y,
        });
      }
    }
    return { xs, ys, points };
  };

  const byLag = CALIBRATION_LAGS.map((lag) => {
    const { xs, ys } = pairsAt(series, lag);
    return { lagWeeks: lag, r: pearson(xs, ys), n: xs.length };
  });

  // The headline lag is FOUND, not asserted: whichever lag the series relate most strongly at. The
  // model responds to choice with a one-week lag, so this should land on 1 — and if a change to the
  // model breaks that, the reported lag moves rather than silently lying about the shape.
  //
  // It is found ONCE, on the panel, and then LOCKED for every brand below it. Two reasons, and the
  // second is the important one: fifty points is too few to choose a lag on without fitting the
  // noise, and a site whose panel figure says "one week" while a brand page says "same week" is
  // reporting a search result as if it were a property of that brand.
  const byLagMax = byLag.reduce((strongest, entry) => (entry.r > strongest.r ? entry : strongest));
  const best =
    lockedLag === undefined
      ? byLagMax
      : (byLag.find((entry) => entry.lagWeeks === lockedLag) ?? byLagMax);
  const { xs, ys, points } = pairsAt(series, best.lagWeeks);
  const r = pearson(xs, ys);

  const platformOrder: PlatformId[] = [];
  const grouped = new Map<PlatformId, { platform: Platform; xs: number[]; ys: number[] }>();
  for (const entry of panelSeries) {
    let bucket = grouped.get(entry.platformId);
    if (!bucket) {
      bucket = { platform: entry.platform, xs: [], ys: [] };
      grouped.set(entry.platformId, bucket);
      platformOrder.push(entry.platformId);
    }
    for (let week = 1; week + best.lagWeeks < entry.choice.length; week += 1) {
      const x = logChange(entry.choice, week);
      const y = logChange(entry.orders, week + best.lagWeeks);
      if (x === null || y === null) continue;
      bucket.xs.push(x);
      bucket.ys.push(y);
    }
  }

  const byPlatform = platformOrder.map((platformId) => {
    const bucket = grouped.get(platformId)!;
    return {
      platformId,
      platform: bucket.platform,
      r: pearson(bucket.xs, bucket.ys),
      n: bucket.xs.length,
    };
  });

  return {
    method: "pearson-on-log-change",
    lagWeeks: best.lagWeeks,
    r,
    rSquared: r * r,
    n: xs.length,
    byLag,
    byPlatform,
    points,
    note:
      `Week-over-week change in Share of Choice against the change in AI-attributed orders ` +
      `${best.lagWeeks} week${best.lagWeeks === 1 ? "" : "s"} later, over ${xs.length} paired ` +
      `platform-weeks. ${METHOD_VERSION} choice series, ${COMMERCE_MODEL_VERSION} commerce series.`,
  };
}

/* -------------------------------------------------------------------------------------------- */
/* Entry points                                                                                   */
/* -------------------------------------------------------------------------------------------- */

const cache = new Map<string, CommerceModel>();

/**
 * The modelled market, computed once per benchmark identity. Server-only, like `getBenchmark()`.
 *
 * Keyed rather than a single slot because the corpus is becoming category-addressed: commerce is
 * downstream of whichever choice run is active, so a category switch must rebuild it rather than
 * serve the first category's sessions under the second category's name.
 */
export function getCommerceModel(): CommerceModel {
  const { meta } = getBenchmark();
  const key = `${meta.categorySlug}|${meta.runId}|${meta.version}`;
  let model = cache.get(key);
  if (!model) {
    model = buildModel();
    cache.set(key, model);
  }
  return model;
}

/** Rebuilds from scratch, ignoring the cache. Tests use it to prove the model is deterministic. */
export function buildCommerceModel(): CommerceModel {
  return buildModel();
}
