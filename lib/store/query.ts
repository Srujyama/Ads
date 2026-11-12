import { existsSync, readdirSync, statSync } from "node:fs";
import { DEFAULT_DATA_DIR, rawDirFor, runPaths } from "./paths";
import { readRun } from "./scan";
import { readManifest } from "./writer";
import type { RawRecord, RunManifest, Stage, StoredCapture } from "./types";

/**
 * READING CAPTURES BACK OUT.
 *
 * Everything here streams. A wave is thousands of records whose `raw` field holds the provider's
 * whole envelope, and the parser, the entity resolver and the metrics path will each walk the same
 * files — an API that returns an array invites all three to hold a run in memory at once, and the
 * first time that is a problem is the first time it matters. `collect` exists for tests and for
 * callers who genuinely want a page of results, and it takes a limit for that reason.
 */

export type CaptureFilter = {
  runIds?: readonly string[];
  categoryIds?: readonly string[];
  scenarioIds?: readonly string[];
  evaluationIds?: readonly string[];
  platforms?: readonly string[];
  /** Matches `modelRequested`. `modelReported` is a finding, not an index. */
  models?: readonly string[];
  stages?: readonly Stage[];
  /**
   * Inclusive lower / exclusive upper bound on `capturedAt`. Compared as strings, which is correct
   * only for the UTC ISO-8601 the runner writes; a bound like "2026-09-01" therefore means midnight
   * UTC and a local-time bound would be off by the offset. Stated rather than hidden because a
   * benchmark window that silently shifts by hours is a reporting error nobody would notice.
   */
  from?: string;
  to?: string;
  /** Drop captures that carry a provider error. */
  okOnly?: boolean;
  /** Include bare pre-store records. They are real captures, they are simply not chained. */
  includeLegacy?: boolean;
};

export function matchesFilter(record: RawRecord, filter: CaptureFilter): boolean {
  if (filter.runIds && !filter.runIds.includes(record.runId)) return false;
  if (filter.categoryIds && !filter.categoryIds.includes(record.categoryId)) return false;
  if (filter.scenarioIds && !filter.scenarioIds.includes(record.scenarioId)) return false;
  if (filter.evaluationIds && !filter.evaluationIds.includes(record.evaluationId)) return false;
  if (filter.platforms && !filter.platforms.includes(record.platform)) return false;
  if (filter.models && !filter.models.includes(record.modelRequested)) return false;
  if (filter.stages && !filter.stages.includes(record.stage)) return false;
  if (filter.from !== undefined && record.capturedAt < filter.from) return false;
  if (filter.to !== undefined && record.capturedAt >= filter.to) return false;
  if (filter.okOnly && record.errorClass !== null) return false;
  return true;
}

export type RunSummary = {
  runId: string;
  jsonl: string;
  bytes: number;
  manifest: RunManifest | null;
};

/**
 * Every run in a data directory, by run id.
 *
 * A JSONL with no manifest is still listed. It is either a pre-store file or one whose manifest was
 * lost, and both are things an operator needs to see — a store that hid the runs it could not fully
 * describe would be hiding exactly the ones worth looking at.
 */
export function listRuns(dataDir: string = DEFAULT_DATA_DIR): RunSummary[] {
  const rawDir = rawDirFor(dataDir);
  if (!existsSync(rawDir)) return [];

  return readdirSync(rawDir)
    .filter((name) => name.endsWith(".jsonl"))
    .map((name) => {
      const runId = name.slice(0, -".jsonl".length);
      const paths = runPaths(runId, dataDir);
      return {
        runId,
        jsonl: paths.jsonl,
        bytes: statSync(paths.jsonl).size,
        manifest: readManifest(paths.manifest),
      };
    })
    .sort((a, b) => (a.runId < b.runId ? -1 : a.runId > b.runId ? 1 : 0));
}

export type QueryOptions = {
  dataDir?: string;
  filter?: CaptureFilter;
};

/**
 * Stream captures across runs, oldest run id first, in file order within a run.
 *
 * File order is capture order, and it is the order everything downstream should see: a parser that
 * processes stage B before the stage A it answered would be reading a conversation backwards.
 */
export async function* queryCaptures(
  options: QueryOptions = {},
): AsyncGenerator<StoredCapture & { runId: string }> {
  const filter = options.filter ?? {};
  const includeLegacy = filter.includeLegacy ?? true;

  const runs = listRuns(options.dataDir).filter(
    (run) => !filter.runIds || filter.runIds.includes(run.runId),
  );

  for (const run of runs) {
    /* Manifest fields are a cheap pre-filter: skipping a whole file beats parsing every line in it
       only to discard them all. They are a claim about the file, so they can only ever be used to
       skip — anything that passes is still checked record by record below. */
    if (run.manifest) {
      if (filter.categoryIds && !filter.categoryIds.includes(run.manifest.categoryId)) continue;
      if (filter.platforms && !filter.platforms.includes(run.manifest.platform)) continue;
      if (filter.models && !filter.models.includes(run.manifest.model)) continue;
    }

    for await (const capture of readRun(run.jsonl, run.runId)) {
      if (capture.legacy && !includeLegacy) continue;
      if (!matchesFilter(capture.record, filter)) continue;
      yield { ...capture, runId: run.runId };
    }
  }
}

/** Drain a stream into an array, with an optional cap. For tests and for paged callers. */
export async function collect<T>(source: AsyncIterable<T>, limit = Infinity): Promise<T[]> {
  const out: T[] = [];
  for await (const item of source) {
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}
