import { describe, expect, it } from "vitest";
import { canonicalJson, sha256 } from "./hash";

describe("canonicalJson", () => {
  it("is insensitive to key order, which is the whole reason it exists", () => {
    /* The runner builds a record one way and a verifier rebuilds it from JSON.parse another way.
       If those two hashed differently, every untouched file would report as tampered. */
    const a = { b: 1, a: { d: [1, 2], c: "x" } };
    const b = { a: { c: "x", d: [1, 2] }, b: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(canonicalJson(a)).toBe('{"a":{"c":"x","d":[1,2]},"b":1}');
  });

  it("survives a JSON round trip unchanged", () => {
    const value = { z: null, nested: { list: [{ k: true }, "s", 3.25] }, s: "unicode ☃ \n" };
    expect(canonicalJson(JSON.parse(JSON.stringify(value)))).toBe(canonicalJson(value));
  });

  it("drops undefined properties exactly where JSON.stringify does", () => {
    expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}');
    expect(canonicalJson([1, undefined, 2])).toBe("[1,null,2]");
  });

  it("writes non-finite numbers as null, matching JSON.stringify", () => {
    expect(canonicalJson({ a: Number.NaN, b: Number.POSITIVE_INFINITY })).toBe('{"a":null,"b":null}');
    expect(JSON.parse(JSON.stringify({ a: Number.NaN })).a).toBeNull();
  });

  it("throws on values that cannot round trip rather than coercing them", () => {
    expect(() => canonicalJson({ n: 1n })).toThrow(/bigint/);
    expect(() => canonicalJson(undefined)).toThrow(/not representable/);
  });

  it("distinguishes values a sloppy encoder would collide", () => {
    expect(canonicalJson({ a: "1" })).not.toBe(canonicalJson({ a: 1 }));
    expect(canonicalJson({ ab: 1 })).not.toBe(canonicalJson({ a: "b:1" }));
  });
});

describe("sha256", () => {
  it("is stable and length-correct", () => {
    expect(sha256("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256("chosen")).toHaveLength(64);
  });
});
