/**
 * COMPATIBILITY SHIM — the Perplexity adapter now lives in `lib/providers/perplexity.ts`.
 *
 * `scripts/run-wave.mts` was written against this module's `askPerplexity`, and a capture script
 * that has already produced real Sonar records is the last thing to rewrite in the same change that
 * generalises the provider layer. So the implementation moved and this signature stayed.
 *
 * The one visible difference is `citations`: the provider layer returns `{url, title}` because
 * three of the four providers carry titles, and this shim flattens back to the URL list the old
 * record shape declares. Nothing is lost — the full `search_results` array with its titles is in
 * `raw`, which the provider layer now stores whole.
 *
 * NEW CODE SHOULD IMPORT FROM `lib/providers`. This file exists so the move was not a rewrite.
 */

import { createPerplexityProvider } from "../providers/perplexity";
import type { ProviderErrorClass } from "./types";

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
  const provider = createPerplexityProvider({ apiKey });
  const result = await provider.ask({ model, turns, timeoutMs });
  if (!result.ok) {
    return { ok: false, errorClass: result.errorClass, detail: result.detail, latencyMs: result.latencyMs };
  }
  return {
    ok: true,
    text: result.text,
    citations: result.citations.map((citation) => citation.url),
    modelReported: result.modelReported,
    raw: result.raw,
    latencyMs: result.latencyMs,
  };
}
