import { getBenchmark, getBrandRecord } from "@/lib/metrics";
import { pct } from "@/lib/format";

/**
 * Embeddable rank badge, served as SVG.
 *
 * Badges are how a benchmark travels: a brand that publishes "#1, AI Choice Index" on its own site
 * markets the index for free, and every competitor who sees it comes looking. That is also exactly
 * why they are dangerous — a badge is a claim, screenshotted and reposted forever, detached from
 * the page that qualified it.
 *
 * So the policy is baked into the artefact rather than written beside it:
 *   - every badge carries its category, window, method version and EXPIRY;
 *   - every badge carries a verification URL pointing back to the live record;
 *   - until the publication gates in docs/02-evaluation-standard.md section 9 pass, every badge is
 *     stamped EXAMPLE DATA — NOT FOR PUBLICATION, and that stamp is part of the image, not an
 *     overlay.
 *
 * SVG rather than a rendered PNG on purpose: it stays crisp at any size, weighs a couple of
 * kilobytes, and the expiry text cannot be cropped out without visibly breaking the artwork.
 */

// The gates have not passed. This flips to true only when they do, and nothing else changes.
const PUBLICATION_GATES_PASSED = false;

// The tokens from app/styles/tokens.css, restated as literals: an SVG served from a route has no
// stylesheet to read, and it is embedded on someone else's page, so it must carry its own ground
// and never inherit a colour. Blue is the only colour. The stamp at the foot inverts to the light
// grey with the ground colour as its ink — a warning line set in blue on near-white would fail
// contrast at 9px, and that line is the one thing on the badge that must always read.
const GROUND = "#000000";
const TEXT = "#f5f5f7";
const MUTED = "#a1a1a6";
const RULE = "#424245";
const BLUE = "#0071e3";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getBenchmark().brands.map((record) => ({ slug: record.brand.slug }));
}

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (character) =>
    character === "<"
      ? "&lt;"
      : character === ">"
        ? "&gt;"
        : character === "&"
          ? "&amp;"
          : character === "'"
            ? "&apos;"
            : "&quot;",
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const record = getBrandRecord(slug);

  if (!record) {
    return new Response("We have not measured that brand.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const { meta } = getBenchmark();

  // A badge expires. A perpetual screenshot is the failure mode this is designed against, so the
  // window is stated in the artwork and the badge is dead 90 days after the run it describes.
  const runDate = new Date(`${meta.runDate}T00:00:00Z`);
  const expiry = new Date(runDate);
  expiry.setUTCDate(expiry.getUTCDate() + 90);
  const expiryLabel = expiry.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  const sans = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
  const serif = "ui-serif, Georgia, 'Times New Roman', serif";
  const mono = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

  const rank = String(record.rank).padStart(2, "0");
  const title = `${record.brand.name} — rank ${record.rank} of ${getBenchmark().brands.length}, ${pct(record.choice.share)} pick rate, ${meta.category}, ${meta.market}`;

  const width = 340;
  const height = PUBLICATION_GATES_PASSED ? 128 : 148;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <desc>${escapeXml(`CHOSEN AI Choice Index. AI assistants picked ${record.brand.name} in ${pct(record.choice.share)} of decisions, give or take ${(record.choice.interval.halfWidth * 100).toFixed(1)} points. Version ${meta.version}, run ${meta.runId}. Example data: made up to show how this works. Expires ${expiryLabel}.`)}</desc>

  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="${GROUND}" stroke="${TEXT}" stroke-width="1"/>

  <g font-family="${sans}">
    <text x="16" y="25" font-size="13" font-weight="800" letter-spacing="-0.6" fill="${TEXT}">CHOSEN</text>
    <rect x="76" y="16" width="6" height="6" fill="${BLUE}" stroke="${TEXT}" stroke-width="1"/>
    <text x="${width - 16}" y="25" font-size="9" fill="${MUTED}" text-anchor="end" font-family="${mono}" letter-spacing="0.6">AI CHOICE INDEX</text>
  </g>

  <line x1="16" y1="36" x2="${width - 16}" y2="36" stroke="${RULE}" stroke-width="1"/>

  <g>
    <text x="16" y="62" font-size="11" font-family="${sans}" fill="${MUTED}">RANK</text>
    <text x="16" y="94" font-size="38" font-family="${serif}" fill="${TEXT}" letter-spacing="-1.6">${rank}</text>
    <line x1="72" y1="46" x2="72" y2="98" stroke="${RULE}" stroke-width="1"/>

    <text x="88" y="62" font-size="11" font-family="${sans}" fill="${MUTED}">${escapeXml(meta.category.toUpperCase())} · ${escapeXml(meta.market === "United States" ? "U.S." : meta.market)}</text>
    <text x="88" y="86" font-size="21" font-family="${sans}" font-weight="700" letter-spacing="-0.7" fill="${TEXT}">${escapeXml(record.brand.name)}</text>
    <text x="88" y="102" font-size="11" font-family="${mono}" fill="${MUTED}">${pct(record.choice.share)} pick rate ±${(record.choice.interval.halfWidth * 100).toFixed(1)} points</text>
  </g>

  <line x1="16" y1="110" x2="${width - 16}" y2="110" stroke="${RULE}" stroke-width="1"/>
  <text x="16" y="123" font-size="8.5" font-family="${mono}" fill="${MUTED}">${escapeXml(meta.version)} · ${escapeXml(meta.runId)} · EXPIRES ${escapeXml(expiryLabel.toUpperCase())}</text>
${
  PUBLICATION_GATES_PASSED
    ? ""
    : `
  <rect x="0" y="${height - 20}" width="${width}" height="20" fill="${TEXT}"/>
  <text x="${width / 2}" y="${height - 6.5}" font-size="9" font-family="${mono}" fill="${GROUND}" text-anchor="middle" letter-spacing="1.2">EXAMPLE DATA — NOT FOR PUBLICATION</text>`
}
</svg>
`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      // The verification URL travels with the artefact, not only with the embed snippet.
      Link: `<https://chosen.ai/brands/${record.brand.slug}>; rel="canonical"`,
    },
  });
}
