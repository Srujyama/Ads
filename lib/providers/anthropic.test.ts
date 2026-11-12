import { describe, expect, it } from "vitest";
import { ANTHROPIC_CAPABILITIES, createAnthropicProvider, parseAnthropicBody } from "./anthropic";
import { fakeClock, fakeFetch, fakeSleep } from "./fake-fetch";
import type { Turn } from "./types";

const TURNS: Turn[] = [{ role: "user", content: "I need trail shoes for wide feet." }];

const ENVELOPE = {
  id: "msg_1",
  type: "message",
  role: "assistant",
  model: "claude-sonnet-4-5-20250929",
  content: [{ type: "text", text: "The Hoka Speedgoat 6 comes in wide." }],
  stop_reason: "end_turn",
  stop_sequence: null,
  usage: { input_tokens: 24, output_tokens: 12 },
};

function provider(...exchanges: Parameters<typeof fakeFetch>) {
  const fetchImpl = fakeFetch(...exchanges);
  const { sleep, slept } = fakeSleep();
  return {
    fetchImpl,
    slept,
    instance: createAnthropicProvider({
      apiKey: "sk-ant-test",
      fetchImpl,
      now: fakeClock(1_000, 60),
      sleep,
      baseUrl: "https://api.test/v1",
    }),
  };
}

describe("parseAnthropicBody", () => {
  it("lifts the text block, the reported model and the stop reason", () => {
    const parsed = parseAnthropicBody(ENVELOPE);
    expect(parsed.text).toBe("The Hoka Speedgoat 6 comes in wide.");
    expect(parsed.modelReported).toBe("claude-sonnet-4-5-20250929");
    expect(parsed.stopReason).toBe("end_turn");
    expect(parsed.truncated).toBe(false);
  });

  it("joins several text blocks with nothing between them", () => {
    /* The API splits text at citation boundaries mid-sentence. A separator here would be hashed
       into responseSha256 and become a permanent artefact of our transport, not the assistant's
       answer. */
    const parsed = parseAnthropicBody({
      ...ENVELOPE,
      content: [
        { type: "text", text: "The Hoka Speedgoat 6" },
        { type: "text", text: " comes in wide." },
      ],
    });
    expect(parsed.text).toBe("The Hoka Speedgoat 6 comes in wide.");
  });

  it("ignores non-text blocks in the answer but keeps them in raw", () => {
    const body = {
      ...ENVELOPE,
      content: [
        { type: "thinking", thinking: "weigh width first" },
        { type: "text", text: "Speedgoat 6." },
      ],
    };
    const parsed = parseAnthropicBody(body);
    expect(parsed.text).toBe("Speedgoat 6.");
    expect(parsed.raw).toEqual(body);
  });

  it("flags a max_tokens stop, the one envelope fact that can void an evaluation", () => {
    const parsed = parseAnthropicBody({ ...ENVELOPE, stop_reason: "max_tokens" });
    expect(parsed.truncated).toBe(true);
  });

  it("reads citations off a text block when documents or search are in play", () => {
    const parsed = parseAnthropicBody({
      ...ENVELOPE,
      content: [
        {
          type: "text",
          text: "Speedgoat 6.",
          citations: [
            { type: "web_search_result_location", url: "https://a.test/x", title: "X" },
            { type: "web_search_result_location", url: "https://a.test/x", title: "X again" },
            { type: "char_location", document_title: "no url" },
          ],
        },
      ],
    });
    expect(parsed.citations).toEqual([{ url: "https://a.test/x", title: "X" }]);
  });

  it("survives an envelope with no content at all", () => {
    expect(parseAnthropicBody({}).text).toBe("");
    expect(parseAnthropicBody({ content: null }).text).toBe("");
    expect(parseAnthropicBody(null).modelReported).toBeNull();
  });
});

describe("createAnthropicProvider", () => {
  it("sends the version header, the key header and a required max_tokens", async () => {
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    await instance.ask({ model: "claude-sonnet-4-5", turns: TURNS, maxOutputTokens: 1_024 });

    const call = fetchImpl.calls[0]!;
    expect(call.url).toBe("https://api.test/v1/messages");
    const headers = call.init.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("sk-ant-test");
    /* Pinned, not floating: this header versions the envelope shape we are storing. */
    expect(headers["anthropic-version"]).toBe("2023-06-01");
    expect(headers.Authorization).toBeUndefined();
    expect(call.json.max_tokens).toBe(1_024);
    expect(call.json).not.toHaveProperty("temperature");
  });

  it("defaults the output cap rather than letting the required field go missing", async () => {
    const { instance, fetchImpl } = provider({ body: ENVELOPE });
    await instance.ask({ model: "claude-sonnet-4-5", turns: TURNS });
    expect(call(fetchImpl).max_tokens).toBe(4_096);
  });

  it("treats 529 overloaded as a retryable server error, not an unknown", async () => {
    const { instance } = provider({ status: 529, body: { type: "error", error: { type: "overloaded_error" } } });
    const result = await instance.ask({ model: "claude-sonnet-4-5", turns: TURNS });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("server");
    expect(result.status).toBe(529);
  });

  it("classifies the documented error statuses", async () => {
    for (const [status, errorClass] of [
      [401, "auth"],
      [429, "rate_limit"],
      [413, "bad_request"],
      [500, "server"],
    ] as const) {
      const { instance } = provider({ status, body: { type: "error" } });
      const result = await instance.ask({ model: "claude-sonnet-4-5", turns: TURNS });
      expect(result.ok).toBe(false);
      if (result.ok) throw new Error("unreachable");
      expect(result.errorClass).toBe(errorClass);
    }
  });

  it("reports the timeout path", async () => {
    const { instance } = provider({ hang: true });
    const result = await instance.ask({ model: "claude-sonnet-4-5", turns: TURNS, timeoutMs: 5 });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("unreachable");
    expect(result.errorClass).toBe("timeout");
    expect(result.attempts).toBe(1);
  });

  it("declares its own key env var, which the registry reads", () => {
    expect(ANTHROPIC_CAPABILITIES.apiKeyEnvVar).toBe("ANTHROPIC_API_KEY");
    expect(ANTHROPIC_CAPABILITIES.rateLimit.dimensions).toContain("output_tokens");
  });
});

function call(fetchImpl: ReturnType<typeof fakeFetch>): Record<string, unknown> {
  return fetchImpl.calls[0]!.json;
}
