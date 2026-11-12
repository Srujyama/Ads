/**
 * ANTHROPIC — Messages (`POST /v1/messages`).
 *
 * Two things about this API shape the adapter. First, `max_tokens` is REQUIRED, so every capture
 * carries an explicit cap and the `truncated` flag is load-bearing here in a way it is not
 * elsewhere: an answer that hits the cap stops mid-sentence, and a Stage B answer that stops before
 * naming a product is indistinguishable from a refusal unless we record why it stopped.
 *
 * Second, the response content is a LIST of blocks, not a string. A plain text answer is one block;
 * an answer from a model that thinks first, or that used a server tool, is several. We concatenate
 * the `text` blocks in order and leave every other block in `raw`, so a later extraction version can
 * read thinking blocks or tool results without us having to have anticipated them today.
 *
 * Citations only appear when documents or the web-search tool are in play, neither of which the
 * measurement uses; we still read them if present, and `returnsCitations` stays false.
 */

import {
  asArray,
  asNonEmptyString,
  asRecord,
  asString,
  classifyStatus,
  dedupeCitations,
  postJson,
} from "./http";
import { askWithRetry, resolveDeps, type ResolvedDeps, type ResolvedRequest } from "./base";
import type {
  AskRequest,
  Citation,
  ParsedEnvelope,
  Provider,
  ProviderCapabilities,
  ProviderDeps,
  ProviderErrorClass,
  ProviderResult,
} from "./types";

const DEFAULT_BASE_URL = "https://api.anthropic.com/v1";
/** Pinned, not floating: the envelope shape is versioned by this header and we store the envelope. */
const API_VERSION = "2023-06-01";

export const ANTHROPIC_CAPABILITIES: ProviderCapabilities = {
  id: "anthropic",
  label: "Anthropic Claude",
  models: ["claude-opus-4-5", "claude-sonnet-4-5", "claude-haiku-4-5"],
  defaultModel: "claude-sonnet-4-5",
  returnsCitations: false,
  reportsModel: true,
  rateLimit: {
    dimensions: ["requests", "input_tokens", "output_tokens"],
    windowSeconds: 60,
    retryAfterHeaders: ["retry-after"],
    budgetHeaders: [
      "anthropic-ratelimit-requests-remaining",
      "anthropic-ratelimit-input-tokens-remaining",
      "anthropic-ratelimit-output-tokens-remaining",
    ],
    scope: "organisation",
  },
  apiKeyEnvVar: "ANTHROPIC_API_KEY",
  docs: "https://docs.anthropic.com/en/api/messages",
};

/**
 * 529 `overloaded_error` is Anthropic's "come back later", and the shared table would call it
 * `server` anyway — but only by accident of `>= 500`. Naming it here means a future change to the
 * shared table cannot quietly turn a retryable overload into something we stop retrying.
 */
function classifyAnthropic(status: number): ProviderErrorClass {
  if (status === 529) return "server";
  return classifyStatus(status);
}

export function createAnthropicProvider(deps: ProviderDeps): Provider {
  const resolvedDeps = resolveDeps(deps, DEFAULT_BASE_URL);
  return {
    capabilities: ANTHROPIC_CAPABILITIES,
    ask: (request: AskRequest) => askWithRetry(request, resolvedDeps, (resolved) => once(resolved, resolvedDeps)),
  };
}

async function once(request: ResolvedRequest, deps: ResolvedDeps): Promise<ProviderResult> {
  const outcome = await postJson({
    url: `${deps.baseUrl}/messages`,
    headers: { "x-api-key": deps.apiKey, "anthropic-version": API_VERSION },
    /* No temperature: §6 needs the sampling a shopper meets, not a decoder pinned for tidiness. */
    body: {
      model: request.model,
      max_tokens: request.maxOutputTokens,
      messages: request.turns.map((turn) => ({ role: turn.role, content: turn.content })),
    },
    timeoutMs: request.timeoutMs,
    fetchImpl: deps.fetchImpl,
    now: deps.now,
    retryAfterHeaders: ANTHROPIC_CAPABILITIES.rateLimit.retryAfterHeaders,
    classify: classifyAnthropic,
  });

  if (!outcome.ok) return { ...outcome, attempts: 1 };
  return { ...parseAnthropicBody(outcome.body), latencyMs: outcome.latencyMs, attempts: 1 };
}

export function parseAnthropicBody(body: unknown): ParsedEnvelope {
  const envelope = asRecord(body) ?? {};
  const blocks = asArray(envelope.content) ?? [];

  const parts: string[] = [];
  const citations: Citation[] = [];
  for (const block of blocks) {
    const record = asRecord(block);
    if (!record || record.type !== "text") continue;
    const text = asString(record.text);
    if (text) parts.push(text);
    citations.push(...readBlockCitations(record.citations));
  }

  const stopReason = asNonEmptyString(envelope.stop_reason);

  return {
    ok: true,
    /*
     * Joined with nothing between blocks. The API splits text at citation boundaries mid-sentence,
     * so inserting a separator would corrupt the response text — and the response text is hashed
     * into the record, which means a separator here is a permanent artefact of our transport.
     */
    text: parts.join(""),
    citations: dedupeCitations(citations),
    modelReported: asNonEmptyString(envelope.model),
    stopReason,
    truncated: stopReason === "max_tokens",
    raw: body,
  };
}

function readBlockCitations(value: unknown): Citation[] {
  const entries = asArray(value) ?? [];
  const citations: Citation[] = [];
  for (const entry of entries) {
    const record = asRecord(entry);
    const url = asNonEmptyString(record?.url);
    if (url) citations.push({ url, title: asNonEmptyString(record?.title) });
  }
  return citations;
}
