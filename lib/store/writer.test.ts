import { appendFileSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRecord } from "./fixtures";
import { chainGenesis, chainNext, readRun, recordSha } from "./scan";
import { makeTempDataDir, steppedClock } from "./testing";
import { collect } from "./query";
import { verifyRun } from "./verify";
import { openCaptureStore, readManifest, withCaptureStore } from "./writer";
import { runPaths } from "./paths";

const SEED = { categoryId: "running-shoes", platform: "perplexity", model: "sonar-pro" };

describe("CaptureStore", () => {
  let dir = "";
  let cleanup = () => {};

  beforeEach(() => {
    const temp = makeTempDataDir();
    dir = temp.dir;
    cleanup = temp.cleanup;
  });
  afterEach(() => cleanup());

  const open = (runId = "run-a") =>
    openCaptureStore(runId, { dataDir: dir, manifest: SEED, now: steppedClock() });

  it("round-trips records through disk unchanged", async () => {
    const store = await open();
    const records = [
      makeRecord({ runId: "run-a", scenarioId: "sc-001", stage: "consideration" }),
      makeRecord({ runId: "run-a", scenarioId: "sc-001", stage: "decision" }),
      makeRecord({ runId: "run-a", scenarioId: "sc-002", stage: "consideration" }),
    ];
    for (const record of records) store.append(record);
    store.close();

    const read = await collect(readRun(store.paths.jsonl, "run-a"));
    expect(read.map((capture) => capture.record)).toEqual(records);
    expect(read.map((capture) => capture.seq)).toEqual([0, 1, 2]);
    expect(read.every((capture) => capture.legacy === false)).toBe(true);
  });

  it("chains each record to the one before it", async () => {
    const store = await open();
    const first = store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
    const second = store.append(makeRecord({ runId: "run-a", scenarioId: "sc-002" }));
    store.close();

    expect(first.chain).toBe(chainNext(chainGenesis("run-a"), 0, first.sha));
    expect(second.chain).toBe(chainNext(first.chain, 1, second.sha));
    /* The digest is over the record, not the envelope: a verifier must be able to recompute it
       from the parsed record alone, without knowing how the line was laid out. */
    expect(first.sha).toBe(recordSha(makeRecord({ runId: "run-a", scenarioId: "sc-001" })));
  });

  it("writes a manifest that describes the run without parsing it", async () => {
    const store = await open();
    store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
    store.append(
      makeRecord({ runId: "run-a", scenarioId: "sc-002", errorClass: "rate_limit", errorDetail: "429" }),
    );
    store.close();

    const manifest = readManifest(store.paths.manifest);
    expect(manifest).not.toBeNull();
    expect(manifest?.counts).toEqual({ records: 2, ok: 1, failed: 1 });
    expect(manifest?.categoryId).toBe("running-shoes");
    expect(manifest?.model).toBe("sonar-pro");
    expect(manifest?.runnerVersions).toEqual(["capture-0.1"]);
    expect(manifest?.head.bytes).toBe(statSync(store.paths.jsonl).size);
  });

  it("resumes: a reopened run knows what is already captured and continues the chain", async () => {
    const first = await open();
    first.append(makeRecord({ runId: "run-a", scenarioId: "sc-001", stage: "consideration" }));
    const lastOfFirstSession = first.append(
      makeRecord({ runId: "run-a", scenarioId: "sc-001", stage: "decision" }),
    );
    first.close();

    const second = await open();
    expect(second.has("run-a:sc-001:r1", "consideration")).toBe(true);
    expect(second.has("run-a:sc-001:r1", "decision")).toBe(true);
    expect(second.has("run-a:sc-002:r1", "consideration")).toBe(false);

    const next = second.append(makeRecord({ runId: "run-a", scenarioId: "sc-002" }));
    second.close();

    expect(next.seq).toBe(2);
    expect(next.chain).toBe(chainNext(lastOfFirstSession.chain, 2, next.sha));
    expect((await verifyRun("run-a", { dataDir: dir })).ok).toBe(true);
  });

  it("resumes without re-reading the whole file when the sidecar is current", async () => {
    const store = await open();
    for (let i = 0; i < 6; i += 1) {
      store.append(makeRecord({ runId: "run-a", scenarioId: `sc-00${i}` }));
    }
    store.close();

    const reopened = await open();
    /* The sidecar was flushed on close, so nothing past it needed scanning. `rebuiltIndex` false is
       the observable form of "resume did not cost O(file)". */
    expect(reopened.openReport.rebuiltIndex).toBe(false);
    expect(reopened.resumeIndex().coveredBytes).toBe(statSync(reopened.paths.jsonl).size);
    reopened.close();
  });

  it("treats a failed capture as not captured, and a later success as the answer", async () => {
    const store = await open();
    const failed = makeRecord({
      runId: "run-a",
      scenarioId: "sc-001",
      errorClass: "server",
      errorDetail: "502",
      responseText: "",
    });
    store.append(failed);
    expect(store.has(failed.evaluationId, "consideration")).toBe(false);

    const retry = store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
    expect(store.has(failed.evaluationId, "consideration")).toBe(true);
    expect(store.attempts(failed.evaluationId, "consideration")).toBe(2);
    /* Append-only: the failure is still on disk, and the entry points at the success. */
    expect(store.resumeIndex().entries[`${failed.evaluationId}\u0000consideration`]?.seq).toBe(retry.seq);
    store.close();

    const read = await collect(readRun(store.paths.jsonl, "run-a"));
    expect(read).toHaveLength(2);
    expect(read[0]?.record.errorClass).toBe("server");
  });

  it("refuses a record from a different cell", async () => {
    const store = await open();
    expect(() => store.append(makeRecord({ runId: "run-b" }))).toThrow(/does not belong/);
    expect(() => store.append(makeRecord({ runId: "run-a", modelRequested: "sonar" }))).toThrow(
      /model sonar/,
    );
    expect(() => store.append(makeRecord({ runId: "run-a", platform: "openai" }))).toThrow(/platform/);
    store.close();
  });

  it("refuses to reopen a run under a different model", async () => {
    const store = await open();
    store.append(makeRecord({ runId: "run-a" }));
    store.close();

    await expect(
      openCaptureStore("run-a", {
        dataDir: dir,
        manifest: { ...SEED, model: "sonar-reasoning" },
        now: steppedClock(),
      }),
    ).rejects.toThrow(/different identity/);
  });

  it("recovers from a process killed mid-write instead of fusing two half-records", async () => {
    const store = await open();
    store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
    store.append(makeRecord({ runId: "run-a", scenarioId: "sc-002" }));
    store.close();
    const goodBytes = statSync(store.paths.jsonl).size;

    /* Exactly what a SIGKILL during appendFileSync leaves: a prefix of a line, no newline. */
    appendFileSync(store.paths.jsonl, '{"v":1,"seq":2,"sha":"aaaa","chain":"bbb', "utf8");
    expect(statSync(store.paths.jsonl).size).toBeGreaterThan(goodBytes);

    const reopened = await open();
    expect(reopened.openReport.recoveredTruncationAt).toBe(goodBytes);
    expect(statSync(reopened.paths.jsonl).size).toBe(goodBytes);
    expect(reopened.manifest().recoveredTruncations).toHaveLength(1);

    const third = reopened.append(makeRecord({ runId: "run-a", scenarioId: "sc-003" }));
    reopened.close();
    expect(third.seq).toBe(2);

    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(true);
    expect(report.records).toBe(3);
  });

  it("discards a corrupt sidecar and rebuilds from the raw file", async () => {
    const store = await open();
    store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
    store.close();

    writeFileSync(runPaths("run-a", dir).index, "{ not json", "utf8");
    const reopened = await open();
    expect(reopened.openReport.rebuiltIndex).toBe(true);
    expect(reopened.has("run-a:sc-001:r1", "consideration")).toBe(true);
    reopened.close();
  });

  it("keeps the byte cursor honest across a blank line", async () => {
    /* Nothing we write produces one, but a hand-edited file can have one, and a skipped line that
       did not advance the cursor would leave every later offset short by its length — the next
       resume would re-read and re-count records it had already indexed. */
    const store = await open();
    store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
    store.close();
    appendFileSync(store.paths.jsonl, "\n", "utf8");

    const reopened = await open();
    const size = statSync(reopened.paths.jsonl).size;
    expect(reopened.resumeIndex().coveredBytes).toBe(size);
    const appended = reopened.append(makeRecord({ runId: "run-a", scenarioId: "sc-002" }));
    reopened.close();

    expect(appended.offset).toBe(size);
    expect(reopened.resumeIndex().counts.records).toBe(2);
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(true);
    expect(report.records).toBe(2);
  });

  it("rejects run ids that would escape the data directory", async () => {
    await expect(
      openCaptureStore("../escape", { dataDir: dir, manifest: SEED }),
    ).rejects.toThrow(/Invalid run id/);
  });

  it("refuses to append after close", async () => {
    const store = await open();
    store.close();
    expect(() => store.append(makeRecord({ runId: "run-a" }))).toThrow(/closed/);
  });

  it("closes the store even when the body throws", async () => {
    await expect(
      withCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() }, (store) => {
        store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
        throw new Error("provider went down mid-wave");
      }),
    ).rejects.toThrow(/provider went down/);

    /* The lock is gone and the record that was already appended is still there and still verifies. */
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(true);
    expect(report.records).toBe(1);
    const reopened = await open();
    expect(reopened.has("run-a:sc-001:r1", "consideration")).toBe(true);
    reopened.close();
  });

  it("writes one line per record and nothing else", async () => {
    const store = await open();
    store.append(makeRecord({ runId: "run-a", scenarioId: "sc-001" }));
    store.append(makeRecord({ runId: "run-a", scenarioId: "sc-002" }));
    store.close();
    const text = readFileSync(store.paths.jsonl, "utf8");
    expect(text.endsWith("\n")).toBe(true);
    expect(text.trimEnd().split("\n")).toHaveLength(2);
  });
});
