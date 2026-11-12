import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { acquireRunLock } from "./lock";
import { runPaths, type RunPaths } from "./paths";
import { buildIndex, loadIndex, writeIndex } from "./resume";
import { chainNext, recordSha, type ScanProblem } from "./scan";
import {
  STORE_FORMAT_VERSION,
  resumeKey,
  type CaptureEnvelope,
  type RawRecord,
  type ResumeIndex,
  type RunManifest,
  type Stage,
} from "./types";

/**
 * THE APPEND-ONLY CAPTURE STORE — docs/02-evaluation-standard.md §4.
 *
 * The writer only ever does one thing to the JSONL: append a line. It never rewrites, never
 * reorders, never removes — with a single exception, and it is worth being explicit about because
 * it is the only place the file is ever shortened. If a previous process was killed mid-write, the
 * file ends in an unterminated fragment. Appending after it would fuse two half-records into a line
 * that parses as neither, permanently. So on open, and only on open, a trailing fragment is cut
 * back to the last durable line boundary, and the cut is recorded in the manifest with its offset.
 * Bytes that were never a complete record are removed; no complete record is ever touched.
 */

export type ManifestSeed = {
  categoryId: string;
  platform: string;
  model: string;
};

export type OpenStoreOptions = {
  dataDir?: string;
  /** Identity of the run. Re-opening with a different one is refused rather than merged. */
  manifest: ManifestSeed;
  /** Injected for tests; nothing deterministic depends on it. */
  now?: () => Date;
  /**
   * Records between index flushes. The manifest (and with it the chain head) is flushed on EVERY
   * append, because that is what makes a deleted tail detectable; the index is only a cache, so
   * paying a full rewrite of it per record would buy nothing. A crash costs at most this many
   * records of re-scanning on the next open.
   */
  indexFlushEvery?: number;
};

export type AppendResult = { seq: number; sha: string; chain: string; offset: number };

export type OpenReport = {
  /** Problems found while reading the existing file on open. Empty for a new run. */
  problems: ScanProblem[];
  /** Offset the tail was cut back to, if a killed process had left a fragment. */
  recoveredTruncationAt: number | null;
  /** True when the index sidecar was unusable and the run was re-scanned from the JSONL. */
  rebuiltIndex: boolean;
};

export class CaptureStore {
  readonly runId: string;
  readonly paths: RunPaths;
  readonly openReport: OpenReport;

  private index: ResumeIndex;
  private manifestState: RunManifest;
  private readonly now: () => Date;
  private readonly flushEvery: number;
  private readonly releaseLock: () => void;
  private sinceFlush = 0;
  private closed = false;

  /** @internal — construct through {@link openCaptureStore}, which does the recovery scan. */
  constructor(
    runId: string,
    paths: RunPaths,
    index: ResumeIndex,
    manifest: RunManifest,
    report: OpenReport,
    now: () => Date,
    flushEvery: number,
    releaseLock: () => void,
  ) {
    this.runId = runId;
    this.paths = paths;
    this.index = index;
    this.manifestState = manifest;
    this.openReport = report;
    this.now = now;
    this.flushEvery = flushEvery;
    this.releaseLock = releaseLock;
  }

  /** Has this (evaluationId, stage) already been captured successfully? The resume question. */
  has(evaluationId: string, stage: Stage): boolean {
    return this.index.entries[resumeKey(evaluationId, stage)]?.ok === true;
  }

  /** How many records exist for the pair, successful or not. */
  attempts(evaluationId: string, stage: Stage): number {
    return this.index.entries[resumeKey(evaluationId, stage)]?.captures ?? 0;
  }

  manifest(): RunManifest {
    return structuredClone(this.manifestState);
  }

  resumeIndex(): ResumeIndex {
    return structuredClone(this.index);
  }

