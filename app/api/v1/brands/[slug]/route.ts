import {
  apiResponse,
  brandEffectiveN,
  brandPayload,
  brandSlugs,
  envelope,
  errorEnvelope,
  etagFor,
} from "@/lib/api";

/**
 * GET /api/v1/brands/{slug} — one brand's full record.
 *
 * Everything the public brand page renders, as data: the headline figures, the mention to choice
 * funnel, the split by surface and by buyer situation, the controlled reason codes on both sides of
 * the decision, who takes the decisions this brand loses, and twelve weeks of history with the
 * method version each week ran under.
 *
 * An unknown slug gets a real 404 body rather than an empty 200. A consumer that types a brand name
 * we do not measure should learn that from the status line and from a `code` it can branch on, not
 * from an empty array that looks like a measured zero.
 */

export const dynamic = "force-static";

// Every measured brand is prerendered by generateStaticParams. Unlisted slugs are still allowed
// through to this handler on demand, which is what lets the 404 above be a real response body
// instead of a router-level miss.
export const dynamicParams = true;

export function generateStaticParams() {
  return brandSlugs().map((slug) => ({ slug }));
}

// Only GET is exported; Next answers every other method with 405 and an Allow header.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const path = `/brands/${slug}`;
  const payload = brandPayload(slug);

  if (!payload) {
    return apiResponse(
      errorEnvelope(path, {
        status: 404,
        code: "brand_not_found",
        message:
          `No measured record for "${slug}" in this benchmark. ` +
          `Measured brands: ${brandSlugs().join(", ")}. ` +
          "A brand absent from the index has not scored zero, it has not been measured.",
      }),
      { etag: etagFor(`brand-missing:${slug}`), status: 404 },
    );
  }

  return apiResponse(envelope("brand", path, payload, brandEffectiveN(slug)), {
    etag: etagFor(path),
  });
}
