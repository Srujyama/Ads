import { apiResponse, envelope, etagFor, panelEffectiveN, platformsPayload } from "@/lib/api";

/**
 * GET /api/v1/platforms — how each surface decides.
 *
 * Per surface: how often it refuses to commit, how often the product it committed to breached a
 * stated hard constraint, how repeatable its winner is, the brand shares it produces with their own
 * intervals, and an index against the cross-platform baseline.
 *
 * What this endpoint does not carry is as deliberate as what it does. A platform's internal
 * decision weights, brand priors and volatility parameters are how the pilot corpus was generated,
 * not something observed about a provider. Publishing them here would dress simulation inputs up as
 * findings, so the record exposes the surface, its snapshot label and its temperament in words.
 */

export const dynamic = "force-static";

// Only GET is exported; Next answers every other method with 405 and an Allow header.
export function GET() {
  return apiResponse(envelope("platforms", "/platforms", platformsPayload(), panelEffectiveN()), {
    etag: etagFor("platforms"),
  });
}
