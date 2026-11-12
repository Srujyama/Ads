/**
 * OPENAI — chat completions (`POST /v1/chat/completions`).
 *
 * Chat completions rather than the Responses API on purpose: it is the shape every other adapter
 * here is closest to, it is what a third-party integration of ChatGPT overwhelmingly uses, and its
 * envelope is stable enough that a capture made today will still parse in a year. The cost of that
 * choice is that anything Responses-only (server-side tool state, stored conversations) is out of
 * reach — we do not use those, and if we ever measure a browsing-enabled ChatGPT surface it will
 * need its own adapter and its own surface label rather than a flag on this one.
 *
 * Citations: a plain chat completion has none. When a web-search-enabled model answers, the message
 * carries `annotations[].url_citation`, and we read them if they are there. `returnsCitations` is
 * false because the capability is not the default — recording it as true would let a reader infer
 * that a citation-free OpenAI answer meant the assistant cited nothing, when it means we did not
 * ask for search.
 */

import { asArray, asNonEmptyString, asRecord, asString, dedupeCitations, postJson } from "./http";
import { askWithRetry, resolveDeps, type ResolvedDeps, type ResolvedRequest } from "./base";
import type {
  AskRequest,
  Citation,
  ParsedEnvelope,
  Provider,
  ProviderCapabilities,
  ProviderDeps,
  ProviderResult,
} from "./types";

const DEFAULT_BASE_URL = "https://api.openai.com/v1";

export const OPENAI_CAPABILITIES: ProviderCapabilities = {
  id: "openai",
  label: "OpenAI ChatGPT",
  /* Advisory, not a gate: `ask` sends whatever string it is given (see AskRequest.model). */
  models: ["gpt-5", "gpt-5-mini", "gpt-4.1", "gpt-4o"],
  defaultModel: "gpt-4.1",
  returnsCitations: false,
  reportsModel: true,
  rateLimit: {
    dimensions: ["requests", "total_tokens"],
    windowSeconds: 60,
    retryAfterHeaders: ["retry-after", "x-ratelimit-reset-requests"],
    budgetHeaders: ["x-ratelimit-remaining-requests", "x-ratelimit-remaining-tokens"],
    scope: "project",
  },
  apiKeyEnvVar: "OPENAI_API_KEY",
  docs: "https://platform.openai.com/docs/api-reference/chat",
};

export function createOpenAIProvider(deps: ProviderDeps): Provider {
  const resolvedDeps = resolveDeps(deps, DEFAULT_BASE_URL);
  return {
    capabilities: OPENAI_CAPABILITIES,
    ask: (request: AskRequest) => askWithRetry(request, resolvedDeps, (resolved) => once(resolved, resolvedDeps)),
  };
}

async function once(request: ResolvedRequest, deps: ResolvedDeps): Promise<ProviderResult> {
  const outcome = await postJson({
    url: `${deps.baseUrl}/chat/completions`,
    headers: { Authorization: `Bearer ${deps.apiKey}` },
    /*
     * No temperature, no top_p, no seed — §6 measures the sampling variance a shopper is exposed
     * to, and pinning it would measure the decoder instead. `max_completion_tokens` is the current
     * spelling; `max_tokens` is deprecated and rejected outright by the reasoning models.
     */
    body: {
      model: request.model,
      messages: request.turns.map((turn) => ({ role: turn.role, content: turn.content })),
      max_completion_tokens: request.maxOutputTokens,
    },
    timeoutMs: request.timeoutMs,
    fetchImpl: deps.fetchImpl,
    now: deps.now,
    retryAfterHeaders: OPENAI_CAPABILITIES.rateLimit.retryAfterHeaders,
  });

  if (!outcome.ok) return { ...outcome, attempts: 1 };
  return { ...parseOpenAIBody(outcome.body), latencyMs: outcome.latencyMs, attempts: 1 };
}

export function parseOpenAIBody(body: unknown): ParsedEnvelope {
  const envelope = asRecord(body) ?? {};
  const choices = asArray(envelope.choices) ?? [];
  const first = asRecord(choices[0]) ?? {};
  const message = asRecord(first.message) ?? {};

  /*
   * `content` is legitimately null on a refusal and on a response that spent its whole budget on
   * reasoning tokens. Empty string is the right capture — the call succeeded, the assistant said
   * nothing usable — and the extractor turns that into NoDecision rather than dropping the cell.
   */
  const text = asString(message.content) ?? "";
  const finish = asNonEmptyString(first.finish_reason);

  return {
    ok: true,
    text,
    citations: readAnnotations(message.annotations),
    modelReported: asNonEmptyString(envelope.model),
    stopReason: finish,
    /* `length` is OpenAI's spelling of "I ran out of room", the one finish reason that voids a capture. */
    truncated: finish === "length",
    raw: body,
  };
}

function readAnnotations(value: unknown): Citation[] {
  const annotations = asArray(value) ?? [];
  const citations: Citation[] = [];
  for (const entry of annotations) {
    const record = asRecord(entry);
    const cite = asRecord(record?.url_citation);
    const url = asNonEmptyString(cite?.url);
    if (url) citations.push({ url, title: asNonEmptyString(cite?.title) });
  }
  return dedupeCitations(citations);
}
