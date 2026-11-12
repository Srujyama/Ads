import { createHash } from "node:crypto";

/**
 * CANONICAL SERIALISATION — the thing the integrity claim rests on.
 *
 * docs/02-evaluation-standard.md §4 makes raw artifacts append-only and identifies them by content
 * hash. A hash is only an integrity claim if two byte-identical records hash the same no matter how
 * they travelled: `JSON.stringify` preserves *insertion order*, so a record round-tripped through a
 * database, a partner's serialiser, or an object spread that reorders keys would hash differently
 * while being the same record. That would let a real corruption hide behind a thousand false
 * mismatches. Hence: keys sorted, one unambiguous encoding, no exceptions.
 *
 * Choices, and what they cost:
 *  - Keys are sorted by UTF-16 code unit (`Array.prototype.sort` default). Not Unicode collation,
 *    which is locale-dependent and would make the hash depend on the machine. Our keys are ASCII
 *    identifiers so the two agree anyway; the code-unit rule is the one that stays true if they stop
 *    being ASCII.
 *  - Arrays keep their order, because in a record an array IS ordered data (`priorTurns` is a
 *    transcript, `citations` is the order the provider gave). Sorting them would destroy evidence.
 *  - `undefined`, functions, symbols and BigInt throw rather than being dropped. `JSON.stringify`
 *    silently deletes an `undefined` property, so `{a: 1, b: undefined}` and `{a: 1}` would hash
 *    identically — a field that vanished in transit would be invisible. Loud is correct here.
 *  - Non-finite numbers throw for the same reason (`JSON.stringify` writes them as `null`).
 *  - `-0` is normalised to `0`: they are indistinguishable after a JSON round trip, so treating
 *    them as different inputs would produce a mismatch that no reader could ever explain.
 */

function encode(value: unknown, path: string, out: string[]): void {
  if (value === null) {
    out.push("null");
    return;
  }
  switch (typeof value) {
    case "string":
      out.push(JSON.stringify(value));
      return;
    case "boolean":
      out.push(value ? "true" : "false");
      return;
    case "number":
      if (!Number.isFinite(value)) {
        throw new TypeError(`canonicalJson: non-finite number at ${path}`);
      }
      /* Object.is separates -0 from 0; JSON cannot, so neither may we. */
      out.push(JSON.stringify(Object.is(value, -0) ? 0 : value));
      return;
    case "object":
      break;
    default:
      throw new TypeError(`canonicalJson: unserialisable ${typeof value} at ${path}`);
  }

  if (Array.isArray(value)) {
    out.push("[");
    for (let index = 0; index < value.length; index += 1) {
      if (index > 0) out.push(",");
      encode(value[index], `${path}[${index}]`, out);
    }
    out.push("]");
    return;
  }

  /* A Date, Map, Set or class instance would stringify to something lossy and shape-dependent.
     Records are plain JSON by construction (they are read back off disk), so anything else is a
     programming error we would rather see than hash. */
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(`canonicalJson: non-plain object at ${path}`);
  }

  const entries = Object.entries(value as Record<string, unknown>);
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  out.push("{");
  let written = 0;
  for (const [key, child] of entries) {
    if (child === undefined) {
      throw new TypeError(`canonicalJson: undefined value at ${path}.${key}`);
    }
    if (written > 0) out.push(",");
    out.push(JSON.stringify(key), ":");
    encode(child, `${path}.${key}`, out);
    written += 1;
  }
  out.push("}");
}

/** Deterministic JSON: key order, number form and escaping are fixed by the value alone. */
export function canonicalJson(value: unknown): string {
  const out: string[] = [];
  encode(value, "$", out);
  return out.join("");
}

/** sha-256 of the canonical form, lowercase hex. */
export function contentHash(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

/** The field a record carries its own hash in; excluded from the hash it names. */
export const RECORD_HASH_FIELD = "recordSha256";

/**
 * A record's hash is taken over the record WITHOUT its own hash field — otherwise the value would
 * have to contain its own digest, which is not solvable. Stripping exactly one known key (rather
 * than, say, hashing before the field exists) means the same function verifies a stored record and
 * stamps a new one, so the two can never drift apart.
 */
export function recordContentHash(record: Record<string, unknown>): string {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === RECORD_HASH_FIELD) continue;
    body[key] = value;
  }
  return contentHash(body);
}
