import { describe, expect, it } from "vitest";
import {
  RETRYABLE,
  classifyStatus,
  dedupeCitations,
  parseRetryAfter,
  postJson,
  retryAfterFrom,
  withRetry,
} from "./http";
import { fakeClock, fakeFetch, fakeSleep } from "./fake-fetch";
import type { ProviderErrorClass, ProviderResult } from "./types";

const base = {
  headers: {},
  body: { hello: "world" },
  timeoutMs: 1_000,
  retryAfterHeaders: ["retry-after"] as const,
};

describe("classifyStatus", () => {
  /* Every branch, because `errorClass` is a published operations field: the provider-failure rate
     on the site is a count of these strings, and a misclassification moves a number. */
  it("maps every documented status family", () => {
    expect(classifyStatus(401)).toBe("auth");
    expect(classifyStatus(403)).toBe("auth");
    expect(classifyStatus(429)).toBe("rate_limit");
    expect(classifyStatus(408)).toBe("timeout");
    expect(classifyStatus(504)).toBe("timeout");
    expect(classifyStatus(500)).toBe("server");
    expect(classifyStatus(503)).toBe("server");
    expect(classifyStatus(400)).toBe("bad_request");
    expect(classifyStatus(404)).toBe("bad_request");
    expect(classifyStatus(200)).toBe("unknown");
  });

  it("puts 504 in timeout and not in server, even though it is a 5xx", () => {
    /* Order-dependent: a `>= 500` check placed first would silently swallow both gateway timeouts. */
    expect(classifyStatus(504)).toBe("timeout");
  });

  it("marks exactly the classes where retrying can change the answer", () => {
    expect([...RETRYABLE].sort()).toEqual(["network", "rate_limit", "server", "timeout"]);
    expect(RETRYABLE).not.toContain("auth");
    expect(RETRYABLE).not.toContain("bad_request");
  });
});

describe("parseRetryAfter", () => {
  it("reads delay-seconds", () => {
    expect(parseRetryAfter("30", 0)).toBe(30_000);
    expect(parseRetryAfter(" 1.5 ", 0)).toBe(1_500);
  });

  it("reads the HTTP-date form a gateway sends", () => {
    const now = Date.parse("2026-09-24T12:00:00Z");
    expect(parseRetryAfter("Thu, 24 Sep 2026 12:00:45 GMT", now)).toBe(45_000);
  });

  it("clamps a date already in the past to zero rather than returning a negative wait", () => {
    const now = Date.parse("2026-09-24T12:01:00Z");
    expect(parseRetryAfter("Thu, 24 Sep 2026 12:00:00 GMT", now)).toBe(0);
  });

  it("returns null for nothing and for nonsense", () => {
    expect(parseRetryAfter(null, 0)).toBeNull();
    expect(parseRetryAfter("soon", 0)).toBeNull();
    expect(parseRetryAfter("", 0)).toBeNull();
  });

  it("takes the first header that parses, in the order given", () => {
    const headers = new Headers({ "x-ratelimit-reset-requests": "7", "retry-after": "12" });
    expect(retryAfterFrom(headers, ["retry-after", "x-ratelimit-reset-requests"], 0)).toBe(12_000);
    expect(retryAfterFrom(headers, ["x-ratelimit-reset-requests", "retry-after"], 0)).toBe(7_000);
    expect(retryAfterFrom(headers, ["missing"], 0)).toBeNull();
  });
});

