/**
 * THE CANARY RECORD — docs/02-evaluation-standard.md §8 ("canary scenarios run before full
 * benchmark batches") and docs/28-calibration-preregistration.md §5.2.
 *
 * A canary observation is one extraction, not one raw capture. §4 keeps the two apart: the raw
 * artifact is append-only and the extraction over it is separately versioned, so this module reads
 * whatever the current parser decided and carries the parser's version with the series. Re-parsing
 * history therefore re-derives the canary, which is the correct behaviour — the canary is a
 * statement about the extraction, and if the extraction changes the series must change with it or
 * it is comparing two different measurements.
 *
 * `provider` is a bare string rather than `PlatformId`: a provider gets canaried on the day we
 * first capture it, which is usually before it has a typed id and a brand prior on the shelf.
 */

/** One canary scenario, run once, on one day, against one provider. */
export type CanaryObservation = {
  /** UTC calendar day of the capture, `YYYY-MM-DD`. The capture instant, not the schedule slot. */
  date: string;
  provider: string;
  scenarioId: string;
  /** 1..R. Repeats are separate observations of one cell and are never averaged upstream. */
  repeat: number;
  /**
   * The canonical product id explicitly chosen in Stage B, or `null` for an explicit no-decision.
   *
   * A no-decision is a DISAGREEMENT, not a missing value: an assistant that used to commit and now
   * refuses has changed its behaviour, which is exactly what the canary exists to see.
   */
  chosenProductId: string | null;
  /**
   * The capture itself failed (timeout, 5xx, auth). Dropped from the statistic entirely — an
   * infrastructure outage on our side is not the model behaving differently, and counting it as
   * disagreement would make every rate-limited afternoon look like a model transition.
   */
  providerFailure?: boolean;
  /** Extraction version that produced `chosenProductId`, carried for the audit trail (§4). */
  parserVersion?: string;
};

/** A frozen canary panel. Composition is pinned by `fingerprint`; see `select.ts`. */
export type CanarySet = {
  /** Bumped only when the panel is deliberately rebuilt. Never edited in place. */
  version: string;
  perCluster: number;
  /** Sorted, so the panel serialises byte-identically. */
  scenarioIds: string[];
  /** Hash of `scenarioIds`. Recorded with every series so composition drift is detectable. */
  fingerprint: string;
};
