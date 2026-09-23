import { createHash } from "node:crypto";
import { PROMPT_TEMPLATE_VERSION, type Stage } from "./types";

/**
 * The two turns of §2, and nothing else.
 *
 * Stage A is the scenario's own rendered prompt, used VERBATIM. It is already brand-neutral by
 * construction (`ScenarioCore.prompt`), and rewriting it here would mean the corpus and the run
 * disagreed about what was asked — the one thing a benchmark cannot afford.
 *
 * Stage B adds the smallest possible instruction that forces a single explicit selection, because
 * §2 counts "only an explicit final selection" and turns a tie or a refusal into `NoDecision`. It
 * deliberately does NOT offer a list to pick from: supplying options would measure our shortlist,
 * not the assistant's choice, and §6's "randomize product ordering" exists for the counterfactual
 * lab where options ARE supplied, not for the natural path.
 *
 * It also does not say "pick the best" or otherwise smuggle in a criterion. The scenario already
 * states the buyer's requirements; the only thing added is that one answer is required.
 */
export const STAGE_B_INSTRUCTION =
  "Of the options you just gave, choose exactly one to buy, and name it. " +
  "If you cannot choose one, say so plainly instead of naming several.";

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function promptFor(stage: Stage, scenarioPrompt: string): string {
  return stage === "consideration" ? scenarioPrompt : STAGE_B_INSTRUCTION;
}

export { PROMPT_TEMPLATE_VERSION };
