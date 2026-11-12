/**
 * ONE INTERFACE FOR EVERY ASSISTANT WE MEASURE — docs/02-evaluation-standard.md §2, §4, §6.
 *
 * The runner must be able to ask OpenAI, Anthropic, Google and Perplexity the same two questions
 * and write the same canonical record for all of them. That is the whole reason this interface
 * exists, and it is also the reason the interface is small: §4 lists exactly what a capture has to
 * carry, and anything beyond that list is a field we would have to defend in an audit.
 *
 * THE CENTRAL RULE IS "CAPTURE, DO NOT NORMALISE".
 *
 * Each adapter lifts out the four things every provider genuinely has in common — the assistant's
 * text, the citations it chose to attach, the model string it reports, and how long it took — and
 * then hands the rest of the envelope back untouched in `raw`. Usage counters, request ids, search
 * metadata, safety verdicts, finish reasons we have not thought about yet: all of it survives
 * verbatim, because §4 makes raw artifacts append-only and a later extraction version is allowed
 * to read fields that today's code does not know exist. An SDK that tidies the envelope into its
 * own shape destroys precisely the thing we are storing, which is why every adapter here is a
 * `fetch` call and a careful read of the JSON.
 *
 * WHAT WE DELIBERATELY DO NOT SEND: no temperature, no top_p, no seed, no system prompt. §6
 * measures within-cell variance across repeats; pinning temperature to 0 would suppress the
 * sampling that variance is made of and we would end up measuring the decoder rather than the
 * assistant a shopper actually meets. The provider's own default is what a shopper gets, so the
 * provider's own default is what we capture. Every adapter repeats this where it builds its body,
 * because it is the single easiest thing for a future contributor to "fix".
 */

export type Role = "user" | "assistant";

/** A conversation turn. §2 runs both stages inside one conversation, so this is always a list. */
export type Turn = { role: Role; content: string };

/**
 * The normalised provider error class of §4 ("operations: latency, attempts, provider error
 * class"). Kept identical to `lib/runner/types.ts` on purpose — the runner writes this straight
 * into the record — but declared here so `lib/providers` does not depend on the runner it serves.
 */
export type ProviderErrorClass =
  | "rate_limit"
  | "timeout"
  | "server"
  | "auth"
  | "bad_request"
  | "network"
  | "unknown";

export const PROVIDER_ERROR_CLASSES: readonly ProviderErrorClass[] = [
  "rate_limit",
  "timeout",
  "server",
  "auth",
  "bad_request",
  "network",
  "unknown",
] as const;

/**
 * A source the assistant itself attached to its answer.
 *
 * `{url, title}` is the largest shape all four providers can actually fill: Perplexity gives urls
 * (and titles in `search_results`), OpenAI gives `url_citation` annotations, Gemini gives grounding
 * chunks, Anthropic gives citation blocks. The title is nullable because three of the four
 * sometimes omit it, and an empty string would later be indistinguishable from a real blank title.
 *
 * This is NOT the evidence record of §4 — evidence is a claim checked against a time-stamped
 * source, and that is the extractor's job. This is only "what the assistant said it read".
 */
export type Citation = { url: string; title: string | null };

export type RetryPolicy = {
  /** 1 means "do not retry". The default, because the caller usually owns pacing across a wave. */
  maxAttempts: number;
  /** Exponential base; the provider's own Retry-After always wins over this when it sends one. */
  baseDelayMs: number;
  maxDelayMs: number;
};

export const DEFAULT_RETRY: RetryPolicy = { maxAttempts: 1, baseDelayMs: 1_500, maxDelayMs: 60_000 };

export type AskRequest = {
  /**
   * The model identifier to request. Adapters do NOT validate it against `capabilities.models`:
   * an allowlist compiled into this file would go stale the week a provider ships a new model, and
   * refusing to measure a newly released assistant is a worse failure than a 400 from the provider.
   */
  model: string;
  /** Must be non-empty and must end on a user turn; anything else is a caller bug, not a capture. */
  turns: Turn[];
  timeoutMs?: number;
  /**
   * Anthropic requires an output cap; the others accept one. We set it high rather than leaving it
   * to a provider default because a truncated Stage B answer reads exactly like a refusal, and
   * `NoDecision` is a published metric (§5). `truncated` below is what keeps that honest.
   */
  maxOutputTokens?: number;
  retry?: Partial<RetryPolicy>;
};

