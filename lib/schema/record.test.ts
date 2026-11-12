import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { RawRecord } from "../runner/types";
import { recordContentHash } from "./canonical";
import {
  type CanonicalRecord,
  checkRecordIntegrity,
  detectSchemaVersion,
  LATEST_SCHEMA_VERSION,
  MIGRATIONS,
  migrateV1ToV2,
  parseRecord,
  recordV1Schema,
  responseIdFor,
  stampRecordHash,
} from "./record";
import { formatIssues } from "./validate";

const sha = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

const PROMPT = "I run 30 miles a week and need a daily trainer under $160. What should I buy?";
const RESPONSE = "Consider the Brooks Ghost 16, the Nike Pegasus 41, and the Asics Novablast 5.";

/** A v1 record exactly as `scripts/run-wave.mts` writes one, with real digests. */
function v1(overrides: Partial<RawRecord> = {}): RawRecord {
  return {
    benchmarkId: "sonar-2026-09-24",
    runId: "sonar-2026-09-24",
    categoryId: "running-shoes",
    scenarioId: "rs-daily-trainer-01",
    repeat: 1,
    evaluationId: "sonar-2026-09-24:rs-daily-trainer-01:r1",
    stage: "consideration",
    platform: "perplexity",
    modelRequested: "sonar-pro",
    modelReported: "sonar-pro",
    surface: "api",
    locale: "en-US",
    capturedAt: "2026-09-24T14:03:11.412Z",
    promptTemplateVersion: "pt-0.1",
    prompt: PROMPT,
    promptSha256: sha(PROMPT),
    priorTurns: [],
    responseText: RESPONSE,
    responseSha256: sha(RESPONSE),
    citations: ["https://example.com/a", "https://example.com/b"],
    raw: { id: "req_01HXYZ", model: "sonar-pro", usage: { total_tokens: 812 } },
    latencyMs: 4211,
    attempts: 1,
    errorClass: null,
    errorDetail: null,
    runnerVersion: "capture-0.1",
    ...overrides,
  };
}

const issuesOf = (value: unknown): string[] => {
  const result = parseRecord(value);
  return result.ok ? [] : result.issues.map((entry) => `${entry.path}: ${entry.message}`);
};

describe("v1 validation", () => {
  it("accepts a record the runner actually writes", () => {
    const result = recordV1Schema.parse(v1());
    expect(result.ok, result.ok ? "" : formatIssues(result.issues)).toBe(true);
  });

  it("accepts a failed capture, which has no response and no reported model", () => {
    const failed = v1({
      modelReported: null,
      responseText: "",
      responseSha256: sha(""),
      citations: [],
      raw: null,
      errorClass: "rate_limit",
      errorDetail: "429 after 4 attempts",
      attempts: 4,
    });
    expect(recordV1Schema.parse(failed).ok).toBe(true);
  });
});

