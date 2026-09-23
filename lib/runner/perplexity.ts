import type { ProviderErrorClass } from "./types";

/**
 * The Perplexity Sonar adapter.
 *
 * Sonar speaks the OpenAI chat-completions shape, so this is a fetch and a careful read of the
 * envelope rather than an SDK — one less dependency, and the raw body is what we are storing
 * anyway. No SDK is installed on purpose: the runner's contract is "capture exactly what came
 * back", and a client library that normalises fields is working against that.
 *
 * WHY THIS PROVIDER FIRST: the Sonar API family sunsets 2026-09-27. Every other assistant we
 * measure will still answer in October. This one will not, so its wave is the only part of the
 * schedule that cannot be moved.
 */

const ENDPOINT = "https://api.perplexity.ai/chat/completions";

export type Turn = { role: "user" | "assistant"; content: string };

export type ProviderResult =
  | {
      ok: true;
      text: string;
      citations: string[];
      modelReported: string | null;
      raw: unknown;
      latencyMs: number;
    }
  | { ok: false; errorClass: ProviderErrorClass; detail: string; latencyMs: number };

function classify(status: number): ProviderErrorClass {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limit";
  if (status === 408 || status === 504) return "timeout";
  if (status >= 500) return "server";
  if (status >= 400) return "bad_request";
  return "unknown";
}

export async function askPerplexity({
  apiKey,
  model,
  turns,
  timeoutMs = 90_000,
}: {
  apiKey: string;
  model: string;
  turns: Turn[];
  timeoutMs?: number;
}): Promise<ProviderResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      /*
       * `temperature` is NOT pinned to 0. §6 measures within-cell variance across repeats, and a
       * run that suppressed sampling would measure the decoder rather than the assistant a shopper
       * actually meets. The provider default is what a shopper gets, so it is what we capture.
       */
      body: JSON.stringify({ model, messages: turns }),
      signal: controller.signal,
    });

    const latencyMs = Date.now() - started;
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 400);
      return { ok: false, errorClass: classify(response.status), detail: `${response.status} ${detail}`, latencyMs };
    }

    const body = (await response.json()) as Record<string, unknown>;
    const choices = body.choices as { message?: { content?: string } }[] | undefined;
    const text = choices?.[0]?.message?.content ?? "";
    const citations = Array.isArray(body.citations) ? (body.citations as string[]) : [];
    const modelReported = typeof body.model === "string" ? body.model : null;

    /* The text and citations are stored as their own fields; `raw` keeps everything else — usage,
       ids, search metadata, and anything Perplexity adds that we did not think to ask for. */
    const rest: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body)) {
      if (key !== "choices" && key !== "citations") rest[key] = value;
    }
    return { ok: true, text, citations, modelReported, raw: rest, latencyMs };
  } catch (error) {
    const latencyMs = Date.now() - started;
    const aborted = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      errorClass: aborted ? "timeout" : "network",
      detail: String(error).slice(0, 400),
      latencyMs,
    };
  } finally {
    clearTimeout(timer);
  }
}
