import { describe, expect, it } from "vitest";
import {
  arrayOf,
  boolean,
  enumOf,
  formatIssues,
  literal,
  nullable,
  number,
  object,
  parseOrThrow,
  refine,
  string,
  unknownValue,
} from "./validate";

describe("leaf validators", () => {
  it("names the field and what was wrong", () => {
    const result = string().parse(7, "$.platform");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues).toEqual([{ path: "$.platform", message: "expected string, got number" }]);
  });

  it("distinguishes null and array from object in its messages", () => {
    const asIssue = (value: unknown) => {
      const result = string().parse(value);
      return result.ok ? "" : result.issues[0].message;
    };
    expect(asIssue(null)).toBe("expected string, got null");
    expect(asIssue([])).toBe("expected string, got array");
    expect(asIssue({})).toBe("expected string, got object");
  });

  it("rejects NaN and Infinity, which typeof calls number", () => {
    /* These survive a naive check and then silently poison every mean downstream. */
    expect(number().parse(Number.NaN).ok).toBe(false);
    expect(number().parse(Infinity).ok).toBe(false);
    expect(number().parse(0).ok).toBe(true);
  });

  it("enforces bounds and integrality", () => {
    expect(number({ integer: true, min: 1 }).parse(1.5).ok).toBe(false);
    expect(number({ integer: true, min: 1 }).parse(0).ok).toBe(false);
    expect(number({ max: 10 }).parse(11).ok).toBe(false);
    expect(number({ integer: true, min: 1 }).parse(3).ok).toBe(true);
  });

  it("reports a pattern by its name, not its source", () => {
    const result = string({ pattern: /^[0-9a-f]{64}$/, patternName: "a sha-256 digest" }).parse("nope");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].message).toBe("expected a sha-256 digest");
  });

  it("checks length bounds", () => {
    expect(string({ minLength: 1 }).parse("").ok).toBe(false);
    expect(string({ maxLength: 2 }).parse("abc").ok).toBe(false);
  });

  it("handles literals, enums, booleans and unknown", () => {
    expect(literal(2).parse(2).ok).toBe(true);
    expect(literal(2).parse(3).ok).toBe(false);
    expect(enumOf(["a", "b"] as const).parse("b").ok).toBe(true);
    expect(enumOf(["a", "b"] as const).parse("c").ok).toBe(false);
    expect(enumOf(["a"] as const).parse(1).ok).toBe(false);
    expect(boolean().parse(false).ok).toBe(true);
    expect(boolean().parse("false").ok).toBe(false);
    /* The provider's envelope is stored verbatim precisely because we do not own its shape. */
    expect(unknownValue().parse({ anything: [1, null] }).ok).toBe(true);
    expect(unknownValue().parse(null).ok).toBe(true);
  });
});

describe("combinators", () => {
  it("nullable accepts null and still validates non-null", () => {
    const validator = nullable(string({ minLength: 1 }));
    expect(validator.parse(null)).toEqual({ ok: true, value: null });
    expect(validator.parse("x").ok).toBe(true);
    /* Null is a finding; empty string is a writer bug, so they must not be treated alike. */
    expect(validator.parse("").ok).toBe(false);
  });

  it("arrays report the index of every bad item, not just the first", () => {
    const result = arrayOf(string()).parse(["ok", 2, "ok", null]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.map((entry) => entry.path)).toEqual(["$[1]", "$[3]"]);
    }
  });

  it("objects collect every issue in one pass", () => {
    const schema = object({ a: string(), b: number(), c: boolean() });
    const result = schema.parse({ a: 1, b: "two" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(formatIssues(result.issues)).toBe(
        ["$.a: expected string, got number", "$.b: expected number, got string", "$.c: required field is missing"].join("\n"),
      );
    }
  });

  it("rejects unknown keys instead of dropping them", () => {
    /* Dropping the key would re-serialise the record without it and break its content hash. */
    const result = object({ a: string() }).parse({ a: "x", surprise: 1 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].path).toBe("$.surprise");
  });

  it("nests paths through arrays and objects", () => {
    const schema = object({ turns: arrayOf(object({ role: enumOf(["user"] as const) })) });
    const result = schema.parse({ turns: [{ role: "user" }, { role: "system" }] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0].path).toBe("$.turns[1].role");
  });

  it("refine runs only after the inner type holds", () => {
    const even = refine(number({ integer: true }), (value) => value % 2 === 0, "expected an even number");
    expect(even.parse(4).ok).toBe(true);
    const odd = even.parse(5);
    expect(odd.ok).toBe(false);
    if (!odd.ok) expect(odd.issues[0].message).toBe("expected an even number");
    const wrongType = even.parse("4");
    expect(wrongType.ok).toBe(false);
    if (!wrongType.ok) expect(wrongType.issues[0].message).toBe("expected number, got string");
  });

  it("returns the parsed value, not the input object", () => {
    const schema = object({ a: string() });
    const input = { a: "x" };
    const result = schema.parse(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual({ a: "x" });
      expect(result.value).not.toBe(input);
    }
  });

  it("parseOrThrow throws with every issue in the message", () => {
    expect(() => parseOrThrow(object({ a: string(), b: string() }), {}, "record")).toThrow(
      /invalid record:\n\$\.a: required field is missing\n\$\.b: required field is missing/,
    );
    expect(parseOrThrow(string(), "x")).toBe("x");
  });
});
