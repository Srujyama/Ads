import { createHash } from "node:crypto";
import type { RawRecord } from "../runner/types";
import { recordContentHash } from "./canonical";
import {
  arrayOf,
  enumOf,
  type Issue,
  issue,
  literal,
  nullable,
  number,
  object,
  refine,
  type Result,
  string,
  unknownValue,
  type Validator,
} from "./validate";

/**
 * THE CANONICAL RECORD AT RUNTIME — docs/02-evaluation-standard.md §4.
 *
 * `lib/runner/types.ts` describes the capture record as a TypeScript type, which exists only while
 * the compiler is running. The moment a record is read back off disk, pulled out of a partner's
 * upload, or re-read a year later by a re-extraction, it is `unknown`. Everything downstream — the
 * parser, entity resolution, validity checking, the metrics path — is entitled to assume the shape
 * it was handed is real, and this module is the one place that earns that assumption.
 *
 * VERSIONING. §4 makes raw artifacts append-only and says corrections create a NEW extraction
 * version preserving the original. The shape of the record is under the same obligation: we do not
 * get to rewrite last month's captures to match this month's fields. So old records stay valid
 * forever and are migrated FORWARD on read, deterministically, by an explicit chain. A v1 file on
 * disk stays a v1 file; only the in-memory value moves to v2.
 */

export type SchemaVersion = 1 | 2;
export const LATEST_SCHEMA_VERSION: SchemaVersion = 2;

const HEX_SHA256 = /^[0-9a-f]{64}$/;
/* Seconds are required and the zone must be Z. §4 timestamps are compared across providers and
   across machines; a local-offset timestamp sorts correctly but reads wrong in every audit. */
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;

const sha256Hex = () =>
  string({ pattern: HEX_SHA256, patternName: "a lowercase 64-character sha-256 hex digest" });

/** Shape first, then "is it a date that exists" — `2026-02-30T00:00:00Z` matches the regex. */
const utcInstant = () =>
  refine(
    string({ pattern: UTC_INSTANT, patternName: "an ISO 8601 UTC instant ending in Z" }),
    (value) => {
      const parsed = new Date(value);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 19) === value.slice(0, 19);
    },
    "expected a real calendar instant",
  );

const nonEmpty = () => string({ minLength: 1 });

const turn = object({
  role: enumOf(["user", "assistant"] as const),
  content: string(),
});

const errorClass = enumOf([
  "rate_limit",
  "timeout",
  "server",
  "auth",
  "bad_request",
  "network",
  "unknown",
] as const);

/* ---- v1: the shape `lib/runner/types.ts` has been writing since the first wave ------------- */

const v1Fields = {
  benchmarkId: nonEmpty(),
  runId: nonEmpty(),
  categoryId: nonEmpty(),
  scenarioId: nonEmpty(),
  /* §6 repeats are 1-indexed observations, never averaged upstream; a 0 means a writer counted
     from zero and every repeat-keyed join downstream would be off by one. */
  repeat: number({ integer: true, min: 1 }),
  evaluationId: nonEmpty(),
  stage: enumOf(["consideration", "decision"] as const),

  platform: nonEmpty(),
  modelRequested: nonEmpty(),
  /* Null is a finding (the provider did not say), so it is allowed; "" is a writer bug. */
  modelReported: nullable(nonEmpty()),
  surface: nonEmpty(),
  locale: nonEmpty(),
  capturedAt: utcInstant(),

  promptTemplateVersion: nonEmpty(),
  prompt: nonEmpty(),
  promptSha256: sha256Hex(),
  priorTurns: arrayOf(turn),

  /* Empty on a failed call, which is why this one is not `nonEmpty`. */
  responseText: string(),
  responseSha256: sha256Hex(),
  citations: arrayOf(string()),
  raw: unknownValue(),

  latencyMs: number({ min: 0 }),
  attempts: number({ integer: true, min: 1 }),
  errorClass: nullable(errorClass),
  errorDetail: nullable(string()),
  runnerVersion: nonEmpty(),
} as const;

