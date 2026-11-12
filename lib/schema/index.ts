/**
 * Runtime validation, versioning and canonical hashing of the capture record (§4).
 *
 * The entry points almost every caller wants:
 *   - `parseRecord(unknown)`      -> Result<CanonicalRecord>, validated and migrated forward
 *   - `checkRecordIntegrity(rec)` -> Issue[], the hashes the record claims about itself
 *   - `contentHash(value)`        -> a key-order-independent sha-256
 *
 * The combinators are exported too, because the parser, the validity checker and the partner
 * ingest each need to validate a shape of their own, and a second hand-rolled validator in this
 * repo would be one too many.
 */
export {
  arrayOf,
  boolean,
  enumOf,
  formatIssues,
  type Infer,
  type Issue,
  issue,
  literal,
  nullable,
  number,
  object,
  parseOrThrow,
  refine,
  type Result,
  type Shape,
  string,
  unknownValue,
  type Validator,
} from "./validate";

export { canonicalJson, contentHash, RECORD_HASH_FIELD, recordContentHash } from "./canonical";

export {
  type CanonicalRecord,
  canonicalRecordSchema,
  checkRecordIntegrity,
  detectSchemaVersion,
  LATEST_SCHEMA_VERSION,
  type Migration,
  MIGRATIONS,
  migrateV1ToV2,
  parseRecord,
  type RecordV1,
  type RecordV2,
  recordV1Schema,
  recordV2Schema,
  responseIdFor,
  type SchemaVersion,
  stampRecordHash,
} from "./record";
