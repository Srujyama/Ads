import { ImageResponse } from "next/og";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";
import { pct, signedPts } from "@/lib/format";

export const alt = "CHOSEN brand page—how often AI assistants pick this brand";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The tokens from app/styles/tokens.css, restated as literals. Satori resolves colours at render
// time and has no access to the stylesheet, so the palette cannot be referenced from there.
// Blue is the only colour: BLUE is the filled-control blue, used here as a fill behind white type.
const GROUND = "#000000";
const TEXT = "#f5f5f7";
const MUTED = "#a1a1a6";
const RULE = "#424245";
const BLUE = "#0071e3";
/* Type on the filled blue. Pure white, matching [data-surface="mark"] in tokens.css:
   #f5f5f7 on this blue is 4.31:1 and misses the floor, white is 4.70:1. */
const ON_BLUE = "#ffffff";

export function generateStaticParams() {
  return getBenchmark().brands.map((record) => ({ slug: record.brand.slug }));
}

/**
 * Per-brand share image.
 *
 * In Next.js 16 the image function receives `params` as a Promise, in line with the async request
 * APIs change. The interval is rendered beside the headline figure for the same reason it is on the
 * page: a share image showing a point estimate alone would misrepresent the measurement.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getBrandRecord(slug);
  const { meta, brands } = getBenchmark();

  if (!record) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: GROUND,
            color: TEXT,
            fontSize: 48,
            fontFamily: "sans-serif",
          }}
        >
          CHOSEN
        </div>
      ),
      size,
    );
  }

  const strongest = [...record.clusterShares].sort((a, b) => b.share - a.share)[0]!;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: GROUND,
          color: TEXT,
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.05em" }}>CHOSEN</span>
            <span style={{ width: 10, height: 10, background: BLUE, border: `1px solid ${TEXT}` }} />
          </div>
          <span style={{ fontSize: 19, color: MUTED, letterSpacing: "0.08em" }}>
            EXAMPLE DATA · {meta.category.toUpperCase()} · {meta.market.toUpperCase()}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 52 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 22, color: MUTED }}>
              Rank {String(record.rank).padStart(2, "0")} of {brands.length}
            </span>
            <span style={{ fontSize: 118, fontWeight: 700, letterSpacing: "-0.06em", lineHeight: 1 }}>
              {record.brand.name}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontSize: 20, color: MUTED }}>Pick rate</span>
            <span style={{ fontSize: 96, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1.05 }}>
              {pct(record.choice.share)}
            </span>
            <span style={{ fontSize: 22, color: MUTED }}>
              ±{(record.choice.interval.halfWidth * 100).toFixed(1)} points
            </span>
          </div>
        </div>

        <div style={{ display: "flex", marginTop: 46, gap: 1, background: RULE }}>
          {[
            { label: "Named", value: pct(record.mention.share, 0) },
            { label: "Shortlisted", value: pct(record.consideration.share, 0) },
            { label: "Picked", value: pct(record.choice.share, 0), mark: true },
            { label: "30 days", value: `${signedPts(record.delta)} points` },
          ].map((cell) => (
            <div
              key={cell.label}
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                padding: "18px 20px",
                background: cell.mark ? BLUE : GROUND,
              }}
            >
              <span style={{ fontSize: 18, color: cell.mark ? ON_BLUE : MUTED }}>{cell.label}</span>
              <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: "-0.04em", marginTop: 4 }}>
                {cell.value}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            marginTop: "auto",
            paddingTop: 20,
            borderTop: `1px solid ${RULE}`,
            justifyContent: "space-between",
            fontSize: 19,
            color: MUTED,
          }}
        >
          <span>Wins most in {strongest.cluster.name.toLowerCase()}</span>
          <span>Example data · not real brand performance</span>
        </div>
      </div>
    ),
    size,
  );
}