/**
 * Typed as `Validator<RawRecord>` on purpose: if someone adds a field to `RawRecord` and not here,
 * or changes a type, this line stops compiling. That is the only mechanism that keeps a runtime
 * schema and a compile-time type from silently drifting apart.
 */
export const recordV1Schema: Validator<RawRecord> = object(v1Fields);

export type RecordV1 = RawRecord;

/* ---- v2: the three §4 fields the first capture shape was missing --------------------------- */

/**
 * WHY v2 EXISTS. §4's required field list includes a response ID and a content hash of the
 * artifact, and an audit of a disputed capture needs the provider's own request id to raise with
 * the provider. v1 had none of the three. Rather than backfill v1 records in place — which §4
 * forbids, and which would break every hash already computed — v2 adds them and the migration
 * derives each one from data v1 already carried.
 */
const v2Fields = {
  schemaVersion: literal(2 as const),
  ...v1Fields,
  /** §4 "IDs: … response". Stable and unique: `(evaluationId, stage)` is what the runner's own
   *  resume logic already treats as the identity of a single captured response. */
  responseId: nonEmpty(),
  /** The provider's id for the call, when the envelope carried one. Null is honest, not missing. */
  providerRequestId: nullable(nonEmpty()),
  /** §4 content hash OF THE RECORD, over its canonical form excluding this field. */
  recordSha256: sha256Hex(),
} as const;

export const recordV2Schema: Validator<RecordV2> = object(v2Fields);

export type RecordV2 = RawRecord & {
  schemaVersion: 2;
  responseId: string;
  providerRequestId: string | null;
  recordSha256: string;
};

/** The current record type. Downstream code should name this, not the version number. */
export type CanonicalRecord = RecordV2;
export const canonicalRecordSchema = recordV2Schema;

const schemaFor: Record<SchemaVersion, Validator<RecordV1 | RecordV2>> = {
  1: recordV1Schema,
  2: recordV2Schema,
};

/* ---- migration ----------------------------------------------------------------------------- */

export type Migration = {
  from: SchemaVersion;
  to: SchemaVersion;
  /** One line for the changelog a reader needs when two records disagree about their fields. */
  note: string;
  /** Called only after the input has been validated at `from`, which is what makes it total. */
  migrate(record: RecordV1 | RecordV2): RecordV1 | RecordV2;
};

/**
 * Reads the provider's own request id out of the envelope we stored verbatim.
 *
 * Sonar speaks the OpenAI chat-completions shape, whose envelope carries a top-level string `id`.
 * We look for exactly that and nothing else: guessing at `request_id`, `requestId`, `x-request-id`
 * and friends across providers would make the field mean something different per platform, and a
 * field that means seven things is worse than a null. A provider whose id lives elsewhere gets an
 * explicit branch here when we add it.
 */
function providerRequestIdFrom(raw: unknown): string | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const id = (raw as Record<string, unknown>).id;
  return typeof id === "string" && id.length > 0 ? id : null;
}

/** Deterministic: same v1 record in, byte-identical v2 record out, on any machine, at any time. */
export function migrateV1ToV2(record: RecordV1): RecordV2 {
  const body = {
    schemaVersion: 2 as const,
    ...record,
    responseId: responseIdFor(record),
    providerRequestId: providerRequestIdFrom(record.raw),
  };
  return { ...body, recordSha256: recordContentHash(body) };
}

/** `(evaluationId, stage)` — the runner's own uniqueness key, promoted to a first-class id. */
export function responseIdFor(record: Pick<RawRecord, "evaluationId" | "stage">): string {
  return `${record.evaluationId}:${record.stage}`;
}

export const MIGRATIONS: readonly Migration[] = [
  {
    from: 1,
    to: 2,
    note: "adds schemaVersion, responseId, providerRequestId and recordSha256 (§4 required fields)",
    /* The cast is checked at runtime, not assumed: `parseRecord` validates against schemaFor[from]
       before any migration runs, and re-validates against schemaFor[to] after. */
    migrate: (record) => migrateV1ToV2(record as RecordV1),
  },
];

/**
 * Which schema a value claims to be. v1 predates the field, so its ABSENCE means 1 — the one
 * inference in this module, and it is safe because no other shape has ever been written to disk.
 */
