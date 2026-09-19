import { apiResponse, envelope, etagFor, indexPayload, panelEffectiveN } from "@/lib/api";

/**
 * GET /api/v1/index — the ranked benchmark index.
 *
 * The public leaderboard as data: one entry per measured brand with Choice Share and its interval,
 * the four supporting metrics, the trailing change and whether that change was callable at all,
 * plus the panel's own quality figures (no-decision, invalid recommendations, provider failures).
 *
 * `separable_from_next` is deliberately part of the record rather than something a consumer has to
 * derive from two intervals. A ranked list invites being read as an ordering, and on this
 * instrument some adjacent pairs are not separable at 95%. Shipping that flag beside the rank is
 * the API equivalent of the tie marks the index table draws.
 *
 * Serialisation lives in lib/api.ts; this handler only chooses a resource name and an ETag.
 */

// The corpus is deterministic, so this body is fixed for a given run: prerender it at build time
// and let it be served as a file.
export const dynamic = "force-static";

// Only GET is exported. Next answers every other method with 405 and a correct Allow header, which
// is the right response for a read-only resource and one fewer hand-written branch to get wrong.
export function GET() {
  return apiResponse(envelope("index", "/index", indexPayload(), panelEffectiveN()), {
    etag: etagFor("index"),
  });
}
