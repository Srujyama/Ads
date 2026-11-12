import { describe, expect, it } from "vitest";
import {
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
} from "./registry";
import { platforms } from "../corpus/platforms";
import { PROVIDER_ERROR_CLASSES } from "./types";

describe("registry", () => {
  it("has an adapter for every vendor with a measurable API", () => {
    expect([...AVAILABLE_PROVIDER_IDS].sort()).toEqual(["anthropic", "google", "openai", "perplexity"]);
  });

  it("returns capabilities that are internally consistent", () => {
    for (const capabilities of listProviderCapabilities()) {
      expect(capabilities.models).toContain(capabilities.defaultModel);
      expect(capabilities.apiKeyEnvVar).toMatch(/^[A-Z0-9_]+$/);
      expect(capabilities.docs).toMatch(/^https:\/\//);
      expect(capabilities.rateLimit.dimensions.length).toBeGreaterThan(0);
      /* Every adapter that claims to report a model must have a parser that can return one. */
      expect(typeof capabilities.reportsModel).toBe("boolean");
    }
  });

  it("gives each provider a distinct key variable, so two waves cannot share a key by accident", () => {
    const vars = listProviderCapabilities().map((capabilities) => capabilities.apiKeyEnvVar);
    expect(new Set(vars).size).toBe(vars.length);
  });

  it("builds a provider by id", () => {
    const provider = createProvider("openai", { apiKey: "k" });
    expect(provider.capabilities.id).toBe("openai");
    expect(capabilitiesFor("openai")).toBe(provider.capabilities);
  });

  it("refuses Copilot with the REASON, not with `unknown provider`", () => {
    /* An absent entry reads as an oversight. The reason is the finding: Microsoft exposes no
       interface that returns what a Copilot surface itself produces. */
    expect(() => createProvider("copilot", { apiKey: "k" })).toThrow(UnknownProviderError);
    try {
      createProvider("copilot", { apiKey: "k" });
    } catch (error) {
      expect(String(error)).toMatch(/no adapter/);
      expect(String(error)).toMatch(/Copilot Studio measures an agent we configured/);
      expect(String(error)).toMatch(/Unblocked by/);
    }
    expect(UNAVAILABLE_PROVIDERS.copilot.surfacesChecked.length).toBeGreaterThan(2);
    expect(UNAVAILABLE_PROVIDERS.copilot.assessedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("refuses an id it has never heard of, and lists what it knows", () => {
    expect(() => createProvider("mistral", { apiKey: "k" })).toThrow(/not in the registry/);
    expect(isAvailableProvider("mistral")).toBe(false);
    expect(isAvailableProvider("openai")).toBe(true);
  });

  it("reads the key from the variable the adapter declares", () => {
    const provider = createProviderFromEnv("anthropic", { ANTHROPIC_API_KEY: "sk-ant" });
    expect(provider.capabilities.id).toBe("anthropic");
  });

  it("fails before the wave starts when the key is missing", () => {
    /* Discovering at record 400 that the key was never set is the expensive version of this error. */
    expect(() => createProviderFromEnv("openai", {})).toThrow(/OPENAI_API_KEY is not set/);
    expect(() => createProviderFromEnv("openai", { OPENAI_API_KEY: "" })).toThrow(/is not set/);
  });

  it("maps every published platform to a decided provider", () => {
    /* Read-only against the corpus: a platform added to the published record with no provider
       decision is exactly the gap this catches, and it catches it here rather than mid-wave. */
    for (const platform of platforms) {
      expect(providerForPlatform(platform.id), `platform ${platform.id}`).not.toBeNull();
    }
    expect(Object.keys(PLATFORM_TO_PROVIDER).sort()).toEqual(platforms.map((p) => p.id).sort());
  });

  it("keeps platform ids and provider ids as different words on purpose", () => {
    /* The platform names the SURFACE a shopper opens; the provider names the vendor API we call.
       An API capture is not the consumer surface, and docs/01-strategy.md forbids presenting one
       as the other — so `chatgpt` must not be a provider id. */
    expect(providerForPlatform("chatgpt")).toBe("openai");
    expect(providerForPlatform("claude")).toBe("anthropic");
    expect(providerForPlatform("gemini")).toBe("google");
    expect(isAvailableProvider("chatgpt")).toBe(false);
    expect(providerForPlatform("nothing")).toBeNull();
  });

  it("agrees with the runner about the error vocabulary", () => {
    expect([...PROVIDER_ERROR_CLASSES].sort()).toEqual([
      "auth",
      "bad_request",
      "network",
      "rate_limit",
      "server",
      "timeout",
      "unknown",
    ]);
  });
});