describe("malformed records name the field and the problem", () => {
  it("reports a missing field", () => {
    const record: Record<string, unknown> = { ...v1() };
    delete record.evaluationId;
    expect(issuesOf(record)).toContain("$.evaluationId: required field is missing (schema v1)");
  });

  it("reports a wrong type", () => {
    expect(issuesOf({ ...v1(), latencyMs: "4211" })).toContain("$.latencyMs: expected number, got string (schema v1)");
  });

  it("reports a digest that is not a digest", () => {
    expect(issuesOf({ ...v1(), responseSha256: "abc" })).toContain(
      "$.responseSha256: expected a lowercase 64-character sha-256 hex digest (schema v1)",
    );
    /* Uppercase hex is the same bytes but not the same string, and hashes are compared as strings. */
    expect(issuesOf({ ...v1(), responseSha256: sha(RESPONSE).toUpperCase() })).toHaveLength(1);
  });

  it("rejects a timestamp that is not a real UTC instant", () => {
    expect(issuesOf({ ...v1(), capturedAt: "2026-09-24T14:03:11+02:00" })).toContain(
      "$.capturedAt: expected an ISO 8601 UTC instant ending in Z (schema v1)",
    );
    expect(issuesOf({ ...v1(), capturedAt: "2026-09-24" })).toHaveLength(1);
    /* Shape-valid, calendar-invalid: the regex passes and the date does not exist. */
    expect(issuesOf({ ...v1(), capturedAt: "2026-02-30T00:00:00Z" })).toContain(
      "$.capturedAt: expected a real calendar instant (schema v1)",
    );
  });

  it("rejects a zero repeat, which would be an off-by-one against every §6 join", () => {
    expect(issuesOf({ ...v1(), repeat: 0 })).toContain("$.repeat: expected >= 1, got 0 (schema v1)");
  });

  it("rejects an unknown stage and an unknown error class", () => {
    expect(issuesOf({ ...v1(), stage: "followup" })).toHaveLength(1);
    expect(issuesOf({ ...v1(), errorClass: "teapot" })).toHaveLength(1);
  });

  it("rejects a malformed prior turn by its index", () => {
    const record = v1({ priorTurns: [{ role: "user", content: "hi" }] });
    const broken = { ...record, priorTurns: [{ role: "user", content: "hi" }, { role: "system", content: "x" }] };
    expect(issuesOf(broken)).toContain(
      '$.priorTurns[1].role: expected one of "user", "assistant", got "system" (schema v1)',
    );
  });

  it("rejects an unknown field rather than dropping it", () => {
    expect(issuesOf({ ...v1(), extractionVersion: "x-0.1" })[0]).toMatch(/^\$\.extractionVersion: unknown field/);
  });

  it("rejects things that are not records at all", () => {
    expect(issuesOf(null)).toEqual(["$: expected a record object, got null"]);
    expect(issuesOf([v1()])).toEqual(["$: expected a record object, got array"]);
    expect(issuesOf("{}")).toEqual(["$: expected a record object, got string"]);
  });

  it("collects every problem at once instead of stopping at the first", () => {
    const issues = issuesOf({ ...v1(), latencyMs: "x", attempts: 0, locale: "" });
    expect(issues).toHaveLength(3);
  });
});

