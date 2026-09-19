import { defineConfig } from "vitest/config";

/**
 * Unit tests for the corpus generator and the metric projections.
 *
 * Node environment on purpose: everything under test is server-side and must never depend on a DOM.
 * `scripts/verify-corpus.ts` reconciles the whole published benchmark end to end; these tests cover
 * the pieces underneath it, where a regression would otherwise change a number silently.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    // A single corpus build is ~150ms and several suites build counterfactual arms on top of it.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
