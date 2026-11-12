/**
 * PERPLEXITY SONAR — `POST /chat/completions`.
 *
 * Moved here from `lib/runner/perplexity.ts` and conformed to the shared `Provider` interface;
 * `lib/runner/perplexity.ts` is now a thin compatibility shim so `scripts/run-wave.mts` keeps
 * working unchanged.
 *
 * Sonar speaks the OpenAI chat-completions shape, so the body is near-identical to the OpenAI
 * adapter's — but the two are NOT shared. They diverge exactly where it matters: Sonar returns
 * citations on every answer with no configuration, carries `search_results` alongside them, and
 * rejects `max_completion_tokens` in favour of `max_tokens`. A single "OpenAI-compatible" adapter
 * parameterised over those differences would be one file that has to be right about two providers
 * at once, and when one of them changes the other's captures are the collateral.
 *
 * WHY THIS PROVIDER FIRST: the Sonar API family sunsets 2026-09-27. Every other assistant we
 * measure will still answer in October. This one will not, so its wave is the only part of the
 * schedule that cannot be moved.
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

const DEFAULT_BASE_URL = "https://api.perplexity.ai";

export const PERPLEXITY_CAPABILITIES: ProviderCapabilities = {
  id: "perplexity",
  label: "Perplexity",
  models: ["sonar", "sonar-pro", "sonar-reasoning", "sonar-reasoning-pro"],
  defaultModel: "sonar-pro",
  /* The only one of the four that cites by default — every answer is search-grounded. */
  returnsCitations: true,
  reportsModel: true,
  rateLimit: {
    dimensions: ["requests"],
    windowSeconds: 60,
    retryAfterHeaders: ["retry-after"],
    budgetHeaders: [],
    scope: "key",
  },
  apiKeyEnvVar: "PERPLEXITY_API_KEY",
  docs: "https://docs.perplexity.ai/api-reference/chat-completions-post",
};

export function createPerplexityProvider(deps: ProviderDeps): Provider {
  const resolvedDeps = resolveDeps(deps, DEFAULT_BASE_URL);
  return {
    capabilities: PERPLEXITY_CAPABILITIES,
    ask: (request: AskRequest) => askWithRetry(request, resolvedDeps, (resolved) => once(resolved, resolvedDeps)),
  };
}

async function once(request: ResolvedRequest, deps: ResolvedDeps): Promise<ProviderResult> {
  const outcome = await postJson({
    url: `${deps.baseUrl}/chat/completions`,
    headers: { Authorization: `Bearer ${deps.apiKey}` },
    /*
     * `temperature` is NOT pinned to 0. §6 measures within-cell variance across repeats, and a run
     * that suppressed sampling would measure the decoder rather than the assistant a shopper
     * actually meets. The provider default is what a shopper gets, so it is what we capture.
     */
    body: {
      model: request.model,
      messages: request.turns.map((turn) => ({ role: turn.role, content: turn.content })),
      max_tokens: request.maxOutputTokens,
    },
    timeoutMs: request.timeoutMs,
    fetchImpl: deps.fetchImpl,
    now: deps.now,
    retryAfterHeaders: PERPLEXITY_CAPABILITIES.rateLimit.retryAfterHeaders,
  });

  if (!outcome.ok) return { ...outcome, attempts: 1 };
  return { ...parsePerplexityBody(outcome.body), latencyMs: outcome.latencyMs, attempts: 1 };
}

export function parsePerplexityBody(body: unknown): ParsedEnvelope {
  const envelope = asRecord(body) ?? {};
  const choices = asArray(envelope.choices) ?? [];
  const first = asRecord(choices[0]) ?? {};
  const message = asRecord(first.message) ?? {};
  const finish = asNonEmptyString(first.finish_reason);

  return {
    ok: true,
    text: asString(message.content) ?? "",
    /*
     * Two citation carriers, and they are not redundant: `search_results` has titles, `citations`
     * is a bare URL list kept for backwards compatibility. Reading both and deduplicating by URL
     * means a response that carries only the legacy field still yields evidence, and one that
     * carries both does not double-count.
     */
    citations: dedupeCitations([...readSearchResults(envelope.search_results), ...readUrlList(envelope.citations)]),
    modelReported: asNonEmptyString(envelope.model),
    stopReason: finish,
    truncated: finish === "length",
    raw: body,
  };
}

function readSearchResults(value: unknown): Citation[] {
  const results = asArray(value) ?? [];
  const citations: Citation[] = [];
  for (const entry of results) {
    const record = asRecord(entry);
    const url = asNonEmptyString(record?.url);
    if (url) citations.push({ url, title: asNonEmptyString(record?.title) });
  }
  return citations;
}

function readUrlList(value: unknown): Citation[] {
  const entries = asArray(value) ?? [];
  const citations: Citation[] = [];
  for (const entry of entries) {
    const url = asNonEmptyString(entry);
    if (url) citations.push({ url, title: null });
  }
  return citations;
}