describe("schema versions", () => {
  it("treats a record without the field as v1, because none was ever written with it", () => {
    expect(detectSchemaVersion(v1())).toEqual({ ok: true, value: 1 });
    expect(detectSchemaVersion({ ...v1(), schemaVersion: 2 })).toEqual({ ok: true, value: 2 });
  });

  it("refuses a record from the future rather than reading it partially", () => {
    const result = detectSchemaVersion({ schemaVersion: LATEST_SCHEMA_VERSION + 1 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toMatch(/upgrade rather than reading it partially/);
  });

  it("refuses a non-integer version", () => {
    expect(detectSchemaVersion({ schemaVersion: "2" }).ok).toBe(false);
    expect(detectSchemaVersion({ schemaVersion: 1.5 }).ok).toBe(false);
  });

  it("has a migration for every gap in the chain", () => {
    for (let version = 1; version < LATEST_SCHEMA_VERSION; version += 1) {
      expect(MIGRATIONS.some((migration) => migration.from === version)).toBe(true);
    }
  });
});

describe("v1 -> v2 migration", () => {
  it("adds the §4 fields the capture shape was missing and keeps everything else byte-identical", () => {
    const original = v1();
    const migrated = migrateV1ToV2(original);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.responseId).toBe("sonar-2026-09-24:rs-daily-trainer-01:r1:consideration");
    expect(migrated.providerRequestId).toBe("req_01HXYZ");
    expect(migrated.recordSha256).toMatch(/^[0-9a-f]{64}$/);
    /* The original record is untouched: §4 raw artifacts are append-only, so a migration produces a
       new in-memory value and never edits the thing on disk. */
    expect(original).toEqual(v1());
    for (const [key, value] of Object.entries(original)) {
      expect(migrated[key as keyof CanonicalRecord]).toEqual(value);
    }
  });

  it("reads the provider request id only from an envelope that has one", () => {
    expect(migrateV1ToV2(v1({ raw: null })).providerRequestId).toBeNull();
    expect(migrateV1ToV2(v1({ raw: { model: "sonar-pro" } })).providerRequestId).toBeNull();
    expect(migrateV1ToV2(v1({ raw: { id: 1234 } })).providerRequestId).toBeNull();
    expect(migrateV1ToV2(v1({ raw: { id: "" } })).providerRequestId).toBeNull();
    expect(migrateV1ToV2(v1({ raw: [{ id: "x" }] })).providerRequestId).toBeNull();
  });

  it("is deterministic, and independent of the key order of the input", () => {
    const original = v1();
    const shuffled = Object.fromEntries(Object.entries(original).reverse()) as unknown as RawRecord;
    expect(migrateV1ToV2(original).recordSha256).toBe(migrateV1ToV2(original).recordSha256);
    expect(migrateV1ToV2(shuffled).recordSha256).toBe(migrateV1ToV2(original).recordSha256);
  });

  it("gives a stage-B record of the same evaluation a different response id and hash", () => {
    const stageB = v1({ stage: "decision", prompt: "Choose one.", promptSha256: sha("Choose one.") });
    expect(responseIdFor(stageB)).toBe("sonar-2026-09-24:rs-daily-trainer-01:r1:decision");
    expect(migrateV1ToV2(stageB).recordSha256).not.toBe(migrateV1ToV2(v1()).recordSha256);
  });
});

describe("parseRecord", () => {
  it("migrates a v1 record forward on read", () => {
    const result = parseRecord(v1());
    expect(result.ok, result.ok ? "" : formatIssues(result.issues)).toBe(true);
    if (result.ok) {
      expect(result.value.schemaVersion).toBe(2);
      expect(checkRecordIntegrity(result.value)).toEqual([]);
    }
  });

  it("reads a v2 record unchanged — parsing an already-current record is a no-op", () => {
    const migrated = migrateV1ToV2(v1());
    const result = parseRecord(migrated);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(migrated);
  });

  it("is idempotent: parse(parse(x)) is parse(x)", () => {
    const once = parseRecord(v1());
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    const twice = parseRecord(once.value);
    expect(twice.ok).toBe(true);
    if (twice.ok) expect(twice.value).toEqual(once.value);
  });

  it("survives the JSONL round trip the runner actually writes", () => {
    const line = JSON.stringify(v1());
    const result = parseRecord(JSON.parse(line));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.recordSha256).toBe(migrateV1ToV2(v1()).recordSha256);
  });

  it("rejects a v2 record whose v2-only fields are malformed", () => {
    const migrated = migrateV1ToV2(v1());
    const issues = issuesOf({ ...migrated, providerRequestId: 7 });
    expect(issues).toEqual(["$.providerRequestId: expected string, got number (schema v2)"]);
  });
});

describe("integrity is checked apart from shape", () => {
  it("passes a record whose hashes describe it", () => {
    const migrated = migrateV1ToV2(v1());
    expect(checkRecordIntegrity(migrated)).toEqual([]);
  });

  it("catches a response edited after capture, which still parses cleanly", () => {
    const migrated = migrateV1ToV2(v1());
    const tampered: CanonicalRecord = { ...migrated, responseText: `${RESPONSE} And the Hoka Clifton 10.` };
    /* The point of the split: the shape is perfect and the record is lying about itself. */
    expect(parseRecord(tampered).ok).toBe(true);
    const found = checkRecordIntegrity(tampered).map((entry) => entry.path);
    expect(found).toContain("$.responseSha256");
    expect(found).toContain("$.recordSha256");
  });

  it("catches a prompt/hash mismatch", () => {
    const migrated = migrateV1ToV2(v1());
    const tampered = stampRecordHash({ ...migrated, prompt: "a different question" });
    expect(checkRecordIntegrity(tampered).map((entry) => entry.path)).toEqual(["$.promptSha256"]);
  });

  it("catches a record hash that was not recomputed after an edit", () => {
    const migrated = migrateV1ToV2(v1());
    const tampered: CanonicalRecord = { ...migrated, latencyMs: 1 };
    expect(checkRecordIntegrity(tampered).map((entry) => entry.path)).toEqual(["$.recordSha256"]);
  });

  it("stampRecordHash agrees with the canonical hash of the body", () => {
    const migrated = migrateV1ToV2(v1());
    const body: Record<string, unknown> = { ...migrated };
    delete body.recordSha256;
    const stamped = stampRecordHash(body as unknown as Omit<CanonicalRecord, "recordSha256">);
    expect(stamped.recordSha256).toBe(recordContentHash(body));
    expect(stamped).toEqual(migrated);
  });
});
