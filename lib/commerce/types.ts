/**
 * The commerce contract — the TRAFFIC and PURCHASE two thirds of the product.
 *
 * `lib/corpus` and `lib/metrics` model ONE box of `CHOICE → TRAFFIC → PURCHASE`. This module models
 * the other two and the arrow between them. Everything here is MODELLED, not observed: no partner
 * has connected a source, and `docs/26-ai-commerce-measurement.md` (amendment) permits modelled
 * commerce data on exactly one condition — it keeps the `EXAMPLE DATA` stamp the choice figures
 * already carry. Every record below therefore carries `modelled: true` and a `disclosure`, so a
 * surface cannot render one of these numbers without the means to label it.
 *
 * ## Two resolutions, never blurred (doc 26, "A precision rule the site must state, not blur")
 *
 * Commerce is reported PER PLATFORM and never per model version. A merchant's order record says
 * `ChatGPT`; it does not say which snapshot answered. That rule is structural here: the only
 * platform handle in this file is `PlatformId`, and nothing in it reaches `modelSnapshot`.
 *
 * ## Four different shares, four different denominators
 *
 * Commerce data drowns in the word "share", so each one is named for its denominator:
 *
 * | field | denominator | reads as |
 * |---|---|---|
 * | `choiceShare` | this platform's valid decisions | "ChatGPT picks this brand 17% of the time" |
 * | `sessionShare` | this platform's AI-referred sessions, all brands | "…and 15% of its shoppers land here" |
 * | `orderShare` | this platform's AI-attributed orders, all brands | "…and 16% of its orders are ours" |
 * | `trafficMix` / `purchaseMix` | THIS brand's own AI sessions / orders, all platforms | "58% of our AI traffic is ChatGPT" |
 *
 * `choiceShare → sessionShare → orderShare` is the product thesis written as three numbers with the
 * same denominator, which is the pairing the calibration figure correlates. `trafficMix` and
 * `purchaseMix` are the per-brand channel mix, and they sum to 1 across platforms.
 */

import type { BrandId, Platform, PlatformId } from "../corpus/types";

/** One platform-week. Every ratio here is arithmetic on the integers beside it, not a stored float
 *  that happens to agree with them — a reader with a calculator gets the same answer. */
export type CommerceWeek = {
  /** 0–11. Week 11 is the run week, and its choice share is exactly the published figure. */
  week: number;
  weekStart: string;
  label: string;

  /** Share of Choice for this brand on this platform, in this week. The model's input. */
  choiceShare: number;

  /** AI-referred sessions this platform sent this brand. */
  sessions: number;
  /** Orders the merchant can SEE as AI-originated. A subset of `influencedOrders`. */
  attributedOrders: number;
  /** Orders the assistant actually caused, including the ones that arrive looking like direct. */
  influencedOrders: number;
  /** `attributedOrders / sessions`. */
  conversion: number;
  /** Mean order value, in dollars, derived from the products this platform actually picked. */
  aov: number;
  /** `attributedOrders × aov`, dollars. */
  revenue: number;
  /** `influencedOrders × aov`, dollars. */
  influencedRevenue: number;
  /** `attributedOrders / influencedOrders` — the fraction of caused demand the merchant can see. */
  attributionRate: number;

  /** Within-platform, across brands. The traffic analogue of `choiceShare`. */
  sessionShare: number;
  /** Within-platform, across brands. The purchase analogue of `choiceShare`. */
  orderShare: number;
  /** Within-brand, across platforms. Sums to 1 over the platforms in a week. */
  trafficMix: number;
  /** Within-brand, across platforms. Sums to 1 over the platforms in a week. */
  purchaseMix: number;
};

export type CommerceTotals = {
  sessions: number;
  attributedOrders: number;
  influencedOrders: number;
  revenue: number;
  influencedRevenue: number;
};

/** Trailing four-week change, as a fraction of the earlier value (0.08 = +8%). */
export type CommerceDeltas = {
  sessions: number;
  orders: number;
  revenue: number;
  /** In share POINTS, like every other choice delta on the site. */
  choice: number;
};

export type CommercePlatform = {
  platformId: PlatformId;
  platform: Platform;
  weeks: CommerceWeek[];
  /** Week 11 — the run week. */
  latest: CommerceWeek;
  totals: CommerceTotals;

  /** This platform's share of the category's AI-referred sessions, over the window. Modelled. */
  reachShare: number;
  /** Run-week Share of Choice. Identical to the published per-platform figure. */
  choiceShare: number;
  /** Window-level versions of the four shares above. */
  sessionShare: number;
  orderShare: number;
  trafficMix: number;
  purchaseMix: number;

  /** Window-level `attributedOrders / sessions`. */
  conversion: number;
  /** Window-level `attributedOrders / influencedOrders`. */
  attributionRate: number;
  /** Window-level `revenue / attributedOrders`. */
  aov: number;
  /**
   * This platform's choice→purchase correlation at the headline lag, estimated across every brand in
   * the panel. Panel-wide rather than brand-scoped for the reason `Calibration.byPlatform` gives.
   */
  correlation: number;
  deltas: CommerceDeltas;
};

/**
 * The attribution gap — the most interesting number on the site, and the argument for the panel.
 *
 * An assistant recommends, the shopper does not click, and buys two days later by typing the brand
 * into a browser. The merchant logs that order as direct. Referral analytics cannot see it, so an
 * AI-commerce number built only from referral data understates AI's effect by whatever this gap is.
 * `coverage` is the fraction of caused demand a merchant can see; `gap` is the fraction it cannot.
 */