export function detectSchemaVersion(value: unknown): Result<SchemaVersion> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return issue("$", `expected a record object, got ${value === null ? "null" : Array.isArray(value) ? "array" : typeof value}`);
  }
  const raw = (value as Record<string, unknown>).schemaVersion;
  if (raw === undefined) return { ok: true, value: 1 };
  if (typeof raw !== "number" || !Number.isInteger(raw)) {
    return issue("$.schemaVersion", `expected an integer schema version, got ${JSON.stringify(raw) ?? typeof raw}`);
  }
  if (raw > LATEST_SCHEMA_VERSION) {
    return issue(
      "$.schemaVersion",
      `record is schema v${raw} but this build understands up to v${LATEST_SCHEMA_VERSION}; upgrade rather than reading it partially`,
    );
  }
  if (!(raw in schemaFor)) {
    return issue("$.schemaVersion", `unknown schema version ${raw}`);
  }
  return { ok: true, value: raw as SchemaVersion };
}

/**
 * `unknown` in, canonical record out — validated at its own version, then migrated forward.
 *
 * The result is re-validated after every migration step. That looks redundant and is not: a
 * migration is code, code is wrong sometimes, and a silently malformed record entering the metrics
 * path is exactly the failure §4 exists to prevent. The cost is one extra validation pass per
 * record per version behind, which is nothing next to the network call that produced it.
 */
export function parseRecord(value: unknown): Result<CanonicalRecord> {
  const detected = detectSchemaVersion(value);
  if (!detected.ok) return detected;

  let version = detected.value;
  const first = schemaFor[version].parse(value);
  if (!first.ok) {
    return { ok: false, issues: first.issues.map((entry) => ({ ...entry, message: `${entry.message} (schema v${version})` })) };
  }

  let current: RecordV1 | RecordV2 = first.value;
  while (version < LATEST_SCHEMA_VERSION) {
    const step = MIGRATIONS.find((migration) => migration.from === version);
    if (!step) {
      return issue("$", `no migration from schema v${version} to v${LATEST_SCHEMA_VERSION}`);
    }
    current = step.migrate(current);
    version = step.to;
    const checked = schemaFor[version].parse(current);
    if (!checked.ok) {
      return {
        ok: false,
        issues: checked.issues.map((entry) => ({
          ...entry,
          message: `${entry.message} (produced by migration v${step.from}->v${step.to}, which is a bug in the migration, not in the input)`,
        })),
      };
    }
    current = checked.value;
  }

  return { ok: true, value: current as CanonicalRecord };
}

/* ---- integrity ------------------------------------------------------------------------------ */

function sha256Utf8(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/** Fills in `recordSha256` over everything else. The only supported way to make a v2 record. */
export function stampRecordHash(record: Omit<CanonicalRecord, "recordSha256">): CanonicalRecord {
  return { ...record, recordSha256: recordContentHash(record) };
}

/**
 * Integrity is checked SEPARATELY from shape, and deliberately so.
 *
 * A record with a wrong `responseSha256` is well-formed and untrustworthy: it parses, every field
 * has the right type, and the thing it claims about its own contents is false. That is a
 * quarantine-and-investigate finding, not a parse error, and conflating the two would let a caller
 * "fix" tampering by relaxing a validator.
 */
export function checkRecordIntegrity(record: CanonicalRecord): Issue[] {
  const issues: Issue[] = [];
  const promptDigest = sha256Utf8(record.prompt);
  if (promptDigest !== record.promptSha256) {
    issues.push({ path: "$.promptSha256", message: `does not match sha256(prompt); expected ${promptDigest}` });
  }
  const responseDigest = sha256Utf8(record.responseText);
  if (responseDigest !== record.responseSha256) {
    issues.push({ path: "$.responseSha256", message: `does not match sha256(responseText); expected ${responseDigest}` });
  }
  const recordDigest = recordContentHash(record);
  if (recordDigest !== record.recordSha256) {
    issues.push({ path: "$.recordSha256", message: `does not match the record's canonical content hash; expected ${recordDigest}` });
  }
  return issues;
}
