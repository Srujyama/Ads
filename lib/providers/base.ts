/**
 * The scaffolding every adapter wraps itself in: resolve injected dependencies, reject a malformed
 * conversation before it costs a call, then run one attempt under the retry policy.
 *
 * The request check is deliberately strict about one thing only — the conversation must end on a
 * user turn. §2 runs Stage B as a turn in the SAME conversation as Stage A, so a transcript ending
 * on an assistant turn means the caller lost track of the exchange, and every provider would either
 * error or, worse, silently answer the wrong question. Catching it here costs nothing; catching it
 * in the data costs a wave.
 */

import { withRetry } from "./http";
import {
  DEFAULT_MAX_OUTPUT_TOKENS,
  DEFAULT_RETRY,
  DEFAULT_TIMEOUT_MS,
  type AskRequest,
  type FetchLike,
  type ProviderDeps,
  type ProviderFailure,
  type ProviderResult,
  type RetryPolicy,
  type Turn,
} from "./types";

export type ResolvedDeps = {
  apiKey: string;
  fetchImpl: FetchLike;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  baseUrl: string;
};

export function resolveDeps(deps: ProviderDeps, defaultBaseUrl: string): ResolvedDeps {
  return {
    apiKey: deps.apiKey,
    fetchImpl: deps.fetchImpl ?? ((url, init) => fetch(url, init)),
    /*
     * Wall-clock time, injected. Latency is the one number here that CANNOT be deterministic — it
     * is a measurement of the outside world — but the tests still have to be, so the clock is a
     * dependency rather than a direct `Date.now()` call in the middle of the parsing code.
     */
    now: deps.now ?? (() => Date.now()),
    sleep: deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    baseUrl: deps.baseUrl ?? defaultBaseUrl,
  };
}

export type ResolvedRequest = {
  model: string;
  turns: Turn[];
  timeoutMs: number;
  maxOutputTokens: number;
  retry: RetryPolicy;
};

export function resolveRequest(request: AskRequest): ResolvedRequest {
  return {
    model: request.model,
    turns: request.turns,
    timeoutMs: request.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    maxOutputTokens: request.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
    retry: { ...DEFAULT_RETRY, ...request.retry },
  };
}

/** Why a request is unusable, or null. */
export function turnsProblem(turns: Turn[]): string | null {
  if (turns.length === 0) return "no turns: a capture needs at least the scenario prompt";
  const last = turns[turns.length - 1]!;
  if (last.role !== "user") return "conversation does not end on a user turn";
  for (const [index, turn] of turns.entries()) {
    if (turn.content.trim() === "") return `turn ${index} (${turn.role}) is empty`;
  }
  return null;
}

/**
 * A caller mistake, shaped exactly like a provider failure.
 *
 * It is classed `bad_request` because that is what it would have become had we sent it, and
 * `bad_request` is not retryable — so a malformed transcript fails once, loudly, instead of four
 * times slowly. `status` stays null: nothing was sent, and a fabricated 400 in the record would
 * later read as the provider's verdict rather than ours.
 */
export function localFailure(detail: string, errorClass: ProviderFailure["errorClass"] = "bad_request"): ProviderFailure {
  return { ok: false, errorClass, detail, status: null, retryAfterMs: null, latencyMs: 0, attempts: 1 };
}

export async function askWithRetry(
  request: AskRequest,
  deps: ResolvedDeps,
  once: (resolved: ResolvedRequest) => Promise<ProviderResult>,
): Promise<ProviderResult> {
  const resolved = resolveRequest(request);
  const problem = turnsProblem(resolved.turns);
  if (problem) return localFailure(problem);
  if (resolved.model.trim() === "") return localFailure("no model requested");
  if (!deps.apiKey) return localFailure("no API key configured", "auth");
  return withRetry(() => once(resolved), resolved.retry, deps.sleep);
}
