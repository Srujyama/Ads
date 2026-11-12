/**
 * The public surface of `lib/providers`.
 *
 * Downstream code (the runner, the canary series, anything that captures) should import from here
 * and never reach into an adapter module directly: the adapters are allowed to change shape as
 * vendors change theirs, and this file is the promise that does not.
 */

export type {
  AskRequest,
  Citation,
  FetchLike,
  ParsedEnvelope,
  Provider,
  ProviderCapabilities,
  ProviderDeps,
  ProviderErrorClass,
  ProviderFailure,
  ProviderId,
  ProviderResult,
  ProviderSuccess,
  RateLimitShape,
  RetryPolicy,
  Role,
  Turn,
} from "./types";
export {
  DEFAULT_MAX_OUTPUT_TOKENS,
  DEFAULT_RETRY,
  DEFAULT_TIMEOUT_MS,
  PROVIDER_ERROR_CLASSES,
} from "./types";

export {
  AVAILABLE_PROVIDER_IDS,
  PLATFORM_TO_PROVIDER,
  UNAVAILABLE_PROVIDERS,
  UnknownProviderError,
  capabilitiesFor,
  createProvider,
  createProviderFromEnv,
  isAvailableProvider,
  listProviderCapabilities,
  providerForPlatform,
  type AvailableProviderId,
} from "./registry";

export { COPILOT_UNAVAILABLE, type UnavailableProvider } from "./copilot";

/* The adapters themselves, for a caller that genuinely wants one provider and no registry. */
export { ANTHROPIC_CAPABILITIES, createAnthropicProvider, parseAnthropicBody } from "./anthropic";
export { GEMINI_CAPABILITIES, createGeminiProvider, parseGeminiBody } from "./gemini";
export { OPENAI_CAPABILITIES, createOpenAIProvider, parseOpenAIBody } from "./openai";
export { PERPLEXITY_CAPABILITIES, createPerplexityProvider, parsePerplexityBody } from "./perplexity";

export { RETRYABLE, classifyStatus, parseRetryAfter } from "./http";
