import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { chainGenesis, scanRun, type ScanProblem } from "./scan";
import { resumeKey, type ResumeEntry, type ResumeIndex, type Stage } from "./types";

/**
 * THE RESUME SIDECAR — a cache, never a second source of truth.
 *
 * A wave is thousands of calls and gets killed halfway more often than it finishes. Resuming means
 * answering "is (evaluationId, stage) already captured?" for every planned call, and the current
 * runner answers it by reading the entire JSONL back into a Set. That is correct and it is O(file)
 * per start, which stops being free somewhere around the tenth wave.
 *
 * So: a sidecar. The rule that keeps it honest is that it only ever makes a claim about a PREFIX of
 * the JSONL (`coveredBytes`), verified against the chain head it stopped at. Anything past that
 * point is read from the raw file; if the prefix does not check out, the whole index is thrown away
 * and rebuilt. A full rebuild from the JSONL reproduces an incrementally-maintained index exactly —
 * there is one code path, and that is the property the tests pin. If those two could disagree, the
 * sidecar would be a place for the record to quietly diverge from itself.
 */

export const RESUME_INDEX_VERSION = 1;

export type IndexBuild = {
  index: ResumeIndex;
  problems: ScanProblem[];
  /** Offset the file should be truncated to before appending, or null if the tail is intact. */
  truncatedAt: number | null;
};

export function emptyIndex(runId: string): ResumeIndex {
  return {
    v: RESUME_INDEX_VERSION,
    runId,
    coveredBytes: 0,
    nextSeq: 0,
    headChain: chainGenesis(runId),
    legacyRecords: 0,
    counts: { records: 0, ok: 0, failed: 0 },
    entries: {},
  };
}

/**
 * Fold one capture into the index.
 *
 * FIRST SUCCESSFUL CAPTURE WINS the pointer. A cell can legitimately have several records — a
 * provider error, then a retry that worked — and `ok` has to mean "we hold an answer for this
 * cell", which is what resume and the metrics denominator both need. Pointing at the latest record
 * instead would make a re-capture that failed erase the evidence that an earlier one succeeded,
 * and §4 is explicit that appending never removes anything.
 */
function foldEntry(
  entries: Record<string, ResumeEntry>,
  key: string,
  candidate: ResumeEntry,
): void {
  const existing = entries[key];
  if (!existing) {
    entries[key] = { ...candidate };
    return;
  }
  existing.captures += candidate.captures;
  if (!existing.ok && candidate.ok) {
    existing.ok = true;
    existing.seq = candidate.seq;
    existing.offset = candidate.offset;
  }
}

/**
 * Scan a run and produce (or extend) its index.
 *
 * `from` is an index believed to cover a prefix of the file. It is extended rather than rebuilt —
 * but only after the caller has checked it still matches the file (see `loadIndex`).
 */
export async function buildIndex(
  jsonlPath: string,
  runId: string,
  from?: ResumeIndex,
): Promise<IndexBuild> {
  const base = from ? cloneIndex(from) : emptyIndex(runId);
  const problems: ScanProblem[] = [];
  let truncatedAt: number | null = null;

  for await (const event of scanRun(jsonlPath, runId, {
    startOffset: base.coveredBytes,
    startSeq: base.nextSeq,
    startChain: base.headChain,
  })) {
    if (event.type === "skip") {
      base.coveredBytes = event.nextOffset;
      continue;
    }
    if (event.type === "problem") {
      problems.push(event.problem);
      if (event.problem.kind === "truncated_tail") {
        truncatedAt = event.problem.offset;
        break;
      }
      /* A bad line still advances the cursor: it is a byte range we have looked at and decided
         about, and re-reading it on the next open would re-report the same problem forever. */
      base.coveredBytes = event.nextOffset;
      continue;
    }

    const { capture } = event;
    base.coveredBytes = event.nextOffset;
    base.counts.records += 1;
    if (capture.record.errorClass) base.counts.failed += 1;
    else base.counts.ok += 1;

    if (capture.legacy) {
      base.legacyRecords += 1;
    } else {
      base.nextSeq = capture.seq + 1;
      base.headChain = capture.chain;
    }

    foldEntry(base.entries, resumeKey(capture.record.evaluationId, capture.record.stage), {
      seq: capture.seq,
      offset: capture.offset,
      ok: capture.record.errorClass === null,
      captures: 1,
    });
  }

  return { index: base, problems, truncatedAt };
}

function cloneIndex(index: ResumeIndex): ResumeIndex {
  const entries: Record<string, ResumeEntry> = {};
  for (const [key, entry] of Object.entries(index.entries)) entries[key] = { ...entry };
  return { ...index, counts: { ...index.counts }, entries };
}

/**
 * Read the sidecar and decide whether it may be trusted as a prefix.
 *
 * Trust requires three things: the version matches, it is about this run, and the file is at least
 * as long as the prefix it claims. A file SHORTER than `coveredBytes` has lost its tail — the index
 * is then not stale, it is describing bytes that no longer exist, and the only safe move is to
 * discard it and let the verifier report the truncation against the manifest head.
 */
export function loadIndex(indexPath: string, jsonlPath: string, runId: string): ResumeIndex | null {
  if (!existsSync(indexPath)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(indexPath, "utf8"));
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== "object") return null;
  const index = parsed as ResumeIndex;
  if (index.v !== RESUME_INDEX_VERSION || index.runId !== runId) return null;
  if (
    typeof index.coveredBytes !== "number" ||
    typeof index.nextSeq !== "number" ||
    typeof index.headChain !== "string" ||
    index.entries === null ||
    typeof index.entries !== "object"
  ) {
    return null;
  }

  const size = existsSync(jsonlPath) ? statSync(jsonlPath).size : 0;
  if (size < index.coveredBytes) return null;
  return index;
}

/**
 * Write the sidecar through a temp file and a rename.
 *
 * A half-written index after a crash would be discarded on the next open and rebuilt, so this is
 * not about correctness — it is about not paying a full rescan for an ordinary kill, and about the
 * index never appearing as a plausible-looking truncated JSON document to anything else.
 */
export function writeIndex(indexPath: string, index: ResumeIndex): void {
  const temp = `${indexPath}.tmp`;
  writeFileSync(temp, `${JSON.stringify(index, null, 0)}\n`, "utf8");
  renameSync(temp, indexPath);
}

/** Rebuild from the JSONL alone, ignoring any sidecar. The definition of what the index means. */
export async function rebuildIndex(jsonlPath: string, runId: string): Promise<IndexBuild> {
  return buildIndex(jsonlPath, runId);
}

export function isCaptured(index: ResumeIndex, evaluationId: string, stage: Stage): boolean {
  return index.entries[resumeKey(evaluationId, stage)]?.ok === true;
}