export type ProviderSuccess = {
  ok: true;
  /** The assistant's text, concatenated across content blocks where a provider returns several. */
  text: string;
  citations: Citation[];
  /**
   * The model string the provider REPORTS, which is not the one we requested. Aliases resolve
   * ("sonar-pro" -> a dated build), routers substitute, and providers silently upgrade. A null here
   * means the envelope carried no model string at all: that is a finding about the provider, to be
   * recorded as null, never backfilled with `modelRequested`.
   */
  modelReported: string | null;
  /**
   * The provider's own stop/finish reason, verbatim and unmapped (`stop`, `end_turn`, `STOP`,
   * `max_tokens`, `SAFETY`, ...). Mapping these onto a shared vocabulary would throw away the
   * distinctions that make them worth recording.
   */
  stopReason: string | null;
  /**
   * True when the answer was cut off by the output cap rather than finished. Worth a top-level
   * field because it is the one envelope fact that can invalidate a whole evaluation: a Stage B
   * response that stopped mid-sentence must not be counted as a genuine `NoDecision`.
   */
  truncated: boolean;
  /**
   * The provider's entire decoded envelope, verbatim — INCLUDING the text lifted into `text` above.
   *
   * The alternative was to subtract the text-bearing container (`choices`, `content`, `candidates`)
   * and store only the remainder, which is what the first Perplexity adapter did. Storing the whole
   * thing costs roughly double the bytes per record, and buys two things worth more than the disk:
   * a re-parse of the raw artifact can reproduce `text` exactly, which is how an auditor checks the
   * extraction against the artifact (§4); and no subtraction decision made by capture code today
   * can silently remove a field a later extraction version needs, because capture makes no
   * subtraction decision at all.
   */
  raw: unknown;
  latencyMs: number;
  /** Attempts made to obtain THIS result, including the successful one. Never zero. */
  attempts: number;
};

export type ProviderFailure = {
  ok: false;
  errorClass: ProviderErrorClass;
  /** Truncated provider text; enough to debug, short enough to keep a JSONL line readable. */
  detail: string;
  /** Null when the call never reached a response at all (DNS, socket, abort). */
  status: number | null;
  /** Parsed from Retry-After / provider-specific reset headers when present. */
  retryAfterMs: number | null;
  latencyMs: number;
  attempts: number;
};

export type ProviderResult = ProviderSuccess | ProviderFailure;

/**
 * How a provider throttles. This is documentation with a machine-readable edge: the runner uses
 * `retryAfterHeaders` to learn how long to wait, and a human uses the rest to decide how to pace a
 * wave. It is not a client-side limiter — we have never hit a limit these numbers would have
 * predicted, and a limiter tuned from stale documentation fails in the direction of not measuring.
 */
export type RateLimitShape = {
  /** What the provider counts against you. */
  dimensions: readonly ("requests" | "input_tokens" | "output_tokens" | "total_tokens")[];
  /** The window the provider states, for pacing. Null when the provider documents no fixed window. */
  windowSeconds: number | null;
  /** Response headers that carry a wait, in the order we trust them. */
  retryAfterHeaders: readonly string[];
  /** Headers that carry remaining budget, worth logging when a wave starts throttling. */
  budgetHeaders: readonly string[];
  /** Whether limits are per API key, per organisation, or per project. */
  scope: "key" | "organisation" | "project";
};

export type ProviderId = "openai" | "anthropic" | "google" | "perplexity" | "copilot";

export type ProviderCapabilities = {
  id: ProviderId;
  /** Display name as the vendor writes it; goes on the site next to the number. */
  label: string;
  /**
   * Model identifiers we have actually run. Advisory, not a gate (see `AskRequest.model`), and
   * kept short on purpose: a list of every model a vendor has ever shipped is a list nobody
   * maintains.
   */
  models: readonly string[];
  defaultModel: string;
  /** Whether the provider attaches sources to an ordinary answer, with no tool configuration. */
  returnsCitations: boolean;
  /** Whether the envelope echoes a model string at all. False means `modelReported` is always null. */
  reportsModel: boolean;
  rateLimit: RateLimitShape;
  /** The environment variable the runner reads the key from. */
  apiKeyEnvVar: string;
  /** The vendor documentation this adapter was written against. */
  docs: string;
};

export interface Provider {
  readonly capabilities: ProviderCapabilities;
  ask(request: AskRequest): Promise<ProviderResult>;
}

/** Injected so tests never touch the network and latency is deterministic. */
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export type ProviderDeps = {
  apiKey: string;
  /** Defaults to the global `fetch`. Tests pass a stub; there are no SDKs to mock. */
  fetchImpl?: FetchLike;
  /** Milliseconds since epoch. Only ever used for latency and Retry-After dates. */
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** Overrides the endpoint for a proxy or a regional host. */
  baseUrl?: string;
};

export const DEFAULT_TIMEOUT_MS = 90_000;
export const DEFAULT_MAX_OUTPUT_TOKENS = 4_096;

/**
 * What an adapter's envelope parser produces, before latency and attempts are attached.
 *
 * Split out so the parsing of each provider's JSON can be unit-tested against a recorded body with
 * no clock, no fetch and no retry loop in the way — the parsers are where the subtle bugs live
 * (a null content, a missing candidate, a citation array that is sometimes strings and sometimes
 * objects), and they are pure functions of the body.
 */
export type ParsedEnvelope = Omit<ProviderSuccess, "latencyMs" | "attempts">;
