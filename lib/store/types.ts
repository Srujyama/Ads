import type { RawRecord, Stage } from "../runner/types";

/**
 * THE ON-DISK SHAPE OF A CAPTURE RUN — docs/02-evaluation-standard.md §4.
 *
 * §4: "Raw artifacts are append-only. Corrections create a new extraction version and preserve the
 * original." Append-only is a claim about the past, and a claim about the past needs evidence. So a
 * run is three files, and only the first of them is authoritative:
 *
 *   data/raw/<runId>.jsonl           the records, one envelope per line, append-only
 *   data/raw/<runId>.manifest.json   who/what/when, counts, and the CURRENT CHAIN HEAD
 *   data/raw/<runId>.index.json      the resume sidecar, derivable from the JSONL and nothing else
 *
 * The manifest is the part that makes truncation detectable. A hash chain inside one file proves
 * nobody edited a record in the middle, but it cannot notice that the last forty lines were deleted
 * — the shorter file chains perfectly. Keeping the head somewhere else, updated on every append,
 * turns "the tail was removed" into a mismatch the verifier can see. It is not a cryptographic
 * guarantee against someone who can rewrite both files; it is evidence that survives the failures
 * that actually happen (a truncating editor, a bad sync, a half-restored backup, a well-meaning fix).
 */

/** Bumped when the envelope or the chain construction changes, i.e. when old files stop verifying. */
export const STORE_FORMAT_VERSION = 1;

/** Domain separation: a chain from a different run or a different format never continues into this one. */
export const CHAIN_GENESIS_DOMAIN = "chosen-capture-store/v1";

export type CaptureEnvelope = {
  /** Store format version, not the runner's. */
  v: number;
  /** 0-based position in the run. Gaps mean records were removed. */
  seq: number;
  /** sha256 of canonicalJson(rec). Detects an edit to this record. */
  sha: string;
  /** sha256(previous chain + this sha). Detects an edit to ANY earlier record. */
  chain: string;
  /**
   * When the store wrote the line. Deliberately separate from `rec.capturedAt`, which is when the
   * provider answered: a record re-appended from a queue hours later is not a re-observation, and
   * conflating the two would let a replay masquerade as fresh data.
   */
  at: string;
  rec: RawRecord;
};

/** A record as it comes back out of the store, with the integrity metadata it was stored under. */
export type StoredCapture = {
  seq: number;
  sha: string;
  chain: string;
  storedAt: string;
  /** Byte offset of the line in the JSONL, so a reader can cite an exact location. */
  offset: number;
  /**
   * True for a bare `RawRecord` line written before this store existed (scripts/run-wave.mts wrote
   * those). They are readable, they are NOT chained, and the verifier reports every one of them —
   * an unchained record is exactly what someone splicing in a forgery would produce.
   */
  legacy: boolean;
  record: RawRecord;
};

export type RunManifest = {
  v: number;
  runId: string;
  /** Identity of the cell being captured. Appending a record that disagrees is refused. */
  categoryId: string;
  platform: string;
  model: string;
  /** First append, and last. ISO 8601 UTC. */
  startedAt: string;
  updatedAt: string;
  /**
   * Every distinct capture-code version that contributed, in first-seen order. A run that spans a
   * code change is legitimate but has to be visible: it is the first thing to look at when half a
   * wave parses differently from the other half.
   */
  runnerVersions: string[];
  promptTemplateVersions: string[];
  storeVersion: number;
  counts: {
    records: number;
    /** Captures with no provider error. The resume set and the metrics denominator both use this. */
    ok: number;
    failed: number;
  };
  head: {
    seq: number;
    chain: string;
    /** File size at the last flush. A JSONL smaller than this has lost its tail. */
    bytes: number;
  };
  /**
   * Truncated tails recovered on open, with the byte offset that was cut back. A run that crashed
   * mid-write is normal; a run that did it eleven times is a report about the machine.
   */
  recoveredTruncations: { at: string; offset: number; bytes: number }[];
};

export type ResumeEntry = {
  /** Sequence of the record this entry points at: the first successful capture, else the first attempt. */
  seq: number;
  offset: number;
  /** True once any capture of this (evaluationId, stage) succeeded. */
  ok: boolean;
  /** How many records exist for the key. >1 means a retry or a re-capture was appended. */
  captures: number;
};

export type ResumeIndex = {
  v: number;
  runId: string;
  /**
   * Bytes of the JSONL this index summarises. The index is never a second source of truth: it is
   * valid only as a prefix statement, and any byte past this point is read from the JSONL itself.
   */
  coveredBytes: number;
  nextSeq: number;
  headChain: string;
  legacyRecords: number;
  counts: { records: number; ok: number; failed: number };
  entries: Record<string, ResumeEntry>;
};

/** The resume key. Both stages of one evaluation are captured and skipped independently. */
export function resumeKey(evaluationId: string, stage: Stage): string {
  return `${evaluationId}\u0000${stage}`;
}

export type { RawRecord, Stage };
