import { describe, expect, it } from "vitest";
import { OPENAI_CAPABILITIES, createOpenAIProvider, parseOpenAIBody } from "./openai";
import { fakeClock, fakeFetch, fakeSleep } from "./fake-fetch";
import type { Turn } from "./types";

const TURNS: Turn[] = [{ role: "user", content: "I need road shoes under $150." }];

/** A trimmed but structurally faithful chat-completions envelope. */
const ENVELOPE = {
  id: "chatcmpl-1",
  object: "chat.completion",
  created: 1_758_000_000,
  model: "gpt-4.1-2025-04-14",
  choices: [
    {
      index: 0,
      message: { role: "assistant", content: "Try the Brooks Ghost 16." },
      finish_reason: "stop",
    },
  ],
  usage: { prompt_tokens: 20, completion_tokens: 9, total_tokens: 29 },
};

function provider(...exchanges: Parameters<typeof fakeFetch>) {
  const fetchImpl = fakeFetch(...exchanges);
  const { sleep, slept } = fakeSleep();
  return {
    fetchImpl,
    slept,
    instance: createOpenAIProvider({
      apiKey: "sk-test",
      fetchImpl,
      now: fakeClock(1_000, 40),
      sleep,
      baseUrl: "https://api.test/v1",
    }),
  };
}

describe("parseOpenAIBody", () => {
  it("lifts text, the reported model and the finish reason", () => {
    const parsed = parseOpenAIBody(ENVELOPE);
    expect(parsed.text).toBe("Try the Brooks Ghost 16.");
    /* The dated build, not the alias we asked for. This difference is the point of the field. */
    expect(parsed.modelReported).toBe("gpt-4.1-2025-04-14");
    expect(parsed.stopReason).toBe("stop");
    expect(parsed.truncated).toBe(false);
  });

  it("keeps the whole envelope in raw, text included, so a re-parse can reproduce the capture", () => {
    expect(parseOpenAIBody(ENVELOPE).raw).toEqual(ENVELOPE);
  });

  it("treats a null content as an empty answer rather than throwing", () => {
    /* A refusal, and a reasoning model that spent its whole budget thinking, both send null. The
       call succeeded; it is the extractor's job to call that NoDecision, not the adapter's to drop
       the cell by erroring. */
    const parsed = parseOpenAIBody({ ...ENVELOPE, choices: [{ message: { content: null }, finish_reason: "stop" }] });
    expect(parsed.ok).toBe(true);
    expect(parsed.text).toBe("");
  });

  it("flags truncation, because a cut-off Stage B answer reads exactly like a refusal", () => {
    const parsed = parseOpenAIBody({ ...ENVELOPE, choices: [{ message: { content: "Try the" }, finish_reason: "length" }] });
    expect(parsed.truncated).toBe(true);
    expect(parsed.stopReason).toBe("length");
  });

  it("reports a missing model string as null instead of inventing one", () => {
    const withoutModel: Record<string, unknown> = { ...ENVELOPE };
    delete withoutModel.model;
    expect(parseOpenAIBody(withoutModel).modelReported).toBeNull();
    expect(parseOpenAIBody({ ...ENVELOPE, model: "" }).modelReported).toBeNull();
  });

  it("survives a shape it has never seen without losing the envelope", () => {
    expect(parseOpenAIBody({}).text).toBe("");
    expect(parseOpenAIBody({ choices: [] }).text).toBe("");
    expect(parseOpenAIBody(null).text).toBe("");
    expect(parseOpenAIBody({ choices: "not a list" }).raw).toEqual({ choices: "not a list" });
  });

  it("reads url_citation annotations when a search-enabled model attaches them", () => {
    const parsed = parseOpenAIBody({
      ...ENVELOPE,
      choices: [
        {
          message: {
            content: "Ghost 16.",
            annotations: [
              { type: "url_citation", url_citation: { url: "https://rw.test/ghost", title: "Ghost 16 review" } },
              { type: "url_citation", url_citation: { url: "https://rw.test/ghost", title: "duplicate" } },
              { type: "url_citation", url_citation: { title: "no url" } },
            ],
          },
          finish_reason: "stop",
        },
      ],
    });
    expect(parsed.citations).toEqual([{ url: "https://rw.test/ghost", title: "Ghost 16 review" }]);
  });

  it("declares citations off by default, because a plain completion cites nothing", () => {
    /* Recording true here would let a reader infer that a citation-free answer meant the assistant
       cited nothing, when it means we never enabled search. */
    expect(OPENAI_CAPABILITIES.returnsCitations).toBe(false);
  });
});

