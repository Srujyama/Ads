/**
 * `lib/commerce` — the public face of the TRAFFIC and PURCHASE stages.
 *
 * Shaped to mirror `lib/metrics`: one memoised builder, then small slug-addressed readers on top of
 * it, so a Server Component asks for what it needs in one call and never assembles the model
 * itself. `getCommerce("on")` is the commerce analogue of `getBrandRecord("on")`.
 *
 * Everything in here is MODELLED. `docs/26-ai-commerce-measurement.md` (amendment) allows that for
 * the demo on one condition, restated on every record this module returns:
 *
 * > Fabricated data is fine. Fabricated data presented as real is not.
 *
 * `COMMERCE_DISCLOSURE` is therefore exported beside the data and carried on every record, and no
 * surface has an excuse for rendering one of these numbers without the `EXAMPLE DATA` stamp.
 */

import { getBenchmark } from "../metrics";
import {
  COMMERCE_BASIS,
  COMMERCE_DISCLOSURE,
  COMMERCE_MODEL_VERSION,
  COMMERCE_SEED,
  buildCommerceModel,
  getCommerceModel,
} from "./generate";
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

export type {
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
};

export {
  COMMERCE_BASIS,
  COMMERCE_DISCLOSURE,
  COMMERCE_MODEL_VERSION,
  COMMERCE_SEED,
  buildCommerceModel,
  getCommerceModel,
};

/**
 * The brand whose account the dashboard is signed into.
 *
 * Mirrors `DEMO_BRAND_SLUG` in `components/dashboard/DashboardShell.tsx`. It is restated rather than
 * imported because `lib/` does not depend on `components/`, and a data module importing a React
 * shell to learn a string would invert that.
 */
export const DEMO_ACCOUNT_SLUG = "on";

/** Commerce for one brand, by slug. `undefined` for a slug that is not in the panel. */
export function getCommerce(slug: string = DEMO_ACCOUNT_SLUG): CommerceRecord | undefined {
  return getCommerceModel().brands.find((record) => record.brandSlug === slug);
}

/** Commerce for one brand, by id. */
export function getCommerceById(brandId: string): CommerceRecord | undefined {
  return getCommerceModel().brands.find((record) => record.brandId === brandId);
}

/** The signed-in account's commerce. Throws if the demo brand ever leaves the panel — a build-time
 *  failure is the right outcome there, because every dashboard route depends on it. */
export function getAccountCommerce(): CommerceRecord {
  const record = getCommerce(DEMO_ACCOUNT_SLUG);
  if (!record) {
    throw new Error(
      `lib/commerce: no brand with slug "${DEMO_ACCOUNT_SLUG}" in the panel. ` +
        "DEMO_ACCOUNT_SLUG must name a measured brand.",
    );
  }
  return record;
}

/** One platform's commerce for one brand. */
export function getCommercePlatform(
  slug: string,
  platformSlug: string,
): CommercePlatform | undefined {
  return getCommerce(slug)?.platforms.find((entry) => entry.platform.slug === platformSlug);
}

/** Every brand's commerce slug, in choice rank order — for `generateStaticParams`. */
export function commerceSlugs(): string[] {
  return getCommerceModel().brands.map((record) => record.brandSlug);
}

export type CommerceSpine = {
  /** Stage 1, measured: the account's published cross-platform Share of Choice. */
  choice: { share: number; delta: number; measured: true };
  /** Stage 2, modelled. */
  traffic: { sessions: number; delta: number; modelled: true };
  /** Stage 3, modelled. */
  purchase: { orders: number; revenue: number; delta: number; modelled: true };
  /** The arrow: how strongly stage 1 predicts stage 3, computed from the series. */
  calibration: Calibration;
  attribution: AttributionGap;
  window: CommerceRecord["window"];
  brandName: string;
  brandSlug: string;
  disclosure: string;
};

/**
 * `CHOICE → TRAFFIC → PURCHASE` as three stages and the arrow between them — the spine doc 26 asks
 * the site to be organised around, in the shape a surface needs to draw it.
 *
 * Stage 1 is flagged `measured` and stages 2 and 3 `modelled`, because those two words are the
 * whole difference between this site and a pitch deck, and a component should not have to know
 * which of its three numbers came from where.
 */
export function getCommerceSpine(slug: string = DEMO_ACCOUNT_SLUG): CommerceSpine | undefined {
  const commerce = getCommerce(slug);
  if (!commerce) return undefined;
  const record = getBenchmark().brands.find((entry) => entry.brand.slug === slug);
  if (!record) return undefined;

  return {
    choice: { share: record.choice.share, delta: record.delta, measured: true },
    traffic: { sessions: commerce.latest.sessions, delta: commerce.deltas.sessions, modelled: true },
    purchase: {
      orders: commerce.latest.attributedOrders,
      revenue: commerce.latest.revenue,
      delta: commerce.deltas.revenue,
      modelled: true,
    },
    calibration: commerce.calibration,
    attribution: commerce.attribution,
    window: commerce.window,
    brandName: commerce.brandName,
    brandSlug: commerce.brandSlug,
    disclosure: COMMERCE_DISCLOSURE,
  };
}

/* -------------------------------------------------------------------------------------------- */
/* Money                                                                                          */
/* -------------------------------------------------------------------------------------------- */

/**
 * Currency formatting lives here because `lib/format.ts` has none and four surfaces need one. One
 * implementation, one locale, one set of rules — the alternative is four routes printing four
 * different dollar strings for the same number.
 *
 * `en-US` is passed explicitly: the server's locale must never decide what a published figure says.
 */
const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const usdCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `$1,284,900`. For totals, where cents are noise. */
export function usd(value: number): string {
  return usdWhole.format(Math.round(value));
}

/** `$186.40`. For an average order value, where the cents are the point. */
export function usdExact(value: number): string {
  return usdCents.format(value);
}

/**
 * `$1.28M`, `$412K`. For a headline numeral, where the magnitude is the message and seven digits at
 * 56px is a wall. Below $10,000 it falls through to the exact figure, because "$8K" hides more than
 * it saves.
 */
export function usdCompact(value: number): string {
  const magnitude = Math.abs(value);
  if (magnitude >= 1_000_000) return `$${(value / 1_000_000).toFixed(magnitude >= 10_000_000 ? 0 : 2)}M`;
  if (magnitude >= 10_000) return `$${Math.round(value / 1_000)}K`;
  return usd(value);
}
