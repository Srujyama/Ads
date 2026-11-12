/**
 * The append-only capture store — docs/02-evaluation-standard.md §4.
 *
 *   const store = await openCaptureStore(runId, { manifest: { categoryId, platform, model } });
 *   if (!store.has(evaluationId, stage)) store.append(record);
 *   store.close();
 *
 *   for await (const capture of queryCaptures({ filter: { stages: ["decision"], okOnly: true } })) …
 *   const report = await verifyRun(runId);   // report.ok gates publication
 */
export { canonicalJson, sha256 } from "./hash";
export { makeRecord } from "./fixtures";
export { makeTempDataDir, steppedClock } from "./testing";
export { iterateLines, type RawLine } from "./lines";
export { RunLockedError, acquireRunLock, type LockInfo } from "./lock";
export { DEFAULT_DATA_DIR, assertRunId, rawDirFor, runPaths, type RunPaths } from "./paths";
export {
  RESUME_INDEX_VERSION,
  buildIndex,
  emptyIndex,
  isCaptured,
  loadIndex,
  rebuildIndex,
  writeIndex,
  type IndexBuild,
} from "./resume";
export {
  NO_SEQ,
  chainGenesis,
  chainNext,
  decodeLine,
  readRun,
  recordSha,
  scanRun,
  type ScanEvent,
  type ScanOptions,
  type ScanProblem,
  type ScanProblemKind,
} from "./scan";
export {
  CHAIN_GENESIS_DOMAIN,
  STORE_FORMAT_VERSION,
  resumeKey,
  type CaptureEnvelope,
  type ResumeEntry,
  type ResumeIndex,
  type RunManifest,
  type StoredCapture,
} from "./types";
export {
  CaptureStore,
  openCaptureStore,
  readManifest,
  withCaptureStore,
  type AppendResult,
  type ManifestSeed,
  type OpenReport,
  type OpenStoreOptions,
} from "./writer";
export {
  collect,
  listRuns,
  matchesFilter,
  queryCaptures,
  type CaptureFilter,
  type QueryOptions,
  type RunSummary,
} from "./query";
export { describeReport, verifyRun, type IntegrityProblem, type IntegrityReport } from "./verify";
