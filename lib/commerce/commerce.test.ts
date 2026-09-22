import { describe, expect, it } from "vitest";

import { getBenchmark } from "../metrics";
import {
  buildCommerceModel,
  getAccountCommerce,
  getCommerce,
  getCommerceModel,
  getCommerceSpine,
  usd,
  usdCompact,
  usdExact,
} from "./index";
import type { CommerceModel, CommerceRecord } from "./types";

/**
 * Invariants of the commerce model.
 *
 * These are the claims a reader is entitled to make about any number this module produces, and they
 * are written from the contract rather than from the implementation — several of them recompute the
 * figure independently (Pearson from its definition, shares from the integers) so the test fails if
 * the generator ever starts asserting a number instead of deriving it.
 *
 * The first suite is the one that matters most to the rest of the repo: building the commerce model
 * must not move a single published choice figure. `lib/commerce` reads the corpus and never writes
 * to it, and if that ever stops being true, the running-shoes record is broken.
 */

const model = getCommerceModel();
const account = getAccountCommerce();

/** Pearson's r, written from the definition rather than imported from the module under test. */
function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i += 1) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) ** 2;
    syy += (ys[i]! - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

/** Every field a surface can read, flattened — so a drift anywhere shows up as one diff. */
function digest(record: CommerceRecord): string {
  return record.platforms
    .flatMap((platform) =>
      platform.weeks.map((week) =>
        [
          record.brandId,
          platform.platformId,
          week.week,
          week.choiceShare.toFixed(9),
          week.sessions,
          week.attributedOrders,
          week.influencedOrders,
          week.revenue,
          week.influencedRevenue,
          week.aov.toFixed(2),
          week.sessionShare.toFixed(9),
          week.orderShare.toFixed(9),
          week.trafficMix.toFixed(9),
          week.purchaseMix.toFixed(9),
        ].join("|"),
      ),
    )
    .join("\n");
}

function modelDigest(built: CommerceModel): string {
  return built.brands.map(digest).join("\n") + `\n${built.calibration.r.toFixed(12)}`;
}

describe("the choice corpus is read, never written", () => {
  it("leaves every published choice figure exactly where it was", () => {
    const before = getBenchmark().brands.map((record) => ({
      slug: record.brand.slug,
      share: record.choice.share,
      history: record.history.map((point) => point.value),
      splits: record.platformSplit.map((split) => split.share),
    }));

    buildCommerceModel();

    const after = getBenchmark().brands.map((record) => ({
      slug: record.brand.slug,
      share: record.choice.share,
      history: record.history.map((point) => point.value),
      splits: record.platformSplit.map((split) => split.share),
    }));

    expect(after).toEqual(before);
  });

  it("anchors the run week to the published per-platform share", () => {
    for (const record of model.brands) {
      const published = getBenchmark().brands.find((entry) => entry.brand.slug === record.brandSlug)!;
      for (const platform of record.platforms) {
        const split = published.platformSplit.find(
          (entry) => entry.platform.id === platform.platformId,
        )!;
        // The last point of a commerce series is the number the brand page prints beside it.
        expect(platform.latest.choiceShare).toBeCloseTo(split.share, 9);
      }
    }
  });

  it("carries the published cross-platform choice series week for week", () => {
    const published = getBenchmark().brands.find((entry) => entry.brand.slug === account.brandSlug)!;
    expect(account.series.map((point) => point.choiceShare)).toEqual(
      published.history.map((point) => point.value),
    );
  });
});

describe("determinism", () => {
  it("is byte-identical across two independent builds", () => {
    expect(modelDigest(buildCommerceModel())).toEqual(modelDigest(buildCommerceModel()));
  });

  it("returns the same object from the memoised reader", () => {
    expect(getCommerceModel()).toBe(getCommerceModel());
    expect(modelDigest(getCommerceModel())).toEqual(modelDigest(buildCommerceModel()));
  });

  it("never touches Math.random", () => {
    const original = Math.random;
    Math.random = () => {
      throw new Error("the commerce model drew from Math.random");
    };
    try {
      expect(() => buildCommerceModel()).not.toThrow();
    } finally {
      Math.random = original;
    }
  });

  it("never reads the clock", () => {
    const originalNow = Date.now;
    Date.now = () => {
      throw new Error("the commerce model read the clock");
    };
    try {
      expect(() => buildCommerceModel()).not.toThrow();
    } finally {
      Date.now = originalNow;
    }
  });
});

describe("the arithmetic holds", () => {
  it("never books more orders than sessions", () => {
    for (const record of model.brands) {
      for (const platform of record.platforms) {
        for (const week of platform.weeks) {
          expect(week.attributedOrders).toBeLessThanOrEqual(week.sessions);
          expect(week.attributedOrders).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("keeps attributed orders a subset of influenced demand", () => {
    for (const record of model.brands) {
      for (const platform of record.platforms) {
        for (const week of platform.weeks) {
          expect(week.attributedOrders).toBeLessThanOrEqual(week.influencedOrders);
          expect(week.revenue).toBeLessThanOrEqual(week.influencedRevenue);
        }
      }
      expect(record.attribution.attributedOrders).toBeLessThanOrEqual(
        record.attribution.influencedOrders,
      );
      expect(record.attribution.unattributedOrders).toBe(
        record.attribution.influencedOrders - record.attribution.attributedOrders,
      );
      expect(record.attribution.coverage + record.attribution.gap).toBeCloseTo(1, 12);
    }
  });

  it("leaves a gap worth arguing about — referral data is not complete", () => {
    // The gap is the argument for the consumer panel. If the model ever closes it, the site stops
    // having a reason to build one.
    expect(model.attribution.coverage).toBeGreaterThan(0.25);
    expect(model.attribution.coverage).toBeLessThan(0.75);
    expect(model.attribution.unattributedOrders).toBeGreaterThan(0);
  });

  it("makes revenue orders times AOV", () => {
    for (const platform of account.platforms) {
      for (const week of platform.weeks) {
        expect(Math.abs(week.revenue - week.attributedOrders * week.aov)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(week.influencedRevenue - week.influencedOrders * week.aov)).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it("derives every published ratio from the integers beside it", () => {
    for (const platform of account.platforms) {
      for (const week of platform.weeks) {
        expect(week.conversion).toBeCloseTo(week.attributedOrders / week.sessions, 12);
        expect(week.attributionRate).toBeCloseTo(
          week.attributedOrders / week.influencedOrders,
          12,
        );
      }
      expect(platform.conversion).toBeCloseTo(
        platform.totals.attributedOrders / platform.totals.sessions,
        12,
      );
      expect(platform.aov).toBeCloseTo(platform.totals.revenue / platform.totals.attributedOrders, 12);
    }
  });

  it("totals the weeks it reports", () => {
    for (const platform of account.platforms) {
      const sum = (pick: (week: (typeof platform.weeks)[number]) => number) =>
        platform.weeks.reduce((total, week) => total + pick(week), 0);
      expect(platform.totals.sessions).toBe(sum((week) => week.sessions));
      expect(platform.totals.attributedOrders).toBe(sum((week) => week.attributedOrders));
      expect(platform.totals.revenue).toBe(sum((week) => week.revenue));
    }
    expect(account.totals.sessions).toBe(
      account.platforms.reduce((total, platform) => total + platform.totals.sessions, 0),
    );
    expect(account.totals.sessions).toBe(
      account.series.reduce((total, point) => total + point.sessions, 0),
    );
  });
});

describe("the shares are shares", () => {
  it("sums a brand's channel mix to one, every week", () => {
    for (const record of model.brands) {
      const weekCount = record.series.length;
      for (let week = 0; week < weekCount; week += 1) {
        const traffic = record.platforms.reduce(
          (total, platform) => total + platform.weeks[week]!.trafficMix,
          0,
        );
        const purchase = record.platforms.reduce(
          (total, platform) => total + platform.weeks[week]!.purchaseMix,
          0,
        );
        expect(traffic).toBeCloseTo(1, 9);
        expect(purchase).toBeCloseTo(1, 9);
      }
    }
  });

  it("sums a platform's brand split to one, every week", () => {
    const weekCount = account.series.length;
    for (const platform of model.byPlatform) {
      for (let week = 0; week < weekCount; week += 1) {
        const sessions = model.brands.reduce((total, record) => {
          const entry = record.platforms.find((item) => item.platformId === platform.platformId)!;
          return total + entry.weeks[week]!.sessionShare;
        }, 0);
        const orders = model.brands.reduce((total, record) => {
          const entry = record.platforms.find((item) => item.platformId === platform.platformId)!;
          return total + entry.weeks[week]!.orderShare;
        }, 0);
        expect(sessions).toBeCloseTo(1, 9);
        expect(orders).toBeCloseTo(1, 9);
      }
    }
    expect(model.byPlatform.reduce((total, entry) => total + entry.reachShare, 0)).toBeCloseTo(1, 9);
  });
});

describe("the model says something", () => {
  it("spreads conversion across platforms rather than flattening it", () => {
    const rates = model.byPlatform.map((entry) => entry.conversion);
    for (const rate of rates) {
      expect(rate).toBeGreaterThan(0.03);
      expect(rate).toBeLessThan(0.07);
    }
    // A table whose five conversion rates agree to the tenth of a point has nothing to say.
    expect(Math.max(...rates) - Math.min(...rates)).toBeGreaterThan(0.005);
  });

  it("makes traffic track choice across brands, not by coincidence", () => {
    // The product thesis, as an assertion about the demo data: on a given platform, the brands that
    // win more decisions take more of that platform's AI sessions. Rank correlation, so it is a
    // claim about order rather than about the exact elasticity.
    for (const platform of model.byPlatform) {
      const pairs = model.brands.map((record) => {
        const entry = record.platforms.find((item) => item.platformId === platform.platformId)!;
        return { choice: entry.choiceShare, sessions: entry.sessionShare };
      });
      const rank = (values: number[]) => {
        const sorted = [...values].sort((a, b) => a - b);
        return values.map((value) => sorted.indexOf(value));
      };
      const r = pearson(
        rank(pairs.map((pair) => pair.choice)),
        rank(pairs.map((pair) => pair.sessions)),
      );
      expect(r).toBeGreaterThan(0.8);
    }
  });

  it("computes the correlation from the series rather than asserting one", () => {
    // Recompute Pearson's r from the points the record publishes. If the module ever returns a
    // constant, or drifts from the points it hands to the chart, this fails.
    const independent = pearson(
      account.calibration.points.map((point) => point.choiceChange),
      account.calibration.points.map((point) => point.purchaseChange),
    );
    expect(independent).toBeCloseTo(account.calibration.r, 10);
    expect(account.calibration.n).toBe(account.calibration.points.length);
    expect(account.calibration.rSquared).toBeCloseTo(account.calibration.r ** 2, 12);
  });

  it("finds a real relationship, at a lag, in the direction the product claims", () => {
    expect(model.calibration.r).toBeGreaterThan(0.4);
    expect(model.calibration.lagWeeks).toBe(1);
    expect(model.calibration.n).toBe(300);

    // The response is LAGGED: choice this week moves orders next week more than it moves this
    // week's, and more than it "moves" orders two weeks out. That asymmetry is what makes the
    // figure a claim about direction rather than a coincidence.
    const at = (lag: number) => model.calibration.byLag.find((entry) => entry.lagWeeks === lag)!.r;
    expect(at(1)).toBeGreaterThan(at(0));
    expect(at(1)).toBeGreaterThan(at(2));

    for (const entry of model.calibration.byPlatform) {
      expect(entry.r).toBeGreaterThan(0);
      expect(entry.n).toBe(60);
    }
  });

  it("estimates the lag once, on the panel, and holds every brand to it", () => {
    for (const record of model.brands) {
      expect(record.calibration.lagWeeks).toBe(model.calibration.lagWeeks);
      expect(record.calibration.n).toBe(50);
      expect(record.calibration.r).toBeGreaterThan(0);
    }
  });

  it("reports commerce per platform and never per model version", () => {
    // The precision rule (doc 26). A commerce figure is addressed by platform id; nothing in this
    // module is keyed by, or aggregated over, a model snapshot.
    const serialised = JSON.stringify(
      account.platforms.map((platform) => ({ ...platform, platform: platform.platformId })),
    );
    expect(serialised).not.toContain("observed-snapshot");
  });
});

describe("the stamp", () => {
  it("travels with every record", () => {
    for (const record of model.brands) {
      expect(record.modelled).toBe(true);
      expect(record.disclosure).toContain("EXAMPLE DATA");
      expect(record.basis.length).toBeGreaterThan(40);
    }
    expect(model.disclosure).toContain("EXAMPLE DATA");
    expect(getCommerceSpine()!.disclosure).toContain("EXAMPLE DATA");
  });

  it("marks which stage was measured and which was modelled", () => {
    const spine = getCommerceSpine()!;
    expect(spine.choice.measured).toBe(true);
    expect(spine.traffic.modelled).toBe(true);
    expect(spine.purchase.modelled).toBe(true);
    expect(spine.choice.share).toBeCloseTo(
      getBenchmark().brands.find((entry) => entry.brand.slug === spine.brandSlug)!.choice.share,
      12,
    );
  });
});

describe("the readers", () => {
  it("addresses a brand by slug and returns nothing for a stranger", () => {
    expect(getCommerce("on")?.brandSlug).toBe("on");
    expect(getCommerce("not-a-brand")).toBeUndefined();
    expect(getCommerceSpine("not-a-brand")).toBeUndefined();
  });

  it("covers every measured brand", () => {
    expect(model.brands.map((record) => record.brandSlug).sort()).toEqual(
      getBenchmark().brands.map((record) => record.brand.slug).sort(),
    );
  });

  it("formats money one way", () => {
    expect(usd(1284900.4)).toBe("$1,284,900");
    expect(usdExact(186.4)).toBe("$186.40");
    expect(usdCompact(1284900)).toBe("$1.28M");
    expect(usdCompact(412400)).toBe("$412K");
    expect(usdCompact(8400)).toBe("$8,400");
  });

  it("names the method in words a caption can use", () => {
    expect(model.calibration.note).toContain("Share of Choice");
    expect(model.calibration.note).toContain("AI-attributed orders");
    expect(model.calibration.note).toContain(`${model.calibration.n} paired`);
  });
});
