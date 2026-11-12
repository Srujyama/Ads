import { Rng, hashSeed } from "../corpus/rng";
import { PROMPT_TEMPLATE_VERSION, RUNNER_VERSION, type RawRecord, type Stage } from "../runner/types";
import { sha256 } from "./hash";

/**
 * A capture record for tests, built the way the corpus is built: every varying field is derived
 * from the record's own identity through `Rng`, never from the clock or `Math.random`. Two calls
 * with the same identity produce byte-identical records, which is the only way a test can assert
 * that a hash chain is stable — a fixture with a timestamp in it would make the chain differ on
 * every run and the integrity tests would have to stop checking the thing they exist to check.
 *
 * Exported rather than kept inside a test file because the parser, the entity resolver and the
 * metrics path all need capture records to test against, and they should not each invent a
 * different idea of what one looks like.
 */
export function makeRecord(overrides: Partial<RawRecord> = {}): RawRecord {
  const runId = overrides.runId ?? "run-test";
  const categoryId = overrides.categoryId ?? "running-shoes";
  const scenarioId = overrides.scenarioId ?? "sc-001";
  const repeat = overrides.repeat ?? 1;
  const stage: Stage = overrides.stage ?? "consideration";
  const evaluationId = overrides.evaluationId ?? `${runId}:${scenarioId}:r${repeat}`;

  const rng = new Rng(hashSeed(`${evaluationId}:${stage}`));
  const prompt = overrides.prompt ?? `Which running shoe should I buy? (${scenarioId})`;
  const responseText =
    overrides.responseText ??
    `Consider the Brooks Ghost 16 and the Hoka Clifton 9. Option ${rng.int(1, 9)} fits best.`;

  const base: RawRecord = {
    benchmarkId: overrides.benchmarkId ?? "bench-test",
    runId,
    categoryId,
    scenarioId,
    repeat,
    evaluationId,
    stage,
    platform: overrides.platform ?? "perplexity",
    modelRequested: overrides.modelRequested ?? "sonar-pro",
    modelReported: overrides.modelReported ?? "sonar-pro",
    surface: overrides.surface ?? "api",
    locale: overrides.locale ?? "en-US",
    capturedAt: overrides.capturedAt ?? "2026-09-24T12:00:00.000Z",
    promptTemplateVersion: overrides.promptTemplateVersion ?? PROMPT_TEMPLATE_VERSION,
    prompt,
    promptSha256: overrides.promptSha256 ?? sha256(prompt),
    priorTurns: overrides.priorTurns ?? [],
    responseText,
    responseSha256: overrides.responseSha256 ?? sha256(responseText),
    citations: overrides.citations ?? ["https://example.test/review"],
    raw: overrides.raw ?? { model: "sonar-pro", usage: { tokens: rng.int(200, 900) } },
    latencyMs: overrides.latencyMs ?? rng.int(400, 4000),
    attempts: overrides.attempts ?? 1,
    errorClass: overrides.errorClass ?? null,
    errorDetail: overrides.errorDetail ?? null,
    runnerVersion: overrides.runnerVersion ?? RUNNER_VERSION,
  };

  return { ...base, ...overrides };
}
