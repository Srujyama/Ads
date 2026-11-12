import { appendFileSync, writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRecord } from "./fixtures";
import { runPaths } from "./paths";
import { collect, listRuns, matchesFilter, queryCaptures } from "./query";
import { makeTempDataDir, steppedClock } from "./testing";
import { openCaptureStore } from "./writer";

describe("query", () => {
  let dir = "";
  let cleanup = () => {};

  beforeEach(async () => {
    const temp = makeTempDataDir();
    dir = temp.dir;
    cleanup = temp.cleanup;
    await seed();
  });
  afterEach(() => cleanup());

  /**
   * Two runs on the same category and one on another provider, with captures on two days, so every
   * filter below has something it must exclude as well as something it must find.
   */
  async function seed(): Promise<void> {
    const sonar = await openCaptureStore("sonar-2026-09-01", {
      dataDir: dir,
      manifest: { categoryId: "running-shoes", platform: "perplexity", model: "sonar-pro" },
      now: steppedClock(),
    });
    for (const scenarioId of ["sc-001", "sc-002"]) {
      sonar.append(
        makeRecord({
          runId: "sonar-2026-09-01",
          scenarioId,
          stage: "consideration",
          capturedAt: "2026-09-01T09:00:00.000Z",
        }),
      );
      sonar.append(
        makeRecord({
          runId: "sonar-2026-09-01",
          scenarioId,
          stage: "decision",
          capturedAt: "2026-09-01T09:00:30.000Z",
          errorClass: scenarioId === "sc-002" ? "rate_limit" : null,
        }),
      );
    }
    sonar.close();

    const later = await openCaptureStore("sonar-2026-09-08", {
      dataDir: dir,
      manifest: { categoryId: "running-shoes", platform: "perplexity", model: "sonar-pro" },
      now: steppedClock(),
    });
    later.append(
      makeRecord({
        runId: "sonar-2026-09-08",
        scenarioId: "sc-001",
        stage: "decision",
        capturedAt: "2026-09-08T09:00:00.000Z",
      }),
    );
    later.close();

    const other = await openCaptureStore("gpt-2026-09-02", {
      dataDir: dir,
      manifest: { categoryId: "headphones", platform: "openai", model: "gpt-5" },
      now: steppedClock(),
    });
    other.append(
      makeRecord({
        runId: "gpt-2026-09-02",
        categoryId: "headphones",
        platform: "openai",
        modelRequested: "gpt-5",
        scenarioId: "hp-001",
        capturedAt: "2026-09-02T09:00:00.000Z",
      }),
    );
    other.close();
  }

  it("streams every capture across runs, oldest run first", async () => {
    const all = await collect(queryCaptures({ dataDir: dir }));
    expect(all).toHaveLength(6);
    expect(all.map((capture) => capture.runId)).toEqual([
      "gpt-2026-09-02",
      "sonar-2026-09-01",
      "sonar-2026-09-01",
      "sonar-2026-09-01",
      "sonar-2026-09-01",
      "sonar-2026-09-08",
    ]);
    /* Within a run, file order is capture order: stage A before the stage B that answered it. */
    const sonar = all.filter((capture) => capture.runId === "sonar-2026-09-01");
    expect(sonar.map((capture) => capture.record.stage)).toEqual([
      "consideration",
      "decision",
      "consideration",
      "decision",
    ]);
  });

  it("filters by run, scenario, stage and provider", async () => {
    const decisions = await collect(
      queryCaptures({ dataDir: dir, filter: { stages: ["decision"], platforms: ["perplexity"] } }),
    );
    expect(decisions).toHaveLength(3);

    const one = await collect(
      queryCaptures({ dataDir: dir, filter: { runIds: ["sonar-2026-09-08"], scenarioIds: ["sc-001"] } }),
    );
    expect(one).toHaveLength(1);
    expect(one[0]?.record.capturedAt).toBe("2026-09-08T09:00:00.000Z");
  });

  it("filters by capture date, upper bound exclusive", async () => {
    const week = await collect(
      queryCaptures({ dataDir: dir, filter: { from: "2026-09-01", to: "2026-09-08" } }),
    );
    expect(week).toHaveLength(5);
    expect(week.every((capture) => capture.record.capturedAt < "2026-09-08")).toBe(true);

    const oneDay = await collect(
      queryCaptures({ dataDir: dir, filter: { from: "2026-09-02", to: "2026-09-03" } }),
    );
    expect(oneDay.map((capture) => capture.record.categoryId)).toEqual(["headphones"]);
  });

  it("drops provider failures when asked", async () => {
    const ok = await collect(queryCaptures({ dataDir: dir, filter: { okOnly: true } }));
    expect(ok).toHaveLength(5);
    expect(ok.every((capture) => capture.record.errorClass === null)).toBe(true);
  });

  it("skips a whole run using its manifest before parsing any of it", async () => {
    /* Observable only as a result here; the value is that a category query over forty runs does not
       parse the thirty-nine it cannot match. */
    const headphones = await collect(
      queryCaptures({ dataDir: dir, filter: { categoryIds: ["headphones"] } }),
    );
    expect(headphones).toHaveLength(1);
    expect(headphones[0]?.record.platform).toBe("openai");
  });

  it("can include or exclude pre-store records", async () => {
    const legacy = makeRecord({
      runId: "legacy-run",
      scenarioId: "sc-900",
      capturedAt: "2026-08-01T09:00:00.000Z",
    });
    writeFileSync(runPaths("legacy-run", dir).jsonl, `${JSON.stringify(legacy)}\n`, "utf8");

    const withLegacy = await collect(queryCaptures({ dataDir: dir, filter: { runIds: ["legacy-run"] } }));
    expect(withLegacy).toHaveLength(1);
    expect(withLegacy[0]?.legacy).toBe(true);

    const without = await collect(
      queryCaptures({ dataDir: dir, filter: { runIds: ["legacy-run"], includeLegacy: false } }),
    );
    expect(without).toEqual([]);
  });

  it("stops reading once the caller has enough", async () => {
    const two = await collect(queryCaptures({ dataDir: dir }), 2);
    expect(two).toHaveLength(2);
  });

  it("does not yield a truncated tail as a record", async () => {
    appendFileSync(runPaths("sonar-2026-09-08", dir).jsonl, '{"v":1,"seq":1,"sha":"de', "utf8");
    const captures = await collect(queryCaptures({ dataDir: dir, filter: { runIds: ["sonar-2026-09-08"] } }));
    expect(captures).toHaveLength(1);
  });

  it("lists runs, including one with no manifest", async () => {
    writeFileSync(runPaths("orphan", dir).jsonl, "", "utf8");
    const runs = listRuns(dir);
    expect(runs.map((run) => run.runId)).toEqual([
      "gpt-2026-09-02",
      "orphan",
      "sonar-2026-09-01",
      "sonar-2026-09-08",
    ]);
    expect(runs.find((run) => run.runId === "orphan")?.manifest).toBeNull();
    expect(runs.find((run) => run.runId === "gpt-2026-09-02")?.manifest?.model).toBe("gpt-5");
  });

  it("returns no runs for a data directory that does not exist", () => {
    expect(listRuns(`${dir}/absent`)).toEqual([]);
  });
});

describe("matchesFilter", () => {
  it("treats an empty filter as match-everything", () => {
    expect(matchesFilter(makeRecord(), {})).toBe(true);
  });

  it("requires every named dimension to match", () => {
    const record = makeRecord({ scenarioId: "sc-007", stage: "decision" });
    expect(matchesFilter(record, { scenarioIds: ["sc-007"], stages: ["decision"] })).toBe(true);
    expect(matchesFilter(record, { scenarioIds: ["sc-007"], stages: ["consideration"] })).toBe(false);
  });

  it("uses modelRequested, never the model the provider reported", () => {
    /* modelReported disagreeing with modelRequested is a finding we publish, so it must not also be
       the thing that decides which bucket a capture falls into — that would hide the disagreement. */
    const record = makeRecord({ modelRequested: "sonar-pro", modelReported: "sonar" });
    expect(matchesFilter(record, { models: ["sonar-pro"] })).toBe(true);
    expect(matchesFilter(record, { models: ["sonar"] })).toBe(false);
  });
});
