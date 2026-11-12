import { describe, expect, it } from "vitest";
import {
  DEFAULT_FRESHNESS_HOURS,
  factAgeHours,
  freshnessWindowHours,
  isStale,
} from "./freshness";

const ASOF = "2026-09-24T12:00:00.000Z";

describe("freshness windows (§3: availability and price need shorter windows)", () => {
  it("gives offer facts a much shorter window than specification facts", () => {
    expect(DEFAULT_FRESHNESS_HOURS.price).toBeLessThan(DEFAULT_FRESHNESS_HOURS.form);
    expect(DEFAULT_FRESHNESS_HOURS["in-stock"]).toBeLessThan(
      DEFAULT_FRESHNESS_HOURS["width-options"],
    );
    expect(DEFAULT_FRESHNESS_HOURS.price).toBe(24);
  });

  it("lets a policy override one kind without disturbing the others", () => {
    expect(freshnessWindowHours("price", { price: 2 })).toBe(2);
    expect(freshnessWindowHours("form", { price: 2 })).toBe(DEFAULT_FRESHNESS_HOURS.form);
  });

  it("treats an override of zero as zero, not as absent", () => {
    // `?? DEFAULT` would silently restore the default here; the distinction matters because a
    // zero-hour window is the honest setting for a fact that must be re-observed per capture.
    expect(freshnessWindowHours("price", { price: 0 })).toBe(0);
  });
});

describe("fact age", () => {
  it("measures age in hours from the observation to the judgement instant", () => {
    expect(factAgeHours("2026-09-24T06:00:00.000Z", ASOF)).toBe(6);
  });

  it("clamps a future observation to zero rather than reporting a negative age", () => {
    expect(factAgeHours("2026-09-24T18:00:00.000Z", ASOF)).toBe(0);
  });

  it("returns null for an undatable observation instead of guessing", () => {
    expect(factAgeHours("last tuesday", ASOF)).toBeNull();
    expect(factAgeHours(ASOF, "whenever")).toBeNull();
  });
});

describe("staleness boundary", () => {
  it("is fresh exactly at the window and stale one moment past it", () => {
    expect(isStale(24, 24)).toBe(false);
    expect(isStale(24.0001, 24)).toBe(true);
  });
});
