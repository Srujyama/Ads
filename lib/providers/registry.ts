/**
 * THE REGISTRY — ask for a provider by id, get back its capabilities and a way to call it.
 *
 * A runner should not import five adapter modules and switch on a string; it should name a platform
 * and be handed something that can answer. This file is that lookup, and it is also where two
 * decisions live that are easy to get wrong.
 *
 * DECISION 1 — provider id is the VENDOR API, platform id is the SURFACE.
 *
 * The corpus publishes platforms as `chatgpt`, `gemini`, `claude`, `perplexity`, `copilot`: those
 * name what a shopper opens. This module's ids name whose API we called: `openai`, `anthropic`,
 * `google`, `perplexity`. They are deliberately different words, because an API capture is NOT the
 * consumer surface — different system prompt, different retrieval, different model routing, often a
 * different answer — and docs/01-strategy.md forbids presenting one as the other. Every record made
 * through this registry must carry `surface: "api"`, and a comparison between an API capture and a
 * consumer-web capture is a comparison across surfaces, which §6's paired designs do not license.
 * `platformToProvider` exists so a runner can go from the published platform to the API we would
 * use, and it is a one-way convenience, not an assertion that the two are equivalent.
 *
 * DECISION 2 — an unavailable provider is an entry, not an absence.
 *
 * Copilot has no measurable API (see `copilot.ts`). It stays in the registry as an explicit
 * unavailable record, so asking for it fails with the reason rather than with "unknown provider".
 */

import { COPILOT_UNAVAILABLE, type UnavailableProvider } from "./copilot";
import { ANTHROPIC_CAPABILITIES, createAnthropicProvider } from "./anthropic";
import { GEMINI_CAPABILITIES, createGeminiProvider } from "./gemini";
import { OPENAI_CAPABILITIES, createOpenAIProvider } from "./openai";
import { PERPLEXITY_CAPABILITIES, createPerplexityProvider } from "./perplexity";
import type { Provider, ProviderCapabilities, ProviderDeps, ProviderId } from "./types";

/** The providers with a working adapter. `copilot` is deliberately not one of them. */
export type AvailableProviderId = Exclude<ProviderId, "copilot">;

type Entry = {
  capabilities: ProviderCapabilities;
  create: (deps: ProviderDeps) => Provider;
};

const REGISTRY: Record<AvailableProviderId, Entry> = {
  openai: { capabilities: OPENAI_CAPABILITIES, create: createOpenAIProvider },
  anthropic: { capabilities: ANTHROPIC_CAPABILITIES, create: createAnthropicProvider },
  google: { capabilities: GEMINI_CAPABILITIES, create: createGeminiProvider },
  perplexity: { capabilities: PERPLEXITY_CAPABILITIES, create: createPerplexityProvider },
};

export const UNAVAILABLE_PROVIDERS: Record<"copilot", UnavailableProvider> = {
  copilot: COPILOT_UNAVAILABLE,
};

export const AVAILABLE_PROVIDER_IDS = Object.keys(REGISTRY) as AvailableProviderId[];

export function isAvailableProvider(id: string): id is AvailableProviderId {
  return Object.prototype.hasOwnProperty.call(REGISTRY, id);
}

/** Every adapter's capabilities, for a methodology page or a wave plan. Order is stable. */
export function listProviderCapabilities(): ProviderCapabilities[] {
  return AVAILABLE_PROVIDER_IDS.map((id) => REGISTRY[id].capabilities);
}

export function capabilitiesFor(id: AvailableProviderId): ProviderCapabilities {
  return REGISTRY[id].capabilities;
}

/**
 * Thrown rather than returned as a null, because every caller of `createProvider` is a wave that is
 * about to spend money and cannot sensibly continue with a provider it could not build. The message
 * carries the reason — an operator who asks for `copilot` should learn why it is not there, not
 * that they typed it wrong.
 */
export class UnknownProviderError extends Error {
  constructor(id: string, detail: string) {
    super(`provider "${id}": ${detail}`);
    this.name = "UnknownProviderError";
  }
}

export function createProvider(id: string, deps: ProviderDeps): Provider {
  if (isAvailableProvider(id)) return REGISTRY[id].create(deps);
  const unavailable = id in UNAVAILABLE_PROVIDERS ? UNAVAILABLE_PROVIDERS[id as "copilot"] : null;
  if (unavailable) {
    throw new UnknownProviderError(id, `no adapter. ${unavailable.reason} Unblocked by: ${unavailable.unblockedBy}`);
  }
  throw new UnknownProviderError(id, `not in the registry. Known: ${AVAILABLE_PROVIDER_IDS.join(", ")}`);
}

/**
 * Build from the environment, reading the key from the variable the adapter declares.
 *
 * `env` is passed in rather than read from `process.env` here so the function stays pure and the
 * test does not have to mutate a global. A missing key throws BEFORE any call is made: discovering
 * at record 400 of a wave that the key was never set is the expensive version of this error.
 */
export function createProviderFromEnv(
  id: string,
  env: Record<string, string | undefined>,
  overrides: Omit<ProviderDeps, "apiKey"> = {},
): Provider {
  if (!isAvailableProvider(id)) return createProvider(id, { apiKey: "", ...overrides });
  const variable = REGISTRY[id].capabilities.apiKeyEnvVar;
  const apiKey = env[variable];
  if (!apiKey) throw new UnknownProviderError(id, `${variable} is not set`);
  return REGISTRY[id].create({ apiKey, ...overrides });
}

/**
 * Published platform id -> the vendor API we would call to approximate it. See DECISION 1: this is
 * a routing convenience, not a claim that the API answers like the surface.
 */
export const PLATFORM_TO_PROVIDER: Record<string, ProviderId> = {
  chatgpt: "openai",
  claude: "anthropic",
  gemini: "google",
  perplexity: "perplexity",
  copilot: "copilot",
};

export function providerForPlatform(platformId: string): ProviderId | null {
  return PLATFORM_TO_PROVIDER[platformId] ?? null;
}
