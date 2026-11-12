import { canonicalJson, sha256 } from "./hash";
import { iterateLines } from "./lines";
import {
  CHAIN_GENESIS_DOMAIN,
  STORE_FORMAT_VERSION,
  type CaptureEnvelope,
  type RawRecord,
  type StoredCapture,
} from "./types";

/**
 * READING A RUN, ONE LINE AT A TIME, WITHOUT TRUSTING IT.
 *
 * Every consumer of the store — resume, query, verify — goes through this scanner, so there is
 * exactly one place that decides what a valid record is. A second, laxer parser somewhere else
 * would be a hole in the audit trail: the verifier would pass on a file the reader silently
 * repaired, or the reader would surface a record the verifier rejected.
 */

export type ScanProblemKind =
  | "unparsable_line"
  | "not_an_envelope"
  | "unsupported_version"
  | "record_hash_mismatch"
  | "chain_break"
  | "seq_gap"
  | "unchained_record"
  | "truncated_tail";

export type ScanProblem = {
  kind: ScanProblemKind;
  offset: number;
  /** Sequence the line claimed, when it claimed one. */
  seq: number | null;
  detail: string;
};

export type ScanEvent = (
  | { type: "record"; capture: StoredCapture }
  | { type: "problem"; problem: ScanProblem }
  /**
   * A line that is neither: today only a blank one. It still has to be an EVENT rather than a
   * silent `continue`, because the resume index tracks how far it has read in bytes — a line
   * skipped without advancing the cursor puts every later offset out by its length, and the next
   * resume re-reads and re-counts records it has already indexed.
   */
  | { type: "skip" }
) & {
  /**
   * Byte offset immediately after the line this event came from — a line boundary, always safe to
   * resume a scan at. For a truncated tail it is the offset of the FRAGMENT, i.e. the last durable
   * boundary, which is both where the index stops and where the writer truncates back to.
   */
  nextOffset: number;
};

export type ScanOptions = {
  /** Byte offset to resume from. Must be a line boundary — the index only ever stores boundaries. */
  startOffset?: number;
  /** Sequence the first record at `startOffset` should carry. */
  startSeq?: number;
  /** Chain value immediately before `startOffset`. Omitted means "start from genesis". */
  startChain?: string;
};

/** Legacy (unchained) records have no position in the chain, and this is how they say so. */
export const NO_SEQ = -1;

/**
 * The chain binds POSITION as well as content. Hashing only the record digest would let two
 * records be swapped without breaking anything, and order is part of the claim an append-only log
 * makes — "this was written after that" is half of what the file is for.
 */
export function chainGenesis(runId: string): string {
  return sha256(`${CHAIN_GENESIS_DOMAIN}\u0000${runId}`);
}

export function chainNext(previous: string, seq: number, recordSha: string): string {
  return sha256(`${previous}|${seq}|${recordSha}`);
}

export function recordSha(record: RawRecord): string {
  return sha256(canonicalJson(record));
}

type DecodedLine =
  | { kind: "envelope"; envelope: CaptureEnvelope }
  | { kind: "legacy"; record: RawRecord }
  | { kind: "invalid"; problem: ScanProblemKind; detail: string };

/**
 * Bare `RawRecord` lines exist: `scripts/run-wave.mts` wrote them before this store did. They are
 * readable so no capture is stranded, but they are NOT chained, and `verifyRun` reports every one.
 * That is the honest position — an unchained line is indistinguishable from one a tamperer added,
 * so the store refuses to launder it into evidence just because the shape is right.
 */
export function decodeLine(text: string): DecodedLine {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return { kind: "invalid", problem: "unparsable_line", detail: String(error) };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { kind: "invalid", problem: "not_an_envelope", detail: "line is not a JSON object" };
  }

  const candidate = parsed as Partial<CaptureEnvelope> & Partial<RawRecord>;
  const looksEnveloped =
    typeof candidate.v === "number" && typeof candidate.sha === "string" && candidate.rec != null;

  if (!looksEnveloped) {
    if (typeof candidate.evaluationId === "string" && typeof candidate.stage === "string") {
      return { kind: "legacy", record: parsed as RawRecord };
    }
    return { kind: "invalid", problem: "not_an_envelope", detail: "neither an envelope nor a raw record" };
  }

  if (candidate.v !== STORE_FORMAT_VERSION) {
    return {
      kind: "invalid",
      problem: "unsupported_version",
      detail: `store format v${String(candidate.v)}, this build reads v${STORE_FORMAT_VERSION}`,
    };
  }
  if (
    typeof candidate.seq !== "number" ||
    typeof candidate.chain !== "string" ||
    typeof candidate.at !== "string"
  ) {
    return { kind: "invalid", problem: "not_an_envelope", detail: "envelope is missing seq/chain/at" };
  }

  return { kind: "envelope", envelope: parsed as CaptureEnvelope };
}

