import { describe, expect, it } from "vitest";
import { canonicalJson, contentHash, recordContentHash } from "./canonical";

describe("canonicalJson", () => {
  it("is independent of key insertion order", () => {
    const a = { b: 1, a: 2, c: { z: 1, y: [3, 2, 1] } };
    const b = { c: { y: [3, 2, 1], z: 1 }, a: 2, b: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(contentHash(a)).toBe(contentHash(b));
  });

  it("keeps array order, because an array in a record is evidence", () => {
    /* `priorTurns` is a transcript and `citations` is the order the provider gave; sorting either
       would make two genuinely different records hash the same. */
    expect(canonicalJson([1, 2])).not.toBe(canonicalJson([2, 1]));
    expect(contentHash({ citations: ["a", "b"] })).not.toBe(contentHash({ citations: ["b", "a"] }));
  });

  it("is stable across a JSON round trip", () => {
    const value = { z: "x", n: 1.5, t: true, nil: null, nested: { b: [1, { q: "r", p: 0 }] } };
    const roundTripped: unknown = JSON.parse(JSON.stringify(value));
    expect(canonicalJson(roundTripped)).toBe(canonicalJson(value));
  });

  it("pins the exact bytes, so a hash published today still verifies tomorrow", () => {
    expect(canonicalJson({ b: 1, a: [null, true, "x\n"] })).toBe('{"a":[null,true,"x\\n"],"b":1}');
    expect(contentHash({ a: 1 })).toBe(contentHash({ a: 1 }));
    expect(contentHash({ a: 1 })).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses values JSON.stringify would silently mangle", () => {
    expect(() => canonicalJson({ a: undefined })).toThrow(/undefined/);
    expect(() => canonicalJson({ a: Number.NaN })).toThrow(/non-finite/);
    expect(() => canonicalJson({ a: Infinity })).toThrow(/non-finite/);
    expect(() => canonicalJson({ a: 1n })).toThrow(/bigint/);
    expect(() => canonicalJson({ a: new Date(0) })).toThrow(/non-plain object/);
    expect(() => canonicalJson({ a: () => 1 })).toThrow(/function/);
  });

  it("treats -0 and 0 as one value, since JSON cannot tell them apart", () => {
    expect(canonicalJson({ a: -0 })).toBe('{"a":0}');
    expect(contentHash(-0)).toBe(contentHash(0));
  });

  it("names the offending path when it throws", () => {
    expect(() => canonicalJson({ outer: [{ inner: Number.NaN }] })).toThrow(/\$\.outer\[0\]\.inner/);
  });
});

describe("recordContentHash", () => {
  it("ignores the field the hash is stored in", () => {
    const body = { evaluationId: "e1", responseText: "hello" };
    const stamped = { ...body, recordSha256: "0".repeat(64) };
    const restamped = { ...body, recordSha256: "f".repeat(64) };
    expect(recordContentHash(stamped)).toBe(recordContentHash(body));
    expect(recordContentHash(stamped)).toBe(recordContentHash(restamped));
  });

  it("changes when any other field changes", () => {
    const body = { evaluationId: "e1", responseText: "hello" };
    expect(recordContentHash({ ...body, responseText: "hello." })).not.toBe(recordContentHash(body));
  });
});
