import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRecord } from "./fixtures";
import { RunLockedError, acquireRunLock } from "./lock";
import { runPaths } from "./paths";
import { makeTempDataDir, steppedClock } from "./testing";
import { openCaptureStore } from "./writer";

const SEED = { categoryId: "running-shoes", platform: "perplexity", model: "sonar-pro" };

describe("run lock", () => {
  let dir = "";
  let cleanup = () => {};

  beforeEach(() => {
    const temp = makeTempDataDir();
    dir = temp.dir;
    cleanup = temp.cleanup;
  });
  afterEach(() => cleanup());

  it("refuses a second writer on the same run", async () => {
    const first = await openCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() });
    await expect(
      openCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() }),
    ).rejects.toThrow(RunLockedError);
    first.close();

    /* Released on close, so the ordinary "resume tomorrow" path is unaffected. */
    const second = await openCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() });
    second.append(makeRecord({ runId: "run-a" }));
    second.close();
    expect(existsSync(runPaths("run-a", dir).lock)).toBe(false);
  });

  it("allows different runs at the same time", async () => {
    const a = await openCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() });
    const b = await openCaptureStore("run-b", { dataDir: dir, manifest: SEED, now: steppedClock() });
    a.append(makeRecord({ runId: "run-a" }));
    b.append(makeRecord({ runId: "run-b" }));
    a.close();
    b.close();
  });

  it("takes over a lock whose process is gone", async () => {
    const paths = runPaths("run-a", dir);
    mkdirSync(paths.rawDir, { recursive: true });
    const path = paths.lock;
    /* pid 0x7ffffffe is not a live process; a wave killed with SIGKILL leaves exactly this. */
    writeFileSync(
      path,
      JSON.stringify({ runId: "run-a", pid: 2147483646, host: hostname(), acquiredAt: "2026-09-01T00:00:00.000Z" }),
      "utf8",
    );
    const store = await openCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() });
    expect(JSON.parse(readFileSync(path, "utf8")).pid).toBe(process.pid);
    store.close();
  });

  it("leaves a lock from another host alone", async () => {
    /* A foreign pid says nothing about whether that process is alive, and guessing wrong corrupts
       the chain. One manual delete is the cheaper mistake. */
    const paths = runPaths("run-a", dir);
    mkdirSync(paths.rawDir, { recursive: true });
    const path = paths.lock;
    writeFileSync(
      path,
      JSON.stringify({ runId: "run-a", pid: 1, host: "another-machine", acquiredAt: "2026-09-01T00:00:00.000Z" }),
      "utf8",
    );
    await expect(
      openCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() }),
    ).rejects.toThrow(/another-machine/);
  });

  it("does not release a lock that was handed to someone else", () => {
    const path = join(dir, "solo.lock");
    const release = acquireRunLock(path, "run-a", { now: steppedClock() });
    writeFileSync(
      path,
      JSON.stringify({ runId: "run-a", pid: process.pid, host: hostname(), acquiredAt: "2099-01-01T00:00:00.000Z" }),
      "utf8",
    );
    release();
    expect(existsSync(path)).toBe(true);
  });

  it("releases the lock when opening fails", async () => {
    const store = await openCaptureStore("run-a", { dataDir: dir, manifest: SEED, now: steppedClock() });
    store.append(makeRecord({ runId: "run-a" }));
    store.close();

    await expect(
      openCaptureStore("run-a", {
        dataDir: dir,
        manifest: { ...SEED, model: "sonar" },
        now: steppedClock(),
      }),
    ).rejects.toThrow(/different identity/);
    /* A failed open that kept the lock would make the run permanently unopenable until someone
       deleted a file they have no reason to know about. */
    expect(existsSync(runPaths("run-a", dir).lock)).toBe(false);
  });
});
