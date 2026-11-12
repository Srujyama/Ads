import { join, resolve } from "node:path";

/**
 * Where a run lives. `dataDir` is a parameter rather than a constant because tests write into a
 * temp directory and a verifier may be pointed at a restored copy — a store that can only ever
 * address `./data` cannot be tested honestly, and this one is the audit trail.
 */
export const DEFAULT_DATA_DIR = "data";

export type RunPaths = {
  dataDir: string;
  rawDir: string;
  jsonl: string;
  manifest: string;
  index: string;
  /** Held for the lifetime of a writer. Absent when no process has the run open. */
  lock: string;
};

/**
 * Run ids become filenames, so they are constrained rather than escaped. A run id with a slash or a
 * `..` in it would write outside `data/raw` — and this is the one directory in the repo where a
 * stray write is indistinguishable from an edited record.
 */
const RUN_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export function assertRunId(runId: string): string {
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new Error(
      `Invalid run id ${JSON.stringify(runId)}: expected 1-128 chars of [A-Za-z0-9._-] starting alphanumeric`,
    );
  }
  return runId;
}

/** Where every run file for a data directory lives. `data/raw/` keeps derived outputs out of it. */
export function rawDirFor(dataDir: string = DEFAULT_DATA_DIR): string {
  return join(resolve(dataDir), "raw");
}

export function runPaths(runId: string, dataDir: string = DEFAULT_DATA_DIR): RunPaths {
  assertRunId(runId);
  const root = resolve(dataDir);
  const rawDir = join(root, "raw");
  return {
    dataDir: root,
    rawDir,
    jsonl: join(rawDir, `${runId}.jsonl`),
    manifest: join(rawDir, `${runId}.manifest.json`),
    index: join(rawDir, `${runId}.index.json`),
    lock: join(rawDir, `${runId}.lock`),
  };
}
