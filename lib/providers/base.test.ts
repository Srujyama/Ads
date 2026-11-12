import { describe, expect, it } from "vitest";
import { askWithRetry, localFailure, resolveDeps, resolveRequest, turnsProblem } from "./base";
import { fakeSleep } from "./fake-fetch";
import { DEFAULT_MAX_OUTPUT_TOKENS, DEFAULT_TIMEOUT_MS, type ProviderResult, type Turn } from "./types";

const ok: ProviderResult = {
  ok: true,
  text: "",
  citations: [],
  modelReported: null,
  stopReason: null,
  truncated: false,
  raw: {},
  latencyMs: 1,
  attempts: 1,
};

describe("turnsProblem", () => {
  it("accepts a well-formed two-stage transcript", () => {
    const turns: Turn[] = [
      { role: "user", content: "stage A prompt" },
      { role: "assistant", content: "three shoes" },
      { role: "user", content: "stage B instruction" },
    ];
    expect(turnsProblem(turns)).toBeNull();
  });

  it("rejects a transcript that ends on an assistant turn", () => {
    /* §2 runs Stage B inside the same conversation. A transcript ending on the assistant means the
       caller lost the thread; sent anyway, some providers answer the PREVIOUS question, which lands
       in the record as a valid capture of the wrong prompt. */
    const turns: Turn[] = [
      { role: "user", content: "a" },
      { role: "assistant", content: "b" },
    ];
    expect(turnsProblem(turns)).toMatch(/does not end on a user turn/);
  });

  it("rejects an empty conversation and an empty turn", () => {
    expect(turnsProblem([])).toMatch(/no turns/);
    expect(turnsProblem([{ role: "user", content: "   " }])).toMatch(/turn 0 \(user\) is empty/);
  });
});

describe("resolveRequest", () => {
  it("fills the documented defaults and leaves an explicit value alone", () => {
    const resolved = resolveRequest({ model: "m", turns: [{ role: "user", content: "x" }] });
    expect(resolved.timeoutMs).toBe(DEFAULT_TIMEOUT_MS);
    expect(resolved.maxOutputTokens).toBe(DEFAULT_MAX_OUTPUT_TOKENS);
    expect(resolved.retry.maxAttempts).toBe(1);
    const custom = resolveRequest({ model: "m", turns: [], timeoutMs: 5, retry: { maxAttempts: 3 } });
    expect(custom.timeoutMs).toBe(5);
    expect(custom.retry.maxAttempts).toBe(3);
    /* A partial retry override must not wipe the delays it did not mention. */
    expect(custom.retry.baseDelayMs).toBe(1_500);
  });
});

describe("resolveDeps", () => {
  it("falls back to the module default base URL and injects real defaults otherwise", () => {
    const deps = resolveDeps({ apiKey: "k" }, "https://default");
    expect(deps.baseUrl).toBe("https://default");
    expect(typeof deps.now()).toBe("number");
    const overridden = resolveDeps({ apiKey: "k", baseUrl: "https://proxy" }, "https://default");
    expect(overridden.baseUrl).toBe("https://proxy");
  });
});

describe("askWithRetry", () => {
  const deps = resolveDeps({ apiKey: "k", sleep: () => Promise.resolve() }, "https://x");

  it("never calls the provider when the transcript is malformed", async () => {
    let called = 0;
    const result = await askWithRetry({ model: "m", turns: [] }, deps, () => {
      called += 1;
      return Promise.resolve(ok);
    });
    expect(called).toBe(0);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    /* bad_request so the retry loop does not spend three more attempts on our own bug. */
    expect(result.errorClass).toBe("bad_request");
    expect(result.status).toBeNull();
  });

  it("fails as auth, not as a call, when no key is configured", async () => {
    const keyless = resolveDeps({ apiKey: "" }, "https://x");
    let called = 0;
    const result = await askWithRetry({ model: "m", turns: [{ role: "user", content: "x" }] }, keyless, () => {
      called += 1;
      return Promise.resolve(ok);
    });
    expect(called).toBe(0);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("auth");
  });

  it("rejects an empty model string before spending a call", async () => {
    const result = await askWithRetry({ model: "  ", turns: [{ role: "user", content: "x" }] }, deps, () =>
      Promise.resolve(ok),
    );
    expect(result.ok).toBe(false);
  });

  it("applies the request's retry policy to the single-attempt call", async () => {
    const { sleep, slept } = fakeSleep();
    const retrying = resolveDeps({ apiKey: "k", sleep }, "https://x");
    let called = 0;
    const result = await askWithRetry(
      { model: "m", turns: [{ role: "user", content: "x" }], retry: { maxAttempts: 3, baseDelayMs: 10 } },
      retrying,
      () => {
        called += 1;
        return Promise.resolve(
          localFailure("boom", "server") as ProviderResult,
        );
      },
    );
    expect(called).toBe(3);
    expect(result.attempts).toBe(3);
    expect(slept).toEqual([10, 20]);
  });
});
