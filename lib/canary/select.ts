import { CORPUS_SEED } from "../corpus/constants";
import { hashSeed, Rng } from "../corpus/rng";
import type { ScenarioCore } from "../corpus/types";
import type { CanarySet } from "./types";

/**
 * SELECTING THE CANARY PANEL.
 *
 * The panel has one job: move when the assistant moves and at no other time. Everything here
 * follows from that.
 *
 * FROZEN COMPOSITION. A canary whose membership changes cannot separate a provider change from its
 * own change — swap three scenarios and the agreement rate steps, exactly like a model update.
 * So selection is a pure function of (scenario ids present, `CANARY_VERSION`), the result is
 * fingerprinted, and `assertCanaryUnchanged` refuses to compare two series drawn from different
 * panels. Re-selecting is allowed; doing it silently is not.
 *
 * STRATIFIED, TWO PER CLUSTER. Two reasons for stratifying rather than sampling the 320 scenarios
 * at random. First, a random draw of 24 from a share-weighted space would over-sample the big
 * clusters and leave several intent clusters with no canary at all, so a change confined to, say,
 * trail advice would be invisible. Second, an equal allocation makes the panel's own composition
 * uninformative — no cluster can dominate the movement signal because it happens to be prevalent.
 *
 * WHY TWO, AND WHAT IT COSTS. The panel runs DAILY, ahead of every batch, so its cost is paid
 * ~365 times a year against the benchmark's weekly cycle; that is the binding constraint, not
 * statistics. Two per cluster is the smallest allocation where a single scenario going permanently
 * weird (a product delisted, a prompt that started tripping a refusal) degrades the cluster's
 * contribution instead of deleting it. On the pilot's twelve clusters that is 24 scenarios; at the
 * usual three repeats, 72 decisions per provider per day. The price is bluntness: the floor this
 * buys (computed from the data in `series.ts`, never asserted) resolves a model swap within three
 * days and will not resolve a slow drift of a point a week. The benchmark's weekly panel of 320
 * scenarios is the instrument for small movements; the canary is the instrument for abrupt ones.
 */

/** Bump ONLY when the panel is deliberately rebuilt, and say why in the commit. */
export const CANARY_VERSION = "canary-1";

/** Scenarios drawn from each intent cluster. See the header for why this is 2 and not 1 or 5. */
export const CANARY_PER_CLUSTER = 2;

/** Stable 8-hex digest of a panel's membership. */
export function canaryFingerprint(scenarioIds: readonly string[]): string {
  return hashSeed([...scenarioIds].sort().join("\u0000")).toString(16).padStart(8, "0");
}

/**
 * Draw the canary panel.
 *
 * Deterministic in two layers: the candidate list inside each cluster is sorted before anything is
 * drawn (so registry ORDER cannot change the panel), and the draw is seeded per cluster from
 * `CORPUS_SEED` and the cluster id (so adding a thirteenth cluster cannot disturb the twelve that
 * already have canaries running). The second property is the one that matters operationally: a new
 * category must not reshuffle the panel of a category already in flight.
 */
export function selectCanaryScenarios(
  scenarios: readonly ScenarioCore[],
  perCluster: number = CANARY_PER_CLUSTER,
): CanarySet {
  if (perCluster < 1) throw new Error("selectCanaryScenarios: perCluster must be at least 1");

  const byCluster = new Map<string, string[]>();
  for (const scenario of scenarios) {
    const bucket = byCluster.get(scenario.cluster);
    if (bucket) bucket.push(scenario.id);
    else byCluster.set(scenario.cluster, [scenario.id]);
  }

  const picked: string[] = [];
  for (const cluster of [...byCluster.keys()].sort()) {
    const candidates = byCluster.get(cluster)!.slice().sort();
    if (candidates.length <= perCluster) {
      picked.push(...candidates);
      continue;
    }
    /* Seeded per cluster, not per panel: see the header. */
    const rng = new Rng((CORPUS_SEED ^ hashSeed(`${CANARY_VERSION}:${cluster}`)) >>> 0);
    picked.push(...rng.sample(candidates, perCluster));
  }

  const scenarioIds = picked.sort();
  return {
    version: CANARY_VERSION,
    perCluster,
    scenarioIds,
    fingerprint: canaryFingerprint(scenarioIds),
  };
}

/**
 * Refuse to treat two panels as one series.
 *
 * Called wherever a stored series meets a freshly selected panel. The alternative — quietly using
 * the new panel and appending to the old series — produces a step at the changeover that the
 * changepoint detector will happily report as a model transition, and the calibration study would
 * then be explaining our own edit.
 */
export function assertCanaryUnchanged(expected: CanarySet, actual: CanarySet): void {
  if (expected.fingerprint === actual.fingerprint && expected.version === actual.version) return;
  throw new Error(
    `Canary panel changed (${expected.version}/${expected.fingerprint} -> ` +
      `${actual.version}/${actual.fingerprint}). A series may not span two panels; start a new one.`,
  );
}
