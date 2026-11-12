/**
 * THE PARTS EVERY ADAPTER SHARES — one POST, one clock, one error vocabulary.
 *
 * Four adapters classifying HTTP status codes four times is four chances to disagree about what a
 * 429 means, and `errorClass` is a published operations field (§4): the provider-failure rate on
 * the site is computed from it. So the classification lives here, once, and each adapter only adds
 * the corrections its provider genuinely needs (Anthropic's 529, Google's 400-for-a-bad-key).
 */

import type { FetchLike, ProviderErrorClass, ProviderResult, RetryPolicy } from "./types";

/** Status -> error class. The shared baseline; adapters may override per their own documentation. */
export function classifyStatus(status: number): ProviderErrorClass {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limit";
  /*
   * 408 and 504 are timeouts on someone else's clock, which is operationally the same event as our
   * own AbortController firing: the request may well have been served, we just do not have it.
   * Grouping them keeps "timeout" meaning "no answer arrived in time" regardless of who noticed.
   */
  if (status === 408 || status === 504) return "timeout";
  if (status >= 500) return "server";
  if (status >= 400) return "bad_request";
  return "unknown";
}

/**
 * Retry-After comes in two documented forms: delay-seconds and an HTTP-date. Providers send the
 * first; CDNs and proxies in front of them sometimes send the second, and a wave that ignored the
 * date form would hammer a gateway that had politely told it to wait a minute.
 */
export function parseRetryAfter(value: string | null, nowMs: number): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed) * 1000);
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return null;
  /* A date already in the past means "retry now", not "retry 30s ago". */
  return Math.max(0, at - nowMs);
}

/** First header present wins; providers disagree on the name and some send several. */
export function retryAfterFrom(headers: Headers, names: readonly string[], nowMs: number): number | null {
  for (const name of names) {
    const parsed = parseRetryAfter(headers.get(name), nowMs);
    if (parsed !== null) return parsed;
  }
  return null;
}

export type HttpOutcome =
  | { ok: true; status: number; body: unknown; headers: Headers; latencyMs: number }
  | {
      ok: false;
      errorClass: ProviderErrorClass;
      status: number | null;
      detail: string;
      retryAfterMs: number | null;
      latencyMs: number;
    };

/**
 * One JSON POST with a hard deadline.
 *
 * The timeout is an AbortController rather than a `Promise.race`, because a raced request keeps
 * streaming a body nobody reads; over a wave of thousands of calls that is a slow leak in a
 * long-lived process. An abort is reported as `timeout`, and any other thrown error as `network` —
 * the distinction matters because the runner retries both but an operator reads them differently.
 */
export async function postJson(request: {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  timeoutMs: number;
  fetchImpl: FetchLike;
  now: () => number;
  retryAfterHeaders: readonly string[];
  /** Adapters that need a non-default mapping (Anthropic 529, Google auth-as-400) pass one. */
  classify?: (status: number, body: string) => ProviderErrorClass;
}): Promise<HttpOutcome> {
  const started = request.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), request.timeoutMs);
  try {
    const response = await request.fetchImpl(request.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...request.headers },
      body: JSON.stringify(request.body),
      signal: controller.signal,
    });
    const latencyMs = request.now() - started;
    const retryAfterMs = retryAfterFrom(response.headers, request.retryAfterHeaders, request.now());

    if (!response.ok) {
      const detail = await readTextSafely(response);
      const classify = request.classify ?? classifyStatus;
      return {
        ok: false,
        errorClass: classify(response.status, detail),
        status: response.status,
        detail: `${response.status} ${detail}`.slice(0, DETAIL_LIMIT),
        retryAfterMs,
        latencyMs,
      };
    }

    const text = await readTextSafely(response);
    try {
      return { ok: true, status: response.status, body: JSON.parse(text) as unknown, headers: response.headers, latencyMs };
    } catch {
      /*
       * A 200 that is not JSON is almost always something between us and the provider — a captive
       * portal, a proxy error page, a truncated body. It is not the assistant's answer, so it must
       * never be stored as one; `server` is retryable, which is the behaviour we want.
       */
      return {
        ok: false,
        errorClass: "server",
        status: response.status,
        detail: `200 non-JSON body: ${text.slice(0, 200)}`,
        retryAfterMs,
        latencyMs,
      };
    }
  } catch (error) {
    const latencyMs = request.now() - started;
    const aborted = error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
    return {
      ok: false,
      errorClass: aborted ? "timeout" : "network",
      status: null,
      detail: String(error).slice(0, DETAIL_LIMIT),
      retryAfterMs: null,
      latencyMs,
    };
  } finally {
    clearTimeout(timer);
  }
}

const DETAIL_LIMIT = 400;

async function readTextSafely(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

/** The classes where trying again can plausibly change the answer. Auth and bad_request cannot. */
export const RETRYABLE: readonly ProviderErrorClass[] = ["rate_limit", "server", "timeout", "network"];

/**
 * Retry around a single-attempt call.
 *
 * `latencyMs` on the returned result is the LAST attempt's, not the sum. Two readings were
 * possible; the sum answers "what did this evaluation cost us", the last answers "how fast did the
 * assistant respond", and §4 records latency next to the response, so the response's own latency is
 * the one that belongs in the record. `attempts` is what carries the cost.
 */
export async function withRetry(
  once: () => Promise<ProviderResult>,
  policy: RetryPolicy,
  sleep: (ms: number) => Promise<void>,
): Promise<ProviderResult> {
  let attempts = 0;
  for (;;) {
    const result = await once();
    attempts += 1;
    if (result.ok) return { ...result, attempts };
    if (attempts >= policy.maxAttempts || !RETRYABLE.includes(result.errorClass)) {
      return { ...result, attempts };
    }
    /* The provider's own Retry-After beats our guess: it knows when the window resets. */
    const backoff = policy.baseDelayMs * 2 ** (attempts - 1);
    await sleep(Math.min(result.retryAfterMs ?? backoff, policy.maxDelayMs));
  }
}

/* ---- narrowing helpers ------------------------------------------------------------------------
 * Hand-written rather than a schema library, because the point of these adapters is that an
 * unexpected field is PRESERVED, not rejected. A validator that threw on an unknown key would
 * discard exactly the responses most worth having.
 */

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function asArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

export function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** Non-empty strings only: a provider that sends `"model": ""` has told us nothing. */
export function asNonEmptyString(value: unknown): string | null {
  const s = asString(value);
  return s !== null && s.trim() !== "" ? s : null;
}

/** Deduplicates citations by URL, keeping the first title we saw for each. */
export function dedupeCitations(
  citations: { url: string; title: string | null }[],
): { url: string; title: string | null }[] {
  const seen = new Map<string, { url: string; title: string | null }>();
  for (const citation of citations) {
    if (!citation.url) continue;
    const existing = seen.get(citation.url);
    if (!existing) seen.set(citation.url, citation);
    else if (existing.title === null && citation.title !== null) seen.set(citation.url, citation);
  }
  return [...seen.values()];
}