  append(record: RawRecord): AppendResult {
    if (this.closed) throw new Error(`Capture store for run ${this.runId} is closed`);
    this.assertBelongs(record);

    const at = this.now().toISOString();
    const seq = this.index.nextSeq;
    const sha = recordSha(record);
    const chain = chainNext(this.index.headChain, seq, sha);
    const envelope: CaptureEnvelope = { v: STORE_FORMAT_VERSION, seq, sha, chain, at, rec: record };

    const line = `${JSON.stringify(envelope)}\n`;
    const offset = this.index.coveredBytes;
    appendFileSync(this.paths.jsonl, line, "utf8");

    this.index.coveredBytes = offset + Buffer.byteLength(line, "utf8");
    this.index.nextSeq = seq + 1;
    this.index.headChain = chain;
    this.index.counts.records += 1;
    const ok = record.errorClass === null;
    if (ok) this.index.counts.ok += 1;
    else this.index.counts.failed += 1;

    const key = resumeKey(record.evaluationId, record.stage);
    const existing = this.index.entries[key];
    if (!existing) {
      this.index.entries[key] = { seq, offset, ok, captures: 1 };
    } else {
      existing.captures += 1;
      if (!existing.ok && ok) {
        existing.ok = true;
        existing.seq = seq;
        existing.offset = offset;
      }
    }

    this.manifestState.updatedAt = at;
    this.manifestState.counts = { ...this.index.counts };
    this.manifestState.head = { seq, chain, bytes: this.index.coveredBytes };
    remember(this.manifestState.runnerVersions, record.runnerVersion);
    remember(this.manifestState.promptTemplateVersions, record.promptTemplateVersion);
    writeManifest(this.paths.manifest, this.manifestState);

    this.sinceFlush += 1;
    if (this.sinceFlush >= this.flushEvery) this.flushIndex();

    return { seq, sha, chain, offset };
  }

  /** Persist the sidecar. Cheap to call; the manifest is already durable after every append. */
  flushIndex(): void {
    writeIndex(this.paths.index, this.index);
    this.sinceFlush = 0;
  }

  close(): void {
    if (this.closed) return;
    /* Closed first, so a throw while flushing cannot leave a store that still accepts appends with
       a head nobody has persisted. The lock is released whatever happens: a lock outliving its
       process is only recoverable by the stale sweep, and that needs the next operator to trust it. */
    this.closed = true;
    try {
      this.flushIndex();
      writeManifest(this.paths.manifest, this.manifestState);
    } finally {
      this.releaseLock();
    }
  }

  /**
   * A run file is one (category, platform, model) cell. Letting a record from another model land in
   * it would make the manifest a lie, and the manifest is what a reader uses to know what the file
   * contains without parsing 900 records. Refusing here is the cheapest place to catch a mis-typed
   * `--model` flag: after the wave, the two halves are indistinguishable from a provider silently
   * routing us elsewhere, which is a finding we must not be able to manufacture by accident.
   */
  private assertBelongs(record: RawRecord): void {
    const mismatches: string[] = [];
    if (record.runId !== this.runId) mismatches.push(`runId ${record.runId} != ${this.runId}`);
    if (record.categoryId !== this.manifestState.categoryId) {
      mismatches.push(`categoryId ${record.categoryId} != ${this.manifestState.categoryId}`);
    }
    if (record.platform !== this.manifestState.platform) {
      mismatches.push(`platform ${record.platform} != ${this.manifestState.platform}`);
    }
    if (record.modelRequested !== this.manifestState.model) {
      mismatches.push(`model ${record.modelRequested} != ${this.manifestState.model}`);
    }
    if (!record.evaluationId) mismatches.push("evaluationId is empty");
    if (mismatches.length > 0) {
      throw new Error(`Record does not belong to run ${this.runId}: ${mismatches.join("; ")}`);
    }
  }
}

function remember(list: string[], value: string): void {
  if (value && !list.includes(value)) list.push(value);
}

