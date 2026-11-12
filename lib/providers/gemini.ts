/**
 * GOOGLE GEMINI — `POST /v1beta/models/{model}:generateContent`.
 *
 * Three things here differ from every other adapter and each one is a place a capture could go
 * quietly wrong.
 *
 * 1. The assistant role is spelled `model`, not `assistant`. A transcript sent with the wrong role
 *    name is rejected, or worse, accepted and misread, so the mapping happens in one place and is
 *    tested in both directions.
 * 2. The model string comes back as `modelVersion`, not `model`, and it is usually MORE specific
 *    than what we asked for ("gemini-2.5-flash" -> a dated build). That difference is exactly what
 *    §4 wants recorded, which is why `modelReported` exists at all.
 * 3. A prompt blocked by a safety filter returns 200 with NO candidates and a `promptFeedback.
 *    blockReason`. That is not an infrastructure failure — it is the assistant declining, which is
 *    a real observation about what a shopper would experience. We therefore return a SUCCESS with
 *    empty text and the block reason as `stopReason`. Classing it as an error would move the cell
 *    out of the live denominator (§5) and quietly flatter the no-decision rate.
 *
 * Citations: Gemini attaches `groundingMetadata` when the answer is grounded in search. The
 * grounding URIs are Google redirect links rather than publisher URLs; we store them as given
 * because resolving a redirect is a network call with its own failure mode and belongs in the
 * evidence extractor, not in capture.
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
  Role,
  Turn,
} from "./types";

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export const GEMINI_CAPABILITIES: ProviderCapabilities = {
  id: "google",
  label: "Google Gemini",
  models: ["gemini-2.5-pro", "gemini-2.5-flash"],
  defaultModel: "gemini-2.5-flash",
  /* True: grounding metadata comes back on ordinary answers from the search-grounded models. */
  returnsCitations: true,
  reportsModel: true,
  rateLimit: {
    dimensions: ["requests", "input_tokens"],
    windowSeconds: 60,
    retryAfterHeaders: ["retry-after"],
    budgetHeaders: [],
    scope: "project",
  },
  apiKeyEnvVar: "GEMINI_API_KEY",
  docs: "https://ai.google.dev/api/generate-content",
};

/**
 * Google returns 400 INVALID_ARGUMENT for a malformed key, where every other provider returns 401.
 * Left as `bad_request` would send an operator hunting through the prompt for a fault that is in
 * the environment, and `bad_request` is not retryable, so the wave would fail fast for the right
 * reason under the wrong name. The body text is the only signal available.
 */
function classifyGemini(status: number, body: string): ProviderErrorClass {
  if (status === 400 && /API[_ ]key|API key not valid|credential/i.test(body)) return "auth";
  return classifyStatus(status);
}

export function createGeminiProvider(deps: ProviderDeps): Provider {
  const resolvedDeps = resolveDeps(deps, DEFAULT_BASE_URL);
  return {
    capabilities: GEMINI_CAPABILITIES,
    ask: (request: AskRequest) => askWithRetry(request, resolvedDeps, (resolved) => once(resolved, resolvedDeps)),
  };
}

/** `assistant` <-> `model`; exported because the round trip is worth testing on its own. */
export function toGeminiRole(role: Role): "user" | "model" {
  return role === "assistant" ? "model" : "user";
}

export function toGeminiContents(turns: Turn[]): { role: "user" | "model"; parts: { text: string }[] }[] {
  return turns.map((turn) => ({ role: toGeminiRole(turn.role), parts: [{ text: turn.content }] }));
}

async function once(request: ResolvedRequest, deps: ResolvedDeps): Promise<ProviderResult> {
  const outcome = await postJson({
    /* The model is part of the path here, not the body; it must be encoded or a stray slash escapes. */
    url: `${deps.baseUrl}/models/${encodeURIComponent(request.model)}:generateContent`,
    /* Header, not `?key=`: a key in the query string ends up in proxy logs and shell history. */
    headers: { "x-goog-api-key": deps.apiKey },
    /* generationConfig carries only the output cap. No temperature, for the §6 reason above. */
    body: {
      contents: toGeminiContents(request.turns),
      generationConfig: { maxOutputTokens: request.maxOutputTokens },
    },
    timeoutMs: request.timeoutMs,
    fetchImpl: deps.fetchImpl,
    now: deps.now,
    retryAfterHeaders: GEMINI_CAPABILITIES.rateLimit.retryAfterHeaders,
    classify: classifyGemini,
  });

  if (!outcome.ok) return { ...outcome, attempts: 1 };
  return { ...parseGeminiBody(outcome.body), latencyMs: outcome.latencyMs, attempts: 1 };
}

export function parseGeminiBody(body: unknown): ParsedEnvelope {
  const envelope = asRecord(body) ?? {};
  const candidates = asArray(envelope.candidates) ?? [];
  const candidate = asRecord(candidates[0]);

  const parts = asArray(asRecord(candidate?.content)?.parts) ?? [];
  const texts: string[] = [];
  for (const part of parts) {
    const record = asRecord(part);
    /* A thought summary part is marked `thought: true` and is not the answer a shopper would read. */
    if (record?.thought === true) continue;
    const text = asString(record?.text);
    if (text) texts.push(text);
  }

  const finish = asNonEmptyString(candidate?.finishReason);
  /* No candidate at all means the prompt was blocked before generation; that reason is the outcome. */
  const blockReason = asNonEmptyString(asRecord(envelope.promptFeedback)?.blockReason);
  const stopReason = candidate ? finish : (blockReason ?? finish);

  return {
    ok: true,
    text: texts.join(""),
    citations: readGrounding(candidate?.groundingMetadata),
    /* `modelVersion`, not `model` — Gemini's spelling, and usually a more specific build string. */
    modelReported: asNonEmptyString(envelope.modelVersion),
    stopReason,
    truncated: finish === "MAX_TOKENS",
    raw: body,
  };
}

function readGrounding(value: unknown): Citation[] {
  const chunks = asArray(asRecord(value)?.groundingChunks) ?? [];
  const citations: Citation[] = [];
  for (const chunk of chunks) {
    const web = asRecord(asRecord(chunk)?.web);
    const url = asNonEmptyString(web?.uri);
    if (url) citations.push({ url, title: asNonEmptyString(web?.title) });
  }
  return dedupeCitations(citations);
}
