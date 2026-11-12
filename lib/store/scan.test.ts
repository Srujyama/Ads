import { describe, expect, it } from "vitest";
import { makeRecord } from "./fixtures";
import { chainGenesis, chainNext, decodeLine, recordSha } from "./scan";
import { STORE_FORMAT_VERSION } from "./types";

describe("decodeLine", () => {
  it("reads an envelope", () => {
    const rec = makeRecord();
    const sha = recordSha(rec);
    const line = JSON.stringify({
      v: STORE_FORMAT_VERSION,
      seq: 0,
      sha,
      chain: chainNext(chainGenesis("run-test"), 0, sha),
      at: "2026-09-24T12:00:00.000Z",
      rec,
    });
    const decoded = decodeLine(line);
    expect(decoded.kind).toBe("envelope");
  });

  it("reads a bare pre-store record as legacy", () => {
    const decoded = decodeLine(JSON.stringify(makeRecord()));
    expect(decoded.kind).toBe("legacy");
  });

  it("refuses a future store format instead of guessing at it", () => {
    /* A v2 envelope might chain differently. Reading it with v1 rules would either fabricate a
       tamper report or, worse, pass one that should not have. */
    const decoded = decodeLine(JSON.stringify({ v: 2, seq: 0, sha: "x", chain: "y", at: "z", rec: {} }));
    expect(decoded).toMatchObject({ kind: "invalid", problem: "unsupported_version" });
  });

  it("rejects lines that are neither", () => {
    expect(decodeLine("[1,2]")).toMatchObject({ problem: "not_an_envelope" });
    expect(decodeLine("{oops")).toMatchObject({ problem: "unparsable_line" });
    expect(decodeLine('{"hello":"world"}')).toMatchObject({ problem: "not_an_envelope" });
  });
});

describe("the chain", () => {
  it("is domain-separated per run, so a file cannot be swapped between runs", () => {
    expect(chainGenesis("run-a")).not.toBe(chainGenesis("run-b"));
  });

  it("binds position as well as content", () => {
    const sha = recordSha(makeRecord());
    expect(chainNext("abc", 0, sha)).not.toBe(chainNext("abc", 1, sha));
  });
});