function writeManifest(path: string, manifest: RunManifest): void {
  const temp = `${path}.tmp`;
  writeFileSync(temp, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  renameSync(temp, path);
}

export function readManifest(path: string): RunManifest | null {
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as RunManifest;
    return parsed.runId ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Open a run for appending, recovering whatever the last process left behind.
 *
 * Async because opening may have to scan the file: the sidecar covers a prefix, and everything past
 * it is read from the JSONL. That scan is the only expensive part of a resume, and it is bounded by
 * what was written since the last flush rather than by the size of the run.
 */
export async function openCaptureStore(
  runId: string,
  options: OpenStoreOptions,
): Promise<CaptureStore> {
  const paths = runPaths(runId, options.dataDir);
  const now = options.now ?? (() => new Date());
  mkdirSync(paths.rawDir, { recursive: true });

  /* Held before anything is read: the recovery scan below can TRUNCATE a fragment, and doing that
     under a second writer's feet would destroy a record it was in the middle of writing. */
  const releaseLock = acquireRunLock(paths.lock, runId, { now });
  try {
    return await openLocked(runId, paths, options, now, releaseLock);
  } catch (error) {
    releaseLock();
    throw error;
  }
}

async function openLocked(
  runId: string,
  paths: RunPaths,
  options: OpenStoreOptions,
  now: () => Date,
  releaseLock: () => void,
): Promise<CaptureStore> {
  const existingManifest = readManifest(paths.manifest);
  if (existingManifest) {
    const seed = options.manifest;
    const conflicts: string[] = [];
    if (existingManifest.categoryId !== seed.categoryId) {
      conflicts.push(`category ${existingManifest.categoryId} != ${seed.categoryId}`);
    }
    if (existingManifest.platform !== seed.platform) {
      conflicts.push(`platform ${existingManifest.platform} != ${seed.platform}`);
    }
    if (existingManifest.model !== seed.model) {
      conflicts.push(`model ${existingManifest.model} != ${seed.model}`);
    }
    if (conflicts.length > 0) {
      throw new Error(
        `Run ${runId} already exists with a different identity (${conflicts.join("; ")}). ` +
          `Use a new run id rather than mixing cells in one append-only file.`,
      );
    }
  }

  const cached = loadIndex(paths.index, paths.jsonl, runId);
  const built = await buildIndex(paths.jsonl, runId, cached ?? undefined);
  const index = built.index;

  let recoveredTruncationAt: number | null = null;
  let recoveredBytes = 0;
  if (built.truncatedAt !== null) {
    /* The only shortening this store ever performs. See the class comment. Measure first: after the
       truncation the discarded length is unrecoverable, and the manifest records how much was lost. */
    const sizeBefore = existsSync(paths.jsonl) ? statSync(paths.jsonl).size : 0;
    recoveredBytes = Math.max(0, sizeBefore - built.truncatedAt);
    truncateSync(paths.jsonl, built.truncatedAt);
    recoveredTruncationAt = built.truncatedAt;
    index.coveredBytes = built.truncatedAt;
  }

  const startedAt = existingManifest?.startedAt ?? now().toISOString();
  const manifest: RunManifest = {
    v: STORE_FORMAT_VERSION,
    runId,
    categoryId: options.manifest.categoryId,
    platform: options.manifest.platform,
    model: options.manifest.model,
    startedAt,
    updatedAt: now().toISOString(),
    runnerVersions: existingManifest?.runnerVersions ?? [],
    promptTemplateVersions: existingManifest?.promptTemplateVersions ?? [],
    storeVersion: STORE_FORMAT_VERSION,
    counts: { ...index.counts },
    head: {
      seq: index.nextSeq - 1,
      chain: index.headChain,
      bytes: index.coveredBytes,
    },
    recoveredTruncations: existingManifest?.recoveredTruncations ?? [],
  };
  if (recoveredTruncationAt !== null) {
    manifest.recoveredTruncations.push({
      at: now().toISOString(),
      offset: recoveredTruncationAt,
      bytes: recoveredBytes,
    });
  }

  const store = new CaptureStore(
    runId,
    paths,
    index,
    manifest,
    {
      problems: built.problems,
      recoveredTruncationAt,
      rebuiltIndex: cached === null,
    },
    now,
    Math.max(1, options.indexFlushEvery ?? 25),
    releaseLock,
  );
  store.flushIndex();
  writeManifest(paths.manifest, manifest);
  return store;
}

/**
 * Open, do the work, always close.
 *
 * Worth having because the failure mode of forgetting is not "a file handle leaks" — it is a lock
 * left behind and an index sidecar a whole flush interval out of date, so the next wave either
 * refuses to start or pays a rescan. A wave script that throws mid-run should still leave the store
 * closed cleanly; the records it already appended are durable either way.
 */
export async function withCaptureStore<T>(
  runId: string,
  options: OpenStoreOptions,
  body: (store: CaptureStore) => Promise<T> | T,
): Promise<T> {
  const store = await openCaptureStore(runId, options);
  try {
    return await body(store);
  } finally {
    store.close();
  }
}
