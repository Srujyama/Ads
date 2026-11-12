import { existsSync, statSync } from "node:fs";
import { runPaths } from "./paths";
import { scanRun, type ScanProblem } from "./scan";
import { readManifest } from "./writer";
import type { RunManifest } from "./types";

/**
 * "CAN YOU PROVE THIS FILE WAS NOT EDITED?"
 *
 * This is the question the whole company rests on, so the answer has to be a report rather than a
 * boolean. `ok` is what a release gate reads; `problems` is what a person reads when it is false,
 * and it localises the damage to a byte offset and a sequence number.
 *
 * Three independent things are checked, because each one catches a failure the others miss:
 *
 *   1. Per-record digest     — an edited record no longer hashes to its stored sha.
 *   2. Chain continuity      — a removed or reordered record in the MIDDLE breaks every later link.
 *   3. Manifest head present  — a removed TAIL chains perfectly; only the head kept in a second
 *                              file notices that the record it names is gone.
 *
 * What this does NOT claim: it is not a defence against an adversary who can rewrite the manifest
 * and re-chain the file. That needs a signature or an external witness (a published head, a second
 * machine), and both are worth doing before any of this is evidence in a dispute. What it does
 * defend against is every accident and casual edit — the ones that actually corrupt a dataset.
 */

export type IntegrityProblem = ScanProblem | { kind: "manifest"; offset: number; seq: number | null; detail: string };

export type IntegrityReport = {
  runId: string;
  exists: boolean;
  /** True when nothing at all was found wrong. A run with legacy unchained records is never ok. */
  ok: boolean;
  records: number;
  legacyRecords: number;
  okCaptures: number;
  failedCaptures: number;
  bytes: number;
  headChain: string;
  headSeq: number;
  /** Was the chain head recorded in the manifest actually reached while scanning? */
  manifestHeadReached: boolean;
  manifest: RunManifest | null;
  problems: IntegrityProblem[];
};

export async function verifyRun(
  runId: string,
  options: { dataDir?: string } = {},
): Promise<IntegrityReport> {
  const paths = runPaths(runId, options.dataDir);
  const manifest = readManifest(paths.manifest);
  const exists = existsSync(paths.jsonl);

  const report: IntegrityReport = {
    runId,
    exists,
    ok: false,
    records: 0,
    legacyRecords: 0,
    okCaptures: 0,
    failedCaptures: 0,
    bytes: exists ? statSync(paths.jsonl).size : 0,
    headChain: "",
    headSeq: -1,
    manifestHeadReached: false,
    manifest,
    problems: [],
  };

  if (!exists) {
    if (manifest && manifest.counts.records > 0) {
      report.problems.push({
        kind: "manifest",
        offset: 0,
        seq: null,
        detail: `manifest claims ${manifest.counts.records} records but the JSONL is missing`,
      });
    }
    report.ok = report.problems.length === 0;
    return report;
  }

  const manifestHead = manifest?.head.chain ?? null;

  for await (const event of scanRun(paths.jsonl, runId)) {
    if (event.type === "skip") continue;
    if (event.type === "problem") {
      report.problems.push(event.problem);
      continue;
    }
    const { capture } = event;
    report.records += 1;
    if (capture.legacy) report.legacyRecords += 1;
    if (capture.record.errorClass === null) report.okCaptures += 1;
    else report.failedCaptures += 1;
    if (!capture.legacy) {
      report.headChain = capture.chain;
      report.headSeq = capture.seq;
      /* Reached ANYWHERE in the scan, not only at the end: a manifest that is merely stale (the
         process died between appending a record and flushing, which is a normal crash) names a head
         that the file still contains and then continues past it. A manifest head that appears
         nowhere means the record that produced it is gone. Those are different events and the
         report must not conflate them — one is a Tuesday, the other is a compromised dataset. */
      if (manifestHead && capture.chain === manifestHead) report.manifestHeadReached = true;
    }
  }

  if (manifest) {
    const genesisHead = report.records === 0 && manifest.counts.records === 0;
    if (!genesisHead && manifestHead && !report.manifestHeadReached) {
      report.problems.push({
        kind: "manifest",
        offset: report.bytes,
        seq: manifest.head.seq,
        detail:
          `manifest head ${manifestHead.slice(0, 12)} (seq ${manifest.head.seq}) never appears in the file — ` +
          `records at or after it were removed`,
      });
    }
    if (report.records < manifest.counts.records) {
      report.problems.push({
        kind: "manifest",
        offset: report.bytes,
        seq: null,
        detail: `manifest counted ${manifest.counts.records} records, the file holds ${report.records}`,
      });
    }
    if (report.bytes < manifest.head.bytes) {
      report.problems.push({
        kind: "manifest",
        offset: report.bytes,
        seq: null,
        detail: `file is ${manifest.head.bytes - report.bytes} bytes shorter than the manifest head`,
      });
    }
  } else if (report.records > 0) {
    report.problems.push({
      kind: "manifest",
      offset: 0,
      seq: null,
      detail: "no manifest: the chain head has no second witness, so a removed tail is undetectable",
    });
  }

  report.ok = report.problems.length === 0;
  return report;
}

/** One-line summary for a CLI or a gate log. */
export function describeReport(report: IntegrityReport): string {
  if (!report.exists) return `${report.runId}: no capture file`;
  const head = report.headChain ? report.headChain.slice(0, 12) : "none";
  const verdict = report.ok ? "INTACT" : `${report.problems.length} PROBLEM(S)`;
  return (
    `${report.runId}: ${verdict} — ${report.records} records ` +
    `(${report.okCaptures} ok, ${report.failedCaptures} failed, ${report.legacyRecords} unchained), head ${head}`
  );
}