/**
 * Stream a run file, emitting one event per line.
 *
 * Problems do not stop the scan. A single corrupted line in the middle of a wave should cost that
 * line, not the other 900 captures — the store's job is to say precisely what is wrong and keep
 * going, and it is the caller (a release gate, say) that decides a run with a chain break cannot be
 * published. The one thing that never happens is a bad line being yielded as a record.
 */
export async function* scanRun(
  path: string,
  runId: string,
  options: ScanOptions = {},
): AsyncGenerator<ScanEvent> {
  let expectedSeq = options.startSeq ?? 0;
  let chain = options.startChain ?? chainGenesis(runId);

  for await (const line of iterateLines(path, options.startOffset ?? 0)) {
    if (!line.terminated) {
      /* No newline: the writer died between writing the bytes and flushing the terminator, so these
         bytes are not a durable record. Reporting rather than parsing is the whole point — half a
         JSON object that happens to parse is a half-record, and a half-record is a fabrication. */
      yield {
        type: "problem",
        nextOffset: line.offset,
        problem: {
          kind: "truncated_tail",
          offset: line.offset,
          seq: null,
          detail: `${line.byteLength} unterminated bytes at end of file`,
        },
      };
      return;
    }

    const nextOffset = line.offset + line.byteLength;

    if (line.text.trim().length === 0) {
      yield { type: "skip", nextOffset };
      continue;
    }

    const decoded = decodeLine(line.text);

    if (decoded.kind === "invalid") {
      yield {
        type: "problem",
        nextOffset,
        problem: { kind: decoded.problem, offset: line.offset, seq: null, detail: decoded.detail },
      };
      continue;
    }

    if (decoded.kind === "legacy") {
      yield {
        type: "problem",
        nextOffset,
        problem: {
          kind: "unchained_record",
          offset: line.offset,
          seq: null,
          detail: `${decoded.record.evaluationId}:${decoded.record.stage} predates the capture store`,
        },
      };
      yield {
        type: "record",
        nextOffset,
        capture: {
          seq: NO_SEQ,
          sha: recordSha(decoded.record),
          chain: "",
          storedAt: decoded.record.capturedAt,
          offset: line.offset,
          legacy: true,
          record: decoded.record,
        },
      };
      continue;
    }

    const envelope = decoded.envelope;
    const actualSha = recordSha(envelope.rec);

    if (actualSha !== envelope.sha) {
      /* The record was edited in place. Its own digest disagrees, and so will every chain link
         after it — reporting both is not noise, it localises the edit to this exact line. */
      yield {
        type: "problem",
        nextOffset,
        problem: {
          kind: "record_hash_mismatch",
          offset: line.offset,
          seq: envelope.seq,
          detail: `stored sha ${envelope.sha.slice(0, 12)}, content hashes to ${actualSha.slice(0, 12)}`,
        },
      };
    }

    if (envelope.seq !== expectedSeq) {
      yield {
        type: "problem",
        nextOffset,
        problem: {
          kind: "seq_gap",
          offset: line.offset,
          seq: envelope.seq,
          detail: `expected seq ${expectedSeq}, found ${envelope.seq}`,
        },
      };
    }

    const expectedChain = chainNext(chain, envelope.seq, envelope.sha);
    if (expectedChain !== envelope.chain) {
      yield {
        type: "problem",
        nextOffset,
        problem: {
          kind: "chain_break",
          offset: line.offset,
          seq: envelope.seq,
          detail: `chain ${envelope.chain.slice(0, 12)} does not follow ${chain.slice(0, 12)}`,
        },
      };
    }

    /* Continue from the chain the FILE claims, not the one we computed. Otherwise one broken link
       makes every later record look broken too, and the report says "the file is destroyed" when
       the truth is "line 412 was edited". */
    chain = envelope.chain;
    expectedSeq = envelope.seq + 1;

    yield {
      type: "record",
      nextOffset,
      capture: {
        seq: envelope.seq,
        sha: envelope.sha,
        chain: envelope.chain,
        storedAt: envelope.at,
        offset: line.offset,
        legacy: false,
        record: envelope.rec,
      },
    };
  }
}

/** Just the records, for callers that do not care why a line was rejected. */
export async function* readRun(
  path: string,
  runId: string,
  options: ScanOptions = {},
): AsyncGenerator<StoredCapture> {
  for await (const event of scanRun(path, runId, options)) {
    if (event.type === "record") yield event.capture;
  }
}
