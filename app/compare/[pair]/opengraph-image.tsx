import { ImageResponse } from "next/og";
import { count, pct, signedPts } from "@/lib/format";
import {
  getBenchmark,
  getBrandRecord,
  getHeadToHead,
  overlaps,
  pairSlug,
  parsePairSlug,
} from "@/lib/metrics";
import { MUTED, OgFallback, OgFooter, OgFrame, OgHeader, OgStat, OgStatRow } from "@/lib/og";

export const alt = "CHOSEN head to head—two brands, how often AI picks each one, and whether the gap is big enough to call";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Every unordered pair, once — the same enumeration the page uses, so the image and the page agree
 * on which URL owns a comparison. The reversed slug still renders (it resolves to the same pair)
 * rather than 404ing an image that a crawler followed from the redirect.
 */
export function generateStaticParams() {
  const { brands } = getBenchmark();
  const pairs: Array<{ pair: string }> = [];

  for (let left = 0; left < brands.length; left += 1) {
    for (let right = left + 1; right < brands.length; right += 1) {
      pairs.push({ pair: pairSlug(brands[left]!.brand.slug, brands[right]!.brand.slug) });
    }
  }

  return pairs;
}

/**
 * Head-to-head share image.
 *
 * In Next.js 16 the image function receives `params` as a Promise, in line with the async request
 * APIs change. The hero figure is the verdict rather than the winner: on a pair whose intervals
 * overlap, "cannot say" is the finding, and a share image that cropped it to a leaderboard would
 * be publishing a result the benchmark declined to publish.
 */
export default async function Image({ params }: { params: Promise<{ pair: string }> }) {
  const { pair } = await params;

  // Canonical order first, so `a` in the image is `h2h.a` in the data whichever way round the
  // visitor typed it.
  const parsed = parsePairSlug(pair);
  const ordered = parsed ? parsePairSlug(pairSlug(parsed[0], parsed[1])) : null;
  const a = ordered ? getBrandRecord(ordered[0]) : undefined;
  const b = ordered ? getBrandRecord(ordered[1]) : undefined;
  const h2h = a && b ? getHeadToHead(a.brand.slug, b.brand.slug) : null;

  if (!a || !b || !h2h) {
    return new ImageResponse(<OgFallback />, size);
  }

  const { meta } = getBenchmark();
  const gap = a.choice.share - b.choice.share;

  // Interval overlap is the conservative test, the same one the page publishes against: it declines
  // differences a two-sample test would accept.
  const separable = !overlaps(a.choice.interval, b.choice.interval);
  const leader = gap >= 0 ? a : b;

  return new ImageResponse(
    (
      <OgFrame>
        <OgHeader note={`Head to head · ${meta.version}`} />

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            marginTop: 48,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 22, color: MUTED }}>
              {meta.category} · {count(h2h.contestedCount)} decisions with both on the shortlist
            </span>
            <span style={{ fontSize: 76, fontWeight: 700, letterSpacing: "-0.06em", lineHeight: 1.05 }}>
              {a.brand.name}
            </span>
            {/* "vs" is its own flex item rather than an inline span: Satori lays every element
                out as a flex box, so an inline run inside the headline would break to its own line. */}
            <div style={{ display: "flex", alignItems: "flex-end", gap: 16 }}>
              <span style={{ fontSize: 42, color: MUTED, paddingBottom: 10 }}>vs</span>
              <span style={{ fontSize: 76, fontWeight: 700, letterSpacing: "-0.06em", lineHeight: 1.05 }}>
                {b.brand.name}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontSize: 20, color: MUTED }}>Can we call it?</span>
            <span style={{ fontSize: 96, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1.05 }}>
              {separable ? "Yes" : "No"}
            </span>
            <span style={{ fontSize: 22, color: MUTED }}>
              margins of error {separable ? "clear" : "overlap"}
            </span>
          </div>
        </div>

        <OgStatRow>
          <OgStat
            label={`${a.brand.name} pick rate`}
            value={pct(a.choice.share)}
            note={`±${(a.choice.interval.halfWidth * 100).toFixed(1)} points`}
          />
          <OgStat
            label={`${b.brand.name} pick rate`}
            value={pct(b.choice.share)}
            note={`±${(b.choice.interval.halfWidth * 100).toFixed(1)} points`}
          />
          <OgStat
            label="Gap"
            value={`${signedPts(gap)} points`}
            note={`${leader.brand.name} has the higher number`}
            mark
          />
          <OgStat
            label="Wins when they met"
            value={`${h2h.aWins}–${h2h.bWins}`}
            note={`a third brand took ${count(h2h.otherWins)}`}
          />
        </OgStatRow>

        <OgFooter
          note={`${count(h2h.contestedCount)} decisions had both on the same shortlist`}
        />
      </OgFrame>
    ),
    size,
  );
}
