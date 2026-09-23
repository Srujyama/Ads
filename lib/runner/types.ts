/**
 * THE RAW CAPTURE RECORD — docs/02-evaluation-standard.md §4.
 *
 * This is deliberately NOT a judged evaluation. §4 separates the raw artifact (with its content
 * hash) from the extraction that reads it, and makes raw artifacts append-only: "corrections
 * create a new extraction version and preserve the original". So the runner's only job is to
 * capture what a provider said, exactly, with enough environment around it to reproduce and audit
 * the call. Deciding what was CHOSEN happens later, against a versioned parser, and can be redone
 * as often as we like because the raw text never moves.
 *
 * That split is also what makes the run urgent rather than blocking: the Perplexity Sonar family
 * sunsets 2026-09-27, and a response we did not capture before then cannot be obtained afterwards
 * at any price. A parser can be written in October. A 2026-09 Sonar answer cannot.
 */

/** Both stages of one scenario share an evaluation id (§2: "one immutable evaluation ID"). */
export type Stage = "consideration" | "decision";

export type ProviderErrorClass =
  | "rate_limit"
  | "timeout"
  | "server"
  | "auth"
  | "bad_request"
  | "network"
  | "unknown";

export type RawRecord = {
  /* ---- ids -------------------------------------------------------------------------------- */
  benchmarkId: string;
  runId: string;
  categoryId: string;
  scenarioId: string;
  /** 1..REPEATS. Repeats are separate observations of the same cell, never averaged upstream. */
  repeat: number;
  evaluationId: string;
  stage: Stage;

  /* ---- environment ------------------------------------------------------------------------ */
  platform: string;
  /** What we ASKED for. Kept apart from `modelReported` because they disagree more than you expect. */
  modelRequested: string;
  /** What the provider said it used, when it says. Null is a finding, not a gap to fill in. */
  modelReported: string | null;
  surface: string;
  locale: string;
  /** ISO 8601, UTC. The capture instant, not the scheduling instant. */
  capturedAt: string;

  /* ---- input ------------------------------------------------------------------------------ */
  promptTemplateVersion: string;
  /** The full rendered prompt, and its hash, so a later parser can prove which text produced this. */
  prompt: string;
  promptSha256: string;
  /** Stage B is a turn in the same conversation, so the transcript it answered is recorded too. */
  priorTurns: { role: "user" | "assistant"; content: string }[];

  /* ---- output ----------------------------------------------------------------------------- */
  responseText: string;
  responseSha256: string;
  /** Sonar returns citations; they are evidence under §4 and are captured verbatim. */
  citations: string[];
  /** The provider's own envelope, minus the text we already store. Kept for anything we did not think to ask for. */
  raw: unknown;

  /* ---- operations ------------------------------------------------------------------------- */
  latencyMs: number;
  attempts: number;
  errorClass: ProviderErrorClass | null;
  errorDetail: string | null;
  /** Bump when the capture logic changes in a way that could alter what lands here. */
  runnerVersion: string;
};

export const RUNNER_VERSION = "capture-0.1";
export const PROMPT_TEMPLATE_VERSION = "pt-0.1";
