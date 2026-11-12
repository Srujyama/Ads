import { describe, expect, it } from "vitest";
import { PERPLEXITY_CAPABILITIES, createPerplexityProvider, parsePerplexityBody } from "./perplexity";
import { fakeClock, fakeFetch, fakeSleep } from "./fake-fetch";
import type { Turn } from "./types";

const TURNS: Turn[] = [{ role: "user", content: "Marathon shoe under $200?" }];

const ENVELOPE = {
  id: "cmpl-1",
  model: "sonar-pro",
  created: 1_758_000_000,
  choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "The Nike Vomero 18." } }],
  citations: ["https://a.test/1", "https://b.test/2"],
  search_results: [
    { title: "Vomero 18 review", url: "https://a.test/1", date: "2026-08-01" },
    { title: "Best marathon shoes", url: "https://c.test/3", date: null },
  ],
  usage: { prompt_tokens: 15, completion_tokens: 6, total_tokens: 21 },
};

function provider(...exchanges: Parameters<typeof fakeFetch>) {
  const fetchImpl = fakeFetch(...exchanges);
  const { sleep, slept } = fakeSleep();
  return {
    fetchImpl,
    slept,
    instance: createPerplexityProvider({
      apiKey: "pplx-test",
      fetchImpl,
      now: fakeClock(1_000, 55),
      sleep,
      baseUrl: "https://api.test",
    }),
  };
}

describe("parsePerplexityBody", () => {
  it("lifts text, model and finish reason", () => {
    const parsed = parsePerplexityBody(ENVELOPE);
    expect(parsed.text).toBe("The Nike Vomero 18.");
    expect(parsed.modelReported).toBe("sonar-pro");
    expect(parsed.stopReason).toBe("stop");
    expect(parsed.truncated).toBe(false);
  });

  it("merges both citation carriers, preferring the one that has titles", () => {
    /* `search_results` carries titles; `citations` is the legacy bare URL list. Reading only one
       either loses the titles or loses the responses that carry only the legacy field. */
    expect(parsePerplexityBody(ENVELOPE).citations).toEqual([
      { url: "https://a.test/1", title: "Vomero 18 review" },
      { url: "https://c.test/3", title: "Best marathon shoes" },
      { url: "https://b.test/2", title: null },
    ]);
  });

  it("still yields evidence from a response that carries only the legacy URL list", () => {
    const legacy: Record<string, unknown> = { ...ENVELOPE };
    delete legacy.search_results;
    expect(parsePerplexityBody(legacy).citations).toEqual([
      { url: "https://a.test/1", title: null },
      { url: "https://b.test/2", title: null },
    ]);
  });

  it("flags a length stop as truncation", () => {
    const parsed = parsePerplexityBody({
      ...ENVELOPE,
      choices: [{ finish_reason: "length", message: { content: "The Nike" } }],
    });
    expect(parsed.truncated).toBe(true);
  });

  it("survives an envelope with nothing in it", () => {
    expect(parsePerplexityBody({}).text).toBe("");
    expect(parsePerplexityBody({}).citations).toEqual([]);
    expect(parsePerplexityBody(null).modelReported).toBeNull();
  });

  it("keeps the whole envelope, so the search metadata is never lost to capture", () => {
    expect(parsePerplexityBody(ENVELOPE).raw).toEqual(ENVELOPE);
  });
});

describe("createPerplexityProvider", () => {
  it("sends max_tokens, not max_completion_tokens, and no sampling parameters", async () => {
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    await instance.ask({ model: "sonar-pro", turns: TURNS });

    const call = fetchImpl.calls[0]!;
    expect(call.url).toBe("https://api.test/chat/completions");
    expect(call.json).toHaveProperty("max_tokens");
    expect(call.json).not.toHaveProperty("max_completion_tokens");
    /* §6 again: the provider default sampling is what a shopper gets, so it is what we capture. */
    expect(call.json).not.toHaveProperty("temperature");
    expect((call.init.headers as Record<string, string>).Authorization).toBe("Bearer pplx-test");
  });

  it("is the one provider here that cites by default", () => {
    expect(PERPLEXITY_CAPABILITIES.returnsCitations).toBe(true);
  });

  it("classifies and retries a rate limit when asked", async () => {
    const { instance, slept, fetchImpl } = provider({ status: 429, body: {} }, { body: ENVELOPE });
    const result = await instance.ask({
      model: "sonar-pro",
      turns: TURNS,
      retry: { maxAttempts: 2, baseDelayMs: 500 },
    });
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
    /* No Retry-After header here, so the exponential guess is used. */
    expect(slept).toEqual([500]);
    expect(fetchImpl.calls).toHaveLength(2);
  });

  it("reports the timeout path", async () => {
    const { instance } = provider({ hang: true });
    const result = await instance.ask({ model: "sonar-pro", turns: TURNS, timeoutMs: 5 });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("timeout");
  });
});