describe("postJson", () => {
  it("returns the decoded body and the measured latency on success", async () => {
    const fetchImpl = fakeFetch({ body: { ok: 1 } });
    const outcome = await postJson({ ...base, url: "https://x/y", fetchImpl, now: fakeClock(1_000, 25) });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) throw new Error("unreachable");
    expect(outcome.body).toEqual({ ok: 1 });
    expect(outcome.latencyMs).toBe(25);
    expect(fetchImpl.calls[0]!.json).toEqual({ hello: "world" });
    expect(fetchImpl.calls[0]!.init.method).toBe("POST");
  });

  it("classifies an error status and keeps the provider's own message", async () => {
    const fetchImpl = fakeFetch({ status: 429, text: "slow down", headers: { "retry-after": "5" } });
    const outcome = await postJson({ ...base, url: "https://x/y", fetchImpl, now: fakeClock() });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) throw new Error("unreachable");
    expect(outcome.errorClass).toBe("rate_limit");
    expect(outcome.status).toBe(429);
    expect(outcome.detail).toContain("slow down");
    expect(outcome.retryAfterMs).toBe(5_000);
  });

  it("refuses a 200 that is not JSON instead of storing it as an answer", async () => {
    /* A proxy error page served with status 200 is the failure this guards: parsed loosely it would
       land in the record as the assistant's response text and be extracted as a real answer. */
    const fetchImpl = fakeFetch({ text: "<html>gateway</html>", headers: { "content-type": "text/html" } });
    const outcome = await postJson({ ...base, url: "https://x/y", fetchImpl, now: fakeClock() });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) throw new Error("unreachable");
    expect(outcome.errorClass).toBe("server");
    expect(outcome.detail).toContain("non-JSON");
  });

  it("aborts at the deadline and reports timeout, not network", async () => {
    const fetchImpl = fakeFetch({ hang: true });
    const outcome = await postJson({ ...base, url: "https://x/y", fetchImpl, now: fakeClock(), timeoutMs: 5 });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) throw new Error("unreachable");
    expect(outcome.errorClass).toBe("timeout");
    expect(outcome.status).toBeNull();
  });

  it("reports a thrown transport error as network", async () => {
    const fetchImpl = fakeFetch({ throws: new TypeError("fetch failed") });
    const outcome = await postJson({ ...base, url: "https://x/y", fetchImpl, now: fakeClock() });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) throw new Error("unreachable");
    expect(outcome.errorClass).toBe("network");
    expect(outcome.detail).toContain("fetch failed");
  });

  it("lets an adapter override the classification for its own documented quirks", async () => {
    const fetchImpl = fakeFetch({ status: 400, text: "API key not valid" });
    const outcome = await postJson({
      ...base,
      url: "https://x/y",
      fetchImpl,
      now: fakeClock(),
      classify: (status, body) => (status === 400 && body.includes("API key") ? "auth" : "bad_request"),
    });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) throw new Error("unreachable");
    expect(outcome.errorClass).toBe("auth");
  });
});

function failure(errorClass: ProviderErrorClass, retryAfterMs: number | null = null): ProviderResult {
  return { ok: false, errorClass, detail: "x", status: 500, retryAfterMs, latencyMs: 1, attempts: 1 };
}

const success: ProviderResult = {
  ok: true,
  text: "hi",
  citations: [],
  modelReported: null,
  stopReason: null,
  truncated: false,
  raw: {},
  latencyMs: 9,
  attempts: 1,
};

describe("withRetry", () => {
  const policy = { maxAttempts: 4, baseDelayMs: 100, maxDelayMs: 10_000 };

  it("counts attempts on the returned result, not on each inner call", async () => {
    let n = 0;
    const { sleep, slept } = fakeSleep();
    const result = await withRetry(
      () => {
        n += 1;
        return Promise.resolve(n < 3 ? failure("server") : success);
      },
      policy,
      sleep,
    );
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(3);
    expect(slept).toEqual([100, 200]);
  });

  it("does not retry a class where retrying cannot help", async () => {
    let n = 0;
    const { sleep, slept } = fakeSleep();
    const result = await withRetry(
      () => {
        n += 1;
        return Promise.resolve(failure("auth"));
      },
      policy,
      sleep,
    );
    expect(n).toBe(1);
    expect(result.attempts).toBe(1);
    expect(slept).toEqual([]);
  });

  it("prefers the provider's Retry-After over our exponential guess", async () => {
    const { sleep, slept } = fakeSleep();
    await withRetry(() => Promise.resolve(failure("rate_limit", 4_000)), policy, sleep);
    /* Three waits for four attempts, every one of them the provider's number and not 100/200/400. */
    expect(slept).toEqual([4_000, 4_000, 4_000]);
  });

  it("caps the wait so a provider asking for an hour does not stall a wave", async () => {
    const { sleep, slept } = fakeSleep();
    await withRetry(() => Promise.resolve(failure("rate_limit", 3_600_000)), { ...policy, maxAttempts: 2 }, sleep);
    expect(slept).toEqual([10_000]);
  });

  it("gives up at maxAttempts and returns the last failure", async () => {
    const { sleep } = fakeSleep();
    const result = await withRetry(() => Promise.resolve(failure("server")), policy, sleep);
    expect(result.ok).toBe(false);
    expect(result.attempts).toBe(4);
  });
});

describe("dedupeCitations", () => {
  it("collapses duplicate URLs and keeps the first title it learns", () => {
    expect(
      dedupeCitations([
        { url: "https://a", title: null },
        { url: "https://a", title: "A" },
        { url: "https://b", title: "B" },
        { url: "https://a", title: "A2" },
      ]),
    ).toEqual([
      { url: "https://a", title: "A" },
      { url: "https://b", title: "B" },
    ]);
  });

  it("drops empty URLs rather than storing a citation that points nowhere", () => {
    expect(dedupeCitations([{ url: "", title: "ghost" }])).toEqual([]);
  });
});
