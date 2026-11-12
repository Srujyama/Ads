import { readFileSync, statSync, writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRecord } from "./fixtures";
import { runPaths } from "./paths";
import { buildIndex, emptyIndex, isCaptured, loadIndex, rebuildIndex } from "./resume";
import { makeTempDataDir, steppedClock } from "./testing";
import { openCaptureStore } from "./writer";
import type { ResumeIndex } from "./types";

const SEED = { categoryId: "running-shoes", platform: "perplexity", model: "sonar-pro" };

describe("resume index", () => {
  let dir = "";
  let cleanup = () => {};

  beforeEach(() => {
    const temp = makeTempDataDir();
    dir = temp.dir;
    cleanup = temp.cleanup;
  });
  afterEach(() => cleanup());

  async function writeRun(runId: string, count: number, flushEvery: number): Promise<void> {
    const store = await openCaptureStore(runId, {
      dataDir: dir,
      manifest: SEED,
      now: steppedClock(),
      indexFlushEvery: flushEvery,
    });
    for (let i = 0; i < count; i += 1) {
      const scenarioId = `sc-${String(i).padStart(3, "0")}`;
      store.append(makeRecord({ runId, scenarioId, stage: "consideration" }));
      store.append(
        makeRecord({
          runId,
          scenarioId,
          stage: "decision",
          /* Every third decision fails, so `ok` and `records` cannot be the same number by accident. */
          errorClass: i % 3 === 0 ? "timeout" : null,
        }),
      );
    }
    store.close();
  }

  it("a rebuild from the JSONL reproduces the maintained index exactly", async () => {
    /* The sidecar is a cache. If the incremental path and the full-rebuild path could disagree,
       the cache would be a place for the record to diverge from itself — and the divergence would
       show up as captures being re-run, or worse, silently skipped. */
    await writeRun("run-a", 5, 2);
    const paths = runPaths("run-a", dir);
    const maintained = JSON.parse(readFileSync(paths.index, "utf8")) as ResumeIndex;
    const rebuilt = await rebuildIndex(paths.jsonl, "run-a");
    expect(rebuilt.index).toEqual(maintained);
    expect(rebuilt.problems).toEqual([]);
  });

  it("extending a stale index gives the same answer as rebuilding it", async () => {
    await writeRun("run-a", 4, 3);
    const paths = runPaths("run-a", dir);
    const full = await rebuildIndex(paths.jsonl, "run-a");

    /* A sidecar flushed three records ago, exactly what a crash leaves behind. */
    const stale = await buildIndex(paths.jsonl, "run-a");
    const truncatedPrefix: ResumeIndex = JSON.parse(readFileSync(paths.index, "utf8")) as ResumeIndex;
    expect(stale.index).toEqual(full.index);
    expect(truncatedPrefix.coveredBytes).toBe(statSync(paths.jsonl).size);

    const partial = await buildIndexUpTo(paths.jsonl, "run-a", 3);
    const extended = await buildIndex(paths.jsonl, "run-a", partial);
    expect(extended.index).toEqual(full.index);
  });

  it("counts records, successes and failures separately", async () => {
    await writeRun("run-a", 3, 50);
    const { index } = await rebuildIndex(runPaths("run-a", dir).jsonl, "run-a");
    expect(index.counts.records).toBe(6);
    expect(index.counts.failed).toBe(1);
    expect(index.counts.ok).toBe(5);
    expect(Object.keys(index.entries)).toHaveLength(6);
  });

  it("answers the resume question per stage, not per evaluation", async () => {
    await writeRun("run-a", 1, 50);
    const { index } = await rebuildIndex(runPaths("run-a", dir).jsonl, "run-a");
    /* sc-000's decision failed; its consideration did not. Resuming must re-run only the failure. */
    expect(isCaptured(index, "run-a:sc-000:r1", "consideration")).toBe(true);
    expect(isCaptured(index, "run-a:sc-000:r1", "decision")).toBe(false);
  });

  it("rejects a sidecar that describes bytes the file no longer has", async () => {
    await writeRun("run-a", 3, 50);
    const paths = runPaths("run-a", dir);
    const index = JSON.parse(readFileSync(paths.index, "utf8")) as ResumeIndex;
    expect(loadIndex(paths.index, paths.jsonl, "run-a")).not.toBeNull();

    index.coveredBytes = statSync(paths.jsonl).size + 1;
    writeFileSync(paths.index, JSON.stringify(index), "utf8");
    /* Not stale — describing bytes that are gone. Trusting it would skip captures that no longer
       exist on disk, which is how a truncated run turns into a quietly incomplete dataset. */
    expect(loadIndex(paths.index, paths.jsonl, "run-a")).toBeNull();
  });

  it("rejects a sidecar belonging to another run or another format version", async () => {
    await writeRun("run-a", 2, 50);
    const paths = runPaths("run-a", dir);
    const index = JSON.parse(readFileSync(paths.index, "utf8")) as ResumeIndex;

    writeFileSync(paths.index, JSON.stringify({ ...index, runId: "run-b" }), "utf8");
    expect(loadIndex(paths.index, paths.jsonl, "run-a")).toBeNull();

    writeFileSync(paths.index, JSON.stringify({ ...index, v: 999 }), "utf8");
    expect(loadIndex(paths.index, paths.jsonl, "run-a")).toBeNull();
  });

  it("indexes a run that does not exist yet as empty", async () => {
    const { index, problems } = await rebuildIndex(runPaths("nothing", dir).jsonl, "nothing");
    expect(index).toEqual(emptyIndex("nothing"));
    expect(problems).toEqual([]);
  });
});

/**
 * Build an index over only the first `records` lines, which is what a sidecar flushed mid-run holds.
 * Doing it by re-scanning a prefix keeps the test honest: it exercises the same extension path the
 * writer uses rather than hand-constructing an index the code would never produce.
 */
async function buildIndexUpTo(
  jsonlPath: string,
  runId: string,
  records: number,
): Promise<ResumeIndex> {
  const lines = readFileSync(jsonlPath, "utf8").split("\n").filter(Boolean);
  const prefixBytes = Buffer.byteLength(`${lines.slice(0, records).join("\n")}\n`, "utf8");
  const built = await buildIndex(jsonlPath, runId);
  /* Re-run the scan against the prefix only, by clipping the cursor and replaying. */
  const clipped = await buildIndexFromPrefix(jsonlPath, runId, prefixBytes);
  expect(clipped.coveredBytes).toBe(prefixBytes);
  expect(built.index.coveredBytes).toBeGreaterThan(prefixBytes);
  return clipped;
}

async function buildIndexFromPrefix(
  jsonlPath: string,
  runId: string,
  bytes: number,
): Promise<ResumeIndex> {
  const { readFile, writeFile, unlink } = await import("node:fs/promises");
  const whole = await readFile(jsonlPath);
  const prefixPath = `${jsonlPath}.prefix`;
  await writeFile(prefixPath, whole.subarray(0, bytes));
  const built = await buildIndex(prefixPath, runId);
  await unlink(prefixPath);
  return built.index;
}
