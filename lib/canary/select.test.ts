import { describe, expect, it } from "vitest";
import { CORPUS_SEED } from "../corpus/constants";
import { Rng } from "../corpus/rng";
import { buildScenarios } from "../corpus/scenarios";
import type { ScenarioCore } from "../corpus/types";
import {
  assertCanaryUnchanged,
  CANARY_PER_CLUSTER,
  canaryFingerprint,
  selectCanaryScenarios,
} from "./select";

const pilot = buildScenarios(CORPUS_SEED);

function fakeCluster(cluster: string, count: number): ScenarioCore[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `sc-${cluster}-${String(i + 1).padStart(2, "0")}`,
    urgency: "researching" as const,
    cluster: cluster as ScenarioCore["cluster"],
    weight: 1,
    prompt: "",
  }));
}

describe("canary panel selection", () => {
  it("draws the same panel every time", () => {
    expect(selectCanaryScenarios(pilot)).toEqual(selectCanaryScenarios(pilot));
  });

  it("covers every intent cluster, evenly", () => {
    const set = selectCanaryScenarios(pilot);
    const clusters = new Map<string, number>();
    for (const id of set.scenarioIds) {
      const scenario = pilot.find((s) => s.id === id)!;
      clusters.set(scenario.cluster, (clusters.get(scenario.cluster) ?? 0) + 1);
    }
    const present = new Set(pilot.map((s) => s.cluster));
    expect(clusters.size).toBe(present.size);
    for (const count of clusters.values()) expect(count).toBe(CANARY_PER_CLUSTER);
  });

  it("does not depend on the order scenarios arrive in", () => {
    /* Registry order is presentation order and is allowed to change. The panel is not. */
    const shuffled = new Rng(99).shuffle(pilot);
    expect(selectCanaryScenarios(shuffled).scenarioIds).toEqual(selectCanaryScenarios(pilot).scenarioIds);
  });

  it("leaves running clusters untouched when a new cluster is added", () => {
    /* The operational failure this prevents: opening a category reshuffles the panel of one
       already in flight, and every in-flight series steps on the day of the deploy. */
    const before = selectCanaryScenarios(pilot).scenarioIds;
    const after = selectCanaryScenarios([...pilot, ...fakeCluster("new-cluster", 8)]).scenarioIds;
    for (const id of before) expect(after).toContain(id);
  });

  it("takes the whole cluster when it is smaller than the allocation", () => {
    const tiny = fakeCluster("tiny", 1);
    expect(selectCanaryScenarios(tiny).scenarioIds).toEqual(["sc-tiny-01"]);
  });

  it("fingerprints composition, and refuses to span two panels", () => {
    const a = selectCanaryScenarios(pilot);
    const b = selectCanaryScenarios(pilot, 3);
    expect(b.fingerprint).not.toBe(a.fingerprint);
    expect(() => assertCanaryUnchanged(a, a)).not.toThrow();
    expect(() => assertCanaryUnchanged(a, b)).toThrow(/panel changed/i);
  });

  it("fingerprints membership, not order", () => {
    expect(canaryFingerprint(["b", "a"])).toBe(canaryFingerprint(["a", "b"]));
    expect(canaryFingerprint(["a", "c"])).not.toBe(canaryFingerprint(["a", "b"]));
  });
});
