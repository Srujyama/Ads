/**
 * MICROSOFT COPILOT — NO ADAPTER, AND THIS FILE IS THE REASON WHY.
 *
 * The task asked for a Copilot adapter "if a documented API exists". As of this file's date it does
 * not, for the thing we would need to measure. Three Microsoft surfaces get confused for one
 * another, and none of them is "the Copilot a shopper talks to, reachable by an API key":
 *
 * 1. **Consumer Copilot** (copilot.microsoft.com) and **Microsoft 365 Copilot** in the Office apps
 *    publish no chat-completions endpoint for third parties. M365 Copilot has Graph APIs for
 *    retrieval, plugins and admin, but nothing that submits a shopping prompt and returns the
 *    assistant's answer.
 * 2. **Copilot Studio** agents are reachable (Direct Line / the agent's published channels), but
 *    that measures an agent *we* configured, running orchestration *we* chose. It would produce a
 *    number about our own bot and label it Microsoft's. That is worse than having no number.
 * 3. **Azure OpenAI** is reachable and well documented, and it serves OpenAI models on Microsoft
 *    infrastructure. It is not Copilot. Publishing Azure OpenAI results under a "Copilot" column
 *    would be a measurement claim we could not defend, and §9's release gate exists to stop exactly
 *    that.
 *
 * So the registry carries Copilot as an explicitly UNAVAILABLE provider rather than omitting it.
 * An absent key in the registry reads as an oversight; an entry that states the reason is a
 * finding, and it is the kind of finding the methodology page should carry — "we do not measure
 * Copilot because Microsoft exposes no interface to measure it with" is information about the
 * market, not a gap in our coverage.
 *
 * WHAT WOULD CHANGE THIS: a documented, key-authenticated endpoint that returns the answer the
 * consumer or M365 Copilot surface itself produces. If that ships, this file becomes an adapter and
 * the surface label must record which Copilot it was. Until then, the honest options are a browser
 * surface capture (a different instrument, with its own validity problems, and out of scope for an
 * API adapter) or nothing.
 */

import type { ProviderId } from "./types";

export type UnavailableProvider = {
  id: ProviderId;
  label: string;
  /** Machine-readable so a runner can refuse the platform with a message instead of a stack trace. */
  reason: string;
  /** What we checked, so the next person re-checks the same places rather than starting over. */
  surfacesChecked: readonly string[];
  /** The condition under which this entry becomes an adapter. */
  unblockedBy: string;
  /** ISO date the claim above was last verified against vendor documentation. */
  assessedOn: string;
};

export const COPILOT_UNAVAILABLE: UnavailableProvider = {
  id: "copilot",
  label: "Microsoft Copilot",
  reason:
    "Microsoft publishes no key-authenticated endpoint that returns the answer the consumer or " +
    "Microsoft 365 Copilot surface produces. Copilot Studio measures an agent we configured, and " +
    "Azure OpenAI serves OpenAI models, not Copilot.",
  surfacesChecked: [
    "copilot.microsoft.com (consumer)",
    "Microsoft 365 Copilot / Microsoft Graph",
    "Copilot Studio + Direct Line",
    "Azure OpenAI Service",
  ],
  unblockedBy:
    "A documented API that returns the answer a Copilot surface itself produces, authenticated by " +
    "a key or an app registration we can hold.",
  assessedOn: "2026-09-24",
};