export type AttributionGap = {
  attributedOrders: number;
  influencedOrders: number;
  /** `influencedOrders − attributedOrders`: caused, invisible to referral analytics. */
  unattributedOrders: number;
  attributedRevenue: number;
  influencedRevenue: number;
  unattributedRevenue: number;
  /** `attributedOrders / influencedOrders`. */
  coverage: number;
  /** `1 − coverage`. */
  gap: number;
  byPlatform: Array<{
    platformId: PlatformId;
    platform: Platform;
    coverage: number;
    gap: number;
    unattributedOrders: number;
    unattributedRevenue: number;
  }>;
};

/** One (platform, week) pair in the calibration scatter: a choice move against a purchase move. */
export type CalibrationPoint = {
  platformId: PlatformId;
  /** The week the CHOICE moved. The purchase move is read `lagWeeks` later. */
  week: number;
  weekStart: string;
  /** Log change in Share of Choice, week over week. */
  choiceChange: number;
  /** Log change in AI-attributed orders, `lagWeeks` later. */
  purchaseChange: number;
};

/**
 * The calibration result — the question the company exists to answer, computed rather than asserted.
 *
 * > When CHOSEN sees a brand gain Share of Choice on a platform, does that brand subsequently gain
 * > sales originated on that platform?
 *
 * Measured on LOG CHANGES, not levels, and that choice is the whole point. Correlating levels would
 * report a number dominated by the fact that big platforms are big — ChatGPT sends the most traffic
 * and wins the most decisions, so any two level series on this site correlate at r > 0.9 while
 * saying nothing. Changes ask the question the sentence actually asks: when the choice series MOVED,
 * did the purchase series move after it? `byLag` is the evidence that the answer has a direction —
 * the correlation peaks one week after the choice move, not before it.
 */
export type Calibration = {
  method: "pearson-on-log-change";
  /** The lag with the strongest relationship. The headline `r` is measured at this lag. */
  lagWeeks: number;
  r: number;
  rSquared: number;
  /** Paired (platform, week) observations behind `r`. */
  n: number;
  byLag: Array<{ lagWeeks: number; r: number; n: number }>;
  /**
   * Per-platform, and always estimated across EVERY brand in the panel rather than only the brand
   * this record belongs to — which is why its `n` is larger than the pooled `n` above.
   *
   * Ten paired weeks put a standard error of roughly 0.3 on an r, enough for one platform to print
   * a negative correlation out of sampling noise while the relationship is real. "Does choice move
   * purchases on Gemini?" is a question about Gemini, and the evidence for it is every brand's
   * series on Gemini.
   */
  byPlatform: Array<{ platformId: PlatformId; platform: Platform; r: number; n: number }>;
  points: CalibrationPoint[];
  /** What was correlated with what, in one sentence, for a caption. */
  note: string;
};

/** One week of this brand's commerce, summed across platforms, paired with its published choice. */
export type CommerceSeriesPoint = {
  week: number;
  weekStart: string;
  label: string;
  /** The brand's published cross-platform Share of Choice — `BrandRecord.history[w].value`. */
  choiceShare: number;
  sessions: number;
  attributedOrders: number;
  influencedOrders: number;
  revenue: number;
  influencedRevenue: number;
  conversion: number;
};

export type CommerceRecord = {
  brandId: BrandId;
  brandName: string;
  brandSlug: string;
  window: { start: string; end: string; weeks: number; runDate: string };
  platforms: CommercePlatform[];
  /** Across platforms, across the window. */
  totals: CommerceTotals;
  /** Across platforms, per week. The series the calibration figure plots against choice. */
  series: CommerceSeriesPoint[];
  latest: CommerceSeriesPoint;
  deltas: CommerceDeltas;
  /** Window-level `attributedOrders / sessions`. */
  conversion: number;
  /** Window-level `revenue / attributedOrders`. */
  aov: number;
  attribution: AttributionGap;
  calibration: Calibration;
  /** Always true. There is no live source behind any of this. */
  modelled: true;
  modelVersion: string;
  disclosure: string;
  /** The model in one sentence, for a methods note. */
  basis: string;
};

/** The whole modelled market: every brand, plus the category rollup the panel view needs. */
export type CommerceModel = {
  modelVersion: string;
  disclosure: string;
  window: { start: string; end: string; weeks: number; runDate: string };
  brands: CommerceRecord[];
  /** Category totals by platform — every brand's sessions, orders and revenue on that platform. */
  byPlatform: Array<{
    platformId: PlatformId;
    platform: Platform;
    totals: CommerceTotals;
    reachShare: number;
    conversion: number;
    attributionRate: number;
    aov: number;
  }>;
  totals: CommerceTotals;
  /**
   * The calibration estimated across the WHOLE panel — every brand on every platform.
   *
   * Doc 26 calls this the moat: *"the historical mapping between AI decisions and economic
   * outcomes"*. A single brand's twelve weeks is a study; the mapping is what you get by pooling
   * them, and it is the figure with enough `n` behind it to print as a claim.
   */
  calibration: Calibration;
  /** Category-level attribution gap, across every brand and platform. */
  attribution: AttributionGap;
};
