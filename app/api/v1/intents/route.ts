import { apiResponse, envelope, etagFor, intentsPayload, panelEffectiveN } from "@/lib/api";

/**
 * GET /api/v1/intents — the benchmark by buyer situation.
 *
 * One record per intent cluster: how many scenarios sit in it, the stratum weight it carries, how
 * often the surfaces refuse to decide in it, and the brand shares within it with their own
 * intervals. This is the endpoint that turns a single headline share into something actionable,
 * because a brand that is third overall and first in wide-fit has a different problem from one that
 * is third everywhere.
 *
 * The rendered prompts are not exposed. The scenario matrix is the instrument, and part of it is a
 * rotating holdout set used to detect overfitting (docs/02-evaluation-standard.md §1). Handing the
 * full prompt text out over an API would let anyone optimise directly against the benchmark, which
 * is the fastest way to make it stop measuring anything.
 */

export const dynamic = "force-static";

// Only GET is exported; Next answers every other method with 405 and an Allow header.
export function GET() {
  return apiResponse(envelope("intents", "/intents", intentsPayload(), panelEffectiveN()), {
    etag: etagFor("intents"),
  });
}
