import { describe, expect, it } from "vitest";
import { createGeminiProvider, parseGeminiBody, toGeminiContents, toGeminiRole } from "./gemini";
import { fakeClock, fakeFetch, fakeSleep } from "./fake-fetch";
import type { Turn } from "./types";

const TURNS: Turn[] = [{ role: "user", content: "Best stability shoe under $140?" }];

const ENVELOPE = {
  candidates: [
    {
      content: { role: "model", parts: [{ text: "The Asics GT-2000 13." }] },
      finishReason: "STOP",
      safetyRatings: [],
    },
  ],
  usageMetadata: { promptTokenCount: 18, candidatesTokenCount: 8 },
  modelVersion: "gemini-2.5-flash-002",
  responseId: "resp-1",
};

function provider(...exchanges: Parameters<typeof fakeFetch>) {
  const fetchImpl = fakeFetch(...exchanges);
  const { sleep, slept } = fakeSleep();
  return {
    fetchImpl,
    slept,
    instance: createGeminiProvider({
      apiKey: "goog-test",
      fetchImpl,
      now: fakeClock(1_000, 30),
      sleep,
      baseUrl: "https://gen.test/v1beta",
    }),
  };
}

describe("role mapping", () => {
  it("spells the assistant role `model`, as this API requires", () => {
    expect(toGeminiRole("assistant")).toBe("model");
    expect(toGeminiRole("user")).toBe("user");
  });

  it("maps a whole two-stage transcript into contents", () => {
    expect(
      toGeminiContents([
        { role: "user", content: "A" },
        { role: "assistant", content: "B" },
        { role: "user", content: "C" },
      ]),
    ).toEqual([
      { role: "user", parts: [{ text: "A" }] },
      { role: "model", parts: [{ text: "B" }] },
      { role: "user", parts: [{ text: "C" }] },
    ]);
  });
});

describe("parseGeminiBody", () => {
  it("lifts the candidate text and reads modelVersion as the reported model", () => {
    const parsed = parseGeminiBody(ENVELOPE);
    expect(parsed.text).toBe("The Asics GT-2000 13.");
    /* `modelVersion`, not `model` — and more specific than the alias we requested. */
    expect(parsed.modelReported).toBe("gemini-2.5-flash-002");
    expect(parsed.stopReason).toBe("STOP");
    expect(parsed.truncated).toBe(false);
  });

  it("skips thought parts, which are not the answer a shopper would read", () => {
    const parsed = parseGeminiBody({
      ...ENVELOPE,
      candidates: [
        {
          content: { parts: [{ text: "weighing stability", thought: true }, { text: "GT-2000 13." }] },
          finishReason: "STOP",
        },
      ],
    });
    expect(parsed.text).toBe("GT-2000 13.");
  });

  it("treats a safety-blocked prompt as a successful capture with an empty answer", () => {
    /* A block is the assistant declining, which is a real observation. Calling it an error would
       drop the cell out of the live denominator (§5) and flatter the no-decision rate. */
    const parsed = parseGeminiBody({
      promptFeedback: { blockReason: "SAFETY" },
      modelVersion: "gemini-2.5-flash-002",
    });
    expect(parsed.ok).toBe(true);
    expect(parsed.text).toBe("");
    expect(parsed.stopReason).toBe("SAFETY");
    expect(parsed.truncated).toBe(false);
  });

  it("flags MAX_TOKENS truncation", () => {
    const parsed = parseGeminiBody({
      ...ENVELOPE,
      candidates: [{ content: { parts: [{ text: "The Asics" }] }, finishReason: "MAX_TOKENS" }],
    });
    expect(parsed.truncated).toBe(true);
  });

  it("reads grounding chunks as citations and deduplicates them", () => {
    const parsed = parseGeminiBody({
      ...ENVELOPE,
      candidates: [
        {
          content: { parts: [{ text: "GT-2000 13." }] },
          finishReason: "STOP",
          groundingMetadata: {
            groundingChunks: [
              { web: { uri: "https://vertex.test/redirect/1", title: "runrepeat.com" } },
              { web: { uri: "https://vertex.test/redirect/1", title: "dupe" } },
              { web: { title: "no uri" } },
              { retrievedContext: { uri: "https://not-web.test" } },
            ],
          },
        },
      ],
    });
    /* Stored as the redirect Google gave us: resolving it is a network call with its own failure
       mode, and that belongs to the evidence extractor, not to capture. */
    expect(parsed.citations).toEqual([{ url: "https://vertex.test/redirect/1", title: "runrepeat.com" }]);
  });

  it("survives an envelope with no candidates and no feedback", () => {
    expect(parseGeminiBody({}).text).toBe("");
    expect(parseGeminiBody({}).stopReason).toBeNull();
    expect(parseGeminiBody(null).modelReported).toBeNull();
  });
});

describe("createGeminiProvider", () => {
  it("puts the model in the path and the key in a header", async () => {
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    await instance.ask({ model: "gemini-2.5-flash", turns: TURNS });

    const call = fetchImpl.calls[0]!;
    expect(call.url).toBe("https://gen.test/v1beta/models/gemini-2.5-flash:generateContent");
    /* Header, not `?key=`: a key in a query string ends up in proxy logs and shell history. */
    expect((call.init.headers as Record<string, string>)["x-goog-api-key"]).toBe("goog-test");
    expect(call.url).not.toContain("key=");
    expect(call.json.contents).toEqual([{ role: "user", parts: [{ text: TURNS[0]!.content }] }]);
    expect(call.json.generationConfig).toEqual({ maxOutputTokens: 4_096 });
  });

  it("encodes a model identifier that would otherwise break the path", async () => {
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    await instance.ask({ model: "tuned/model 1", turns: TURNS });
    expect(fetchImpl.calls[0]!.url).toBe("https://gen.test/v1beta/models/tuned%2Fmodel%201:generateContent");
  });

  it("reclassifies Google's 400-for-a-bad-key as auth", async () => {
    /* Left as bad_request it is both unretryable AND misleading: an operator would hunt the prompt
       for a fault that is in the environment. */
    const { instance } = provider({
      status: 400,
      body: { error: { code: 400, message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT" } },
    });
    const result = await instance.ask({ model: "gemini-2.5-flash", turns: TURNS });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("auth");
  });

  it("leaves a genuine 400 as bad_request", async () => {
    const { instance } = provider({
      status: 400,
      body: { error: { message: "contents must not be empty", status: "INVALID_ARGUMENT" } },
    });
    const result = await instance.ask({ model: "gemini-2.5-flash", turns: TURNS });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("bad_request");
  });

  it("classifies 429 and 503 for the retry loop", async () => {
    for (const [status, errorClass] of [
      [429, "rate_limit"],
      [503, "server"],
    ] as const) {
      const { instance } = provider({ status, body: { error: {} } });
      const result = await instance.ask({ model: "gemini-2.5-flash", turns: TURNS });
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error("unreachable");
      expect(result.errorClass).toBe(errorClass);
    }
  });

  it("reports the timeout path", async () => {
    const { instance } = provider({ hang: true });
    const result = await instance.ask({ model: "gemini-2.5-flash", turns: TURNS, timeoutMs: 5 });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("timeout");
  });
});
