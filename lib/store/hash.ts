import { createHash } from "node:crypto";

/**
 * HASHING FOR AN AUDITABLE STORE.
 *
 * The company's only durable asset is that its numbers can be audited, so a capture file has to be
 * able to prove it was not edited after the fact. That proof is a hash chain, and a hash chain is
 * only worth anything if the same record hashes to the same value after a round trip through disk.
 *
 * `JSON.stringify` does not give that. Key order follows insertion order, so a record written by
 * the runner and the same record read back and re-serialised by a verifier can differ byte for byte
 * while being the identical object — and the chain would report tampering on an untouched file.
 * `canonicalJson` removes the ambiguity: keys sorted, no whitespace, one spelling per value.
 */

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Deterministic JSON. Object keys sorted by UTF-16 code unit, undefined dropped exactly where
 * `JSON.stringify` drops it, non-finite numbers written as `null` exactly where it writes null.
 *
 * Values that cannot survive a JSON round trip (bigint, function, symbol) throw rather than being
 * silently coerced. A capture record containing one of those is a bug in the caller, and a store
 * that quietly hashed a different value than it stored would hide it.
 */
export function canonicalJson(value: unknown): string {
  const out = encode(value);
  /* Top-level undefined: `JSON.stringify(undefined)` is undefined, which is not a document. */
  if (out === undefined) throw new TypeError("canonicalJson: value is not representable as JSON");
  return out;
}

function encode(value: unknown): string | undefined {
  if (value === null) return "null";

  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "boolean":
      return value ? "true" : "false";
    case "number":
      /* Matches JSON.stringify: NaN and +-Infinity are not JSON, and become null. */
      return Number.isFinite(value) ? JSON.stringify(value) : "null";
    case "undefined":
      return undefined;
    case "bigint":
    case "function":
    case "symbol":
      throw new TypeError(`canonicalJson: ${typeof value} cannot be hashed`);
  }

  if (Array.isArray(value)) {
    /* A hole or an undefined element serialises as null, again matching JSON.stringify. */
    return `[${value.map((item) => encode(item) ?? "null").join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  const toJson = (record as { toJSON?: unknown }).toJSON;
  if (typeof toJson === "function") {
    return encode((toJson as (key?: string) => unknown).call(record));
  }

  const parts: string[] = [];
  for (const key of Object.keys(record).sort()) {
    const encoded = encode(record[key]);
    if (encoded === undefined) continue;
    parts.push(`${JSON.stringify(key)}:${encoded}`);
  }
  return `{${parts.join(",")}}`;
}
