import { describe, expect, it } from "vitest";
import { assertRunId, rawDirFor, runPaths } from "./paths";

describe("run ids", () => {
  it("accepts the shapes the runner produces", () => {
    for (const id of ["sonar-2026-09-24", "run_a.1", "A0"]) {
      expect(assertRunId(id)).toBe(id);
    }
  });

  it("rejects anything that could write outside data/raw", () => {
    /* A run id becomes a filename. Escaping it would be the wrong fix: there is no legitimate run
       called `../../app/page`, and a store whose write path depends on string escaping is one
       mistake away from editing something that is not a capture. */
    for (const id of ["../escape", "a/b", "", ".hidden", "with space", "x".repeat(129)]) {
      expect(() => assertRunId(id)).toThrow(/Invalid run id/);
    }
  });

  it("puts the three files of a run beside each other", () => {
    const paths = runPaths("sonar-2026-09-24", "/tmp/chosen");
    expect(paths.rawDir).toBe(rawDirFor("/tmp/chosen"));
    expect(paths.jsonl).toBe("/tmp/chosen/raw/sonar-2026-09-24.jsonl");
    expect(paths.manifest).toBe("/tmp/chosen/raw/sonar-2026-09-24.manifest.json");
    expect(paths.index).toBe("/tmp/chosen/raw/sonar-2026-09-24.index.json");
  });
});