describe("createOpenAIProvider", () => {
  it("sends the model, the transcript and no sampling parameters", async () => {
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    await instance.ask({ model: "gpt-4.1", turns: TURNS });

    const call = fetchImpl.calls[0]!;
    expect(call.url).toBe("https://api.test/v1/chat/completions");
    expect(call.json.model).toBe("gpt-4.1");
    expect(call.json.messages).toEqual([{ role: "user", content: TURNS[0]!.content }]);
    /* §6: pinning temperature would measure the decoder, not the assistant a shopper meets. */
    expect(call.json).not.toHaveProperty("temperature");
    expect(call.json).not.toHaveProperty("top_p");
    expect(call.json).not.toHaveProperty("seed");
    /* `max_tokens` is deprecated here and rejected outright by the reasoning models. */
    expect(call.json).toHaveProperty("max_completion_tokens");
    expect(call.json).not.toHaveProperty("max_tokens");
    expect((call.init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
  });

  it("carries a multi-turn transcript through in order", async () => {
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    await instance.ask({
      model: "gpt-4.1",
      turns: [
        { role: "user", content: "A" },
        { role: "assistant", content: "B" },
        { role: "user", content: "C" },
      ],
    });
    expect(fetchImpl.calls[0]!.json.messages).toEqual([
      { role: "user", content: "A" },
      { role: "assistant", content: "B" },
      { role: "user", content: "C" },
    ]);
  });

  it("returns the measured latency and one attempt on a clean call", async () => {
    const { instance } = provider({ body: ENVELOPE });
    const result = await instance.ask({ model: "gpt-4.1", turns: TURNS });
    expect(result.ok).toBe(true);
    expect(result.latencyMs).toBe(40);
    expect(result.attempts).toBe(1);
  });

  it("classifies 429, 401 and 500 and does not retry by default", async () => {
    for (const [status, errorClass] of [
      [429, "rate_limit"],
      [401, "auth"],
      [500, "server"],
      [400, "bad_request"],
    ] as const) {
      const { instance, fetchImpl } = provider({ status, body: { error: { message: "nope" } } });
      const result = await instance.ask({ model: "gpt-4.1", turns: TURNS });
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error("unreachable");
      expect(result.errorClass).toBe(errorClass);
      expect(result.status).toBe(status);
      expect(fetchImpl.calls).toHaveLength(1);
    }
  });

  it("retries a 429 only when the caller asks for it, and waits the header", async () => {
    const { instance, fetchImpl, slept } = provider(
      { status: 429, headers: { "retry-after": "2" }, body: { error: {} } },
      { body: ENVELOPE },
    );
    const result = await instance.ask({ model: "gpt-4.1", turns: TURNS, retry: { maxAttempts: 3 } });
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(2);
    expect(slept).toEqual([2_000]);
    expect(fetchImpl.calls).toHaveLength(2);
  });

  it("reports a timeout when the provider never answers", async () => {
    const { instance } = provider({ hang: true });
    const result = await instance.ask({ model: "gpt-4.1", turns: TURNS, timeoutMs: 5 });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("timeout");
  });

  it("does not validate the model against its own advisory list", async () => {
    /* An allowlist compiled into the adapter would refuse to measure a model released this week. */
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    const result = await instance.ask({ model: "gpt-9-not-yet-released", turns: TURNS });
    expect(result.ok).toBe(true);
    expect(fetchImpl.calls[0]!.json.model).toBe("gpt-9-not-yet-released");
  });
});
