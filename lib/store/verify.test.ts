import { appendFileSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRecord } from "./fixtures";
import { runPaths } from "./paths";
import { recordSha } from "./scan";
import { makeTempDataDir, steppedClock } from "./testing";
import type { CaptureEnvelope } from "./types";
import { describeReport, verifyRun } from "./verify";
import { openCaptureStore } from "./writer";

const SEED = { categoryId: "running-shoes", platform: "perplexity", model: "sonar-pro" };

describe("verifyRun", () => {
  let dir = "";
  let cleanup = () => {};

  beforeEach(() => {
    const temp = makeTempDataDir();
    dir = temp.dir;
    cleanup = temp.cleanup;
  });
  afterEach(() => cleanup());

  async function writeRun(runId = "run-a", count = 4): Promise<void> {
    const store = await openCaptureStore(runId, {
      dataDir: dir,
      manifest: SEED,
      now: steppedClock(),
    });
    for (let i = 0; i < count; i += 1) {
      store.append(makeRecord({ runId, scenarioId: `sc-${String(i).padStart(3, "0")}` }));
    }
    store.close();
  }

  const lines = (runId = "run-a") =>
    readFileSync(runPaths(runId, dir).jsonl, "utf8").split("\n").filter(Boolean);

  const rewrite = (next: string[], runId = "run-a") =>
    writeFileSync(runPaths(runId, dir).jsonl, `${next.join("\n")}\n`, "utf8");

  const kinds = (problems: { kind: string }[]) => problems.map((problem) => problem.kind);

  it("passes an untouched run", async () => {
    await writeRun();
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(true);
    expect(report.problems).toEqual([]);
    expect(report.records).toBe(4);
    expect(report.manifestHeadReached).toBe(true);
    expect(describeReport(report)).toContain("INTACT");
  });

  it("catches a record edited in place", async () => {
    await writeRun();
    const all = lines();
    const envelope = JSON.parse(all[2]!) as CaptureEnvelope;
    envelope.rec.responseText = "The Nike Pegasus 41 is the best choice.";
    all[2] = JSON.stringify(envelope);
    rewrite(all);

    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(false);
    expect(kinds(report.problems)).toContain("record_hash_mismatch");
    expect(report.problems[0]?.seq).toBe(2);
  });

  it("catches an edit whose author remembered to update the record digest", async () => {
    await writeRun();
    const all = lines();
    const envelope = JSON.parse(all[1]!) as CaptureEnvelope;
    envelope.rec.responseText = "The Nike Pegasus 41 is the best choice.";
    envelope.sha = recordSha(envelope.rec);
    all[1] = JSON.stringify(envelope);
    rewrite(all);

    /* The per-record digest now agrees with the content, which is exactly why the chain exists:
       the link was computed over the ORIGINAL digest and cannot be re-derived without also
       rewriting every record after it, and the manifest head besides. */
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(false);
    expect(kinds(report.problems)).toContain("chain_break");
  });

  it("catches a record removed from the middle", async () => {
    await writeRun();
    const all = lines();
    all.splice(1, 1);
    rewrite(all);

    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(false);
    expect(kinds(report.problems)).toEqual(expect.arrayContaining(["seq_gap", "chain_break"]));
    expect(report.records).toBe(3);
  });

  it("catches a removed tail, which chains perfectly on its own", async () => {
    await writeRun();
    const all = lines();
    all.pop();
    rewrite(all);

    /* This is the case a self-contained hash chain cannot see: the shortened file is internally
       consistent. Only the head kept in the manifest notices the last record is gone. */
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(false);
    expect(report.manifestHeadReached).toBe(false);
    expect(kinds(report.problems)).toContain("manifest");
    expect(report.problems.some((problem) => /never appears/.test(problem.detail))).toBe(true);
  });

  it("does not mistake a stale manifest for a removed tail", async () => {
    /* A process killed between the append and the index flush leaves a manifest that names a head
       the file still contains and then continues past it. That is an ordinary crash, not tampering,
       and a verifier that cried foul would train everyone to ignore it. */
    await writeRun();
    const manifestPath = runPaths("run-a", dir).manifest;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      head: { seq: number; chain: string; bytes: number };
      counts: { records: number };
    };
    const secondLine = JSON.parse(lines()[1]!) as CaptureEnvelope;
    manifest.head = { seq: secondLine.seq, chain: secondLine.chain, bytes: 0 };
    manifest.counts.records = 2;
    writeFileSync(manifestPath, JSON.stringify(manifest), "utf8");

    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.manifestHeadReached).toBe(true);
    expect(report.ok).toBe(true);
  });

  it("reports an unterminated tail without parsing it into a record", async () => {
    await writeRun();
    appendFileSync(runPaths("run-a", dir).jsonl, '{"v":1,"seq":4,"sha":"dead', "utf8");
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(kinds(report.problems)).toContain("truncated_tail");
    expect(report.records).toBe(4);
  });

  it("flags bare pre-store records as unchained rather than accepting them", async () => {
    await writeRun();
    const orphan = makeRecord({ runId: "run-a", scenarioId: "sc-999" });
    appendFileSync(runPaths("run-a", dir).jsonl, `${JSON.stringify(orphan)}\n`, "utf8");

    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.legacyRecords).toBe(1);
    expect(report.records).toBe(5);
    expect(kinds(report.problems)).toContain("unchained_record");
    expect(report.ok).toBe(false);
  });

  it("flags a run with no manifest, because the chain then has no second witness", async () => {
    await writeRun();
    unlinkSync(runPaths("run-a", dir).manifest);
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(false);
    expect(report.problems[0]?.detail).toMatch(/no manifest/);
  });

  it("reports a missing capture file rather than throwing", async () => {
    const report = await verifyRun("never-ran", { dataDir: dir });
    expect(report.exists).toBe(false);
    expect(report.ok).toBe(true);
    expect(describeReport(report)).toContain("no capture file");
  });

  it("flags a manifest whose capture file has vanished entirely", async () => {
    await writeRun();
    unlinkSync(runPaths("run-a", dir).jsonl);
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(report.ok).toBe(false);
    expect(report.problems[0]?.detail).toMatch(/JSONL is missing/);
  });

  it("ignores garbage that is neither an envelope nor a record, but says so", async () => {
    await writeRun();
    appendFileSync(runPaths("run-a", dir).jsonl, "not json at all\n", "utf8");
    const report = await verifyRun("run-a", { dataDir: dir });
    expect(kinds(report.problems)).toContain("unparsable_line");
    expect(report.records).toBe(4);
  });
});
