import { ImageResponse } from "next/og";
import { getBenchmark } from "@/lib/metrics";
import { pct } from "@/lib/format";

export const alt = "CHOSEN—we measure which products AI assistants pick";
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

/**
 * The share image carries the ILLUSTRATIVE mark for the same reason every page does: a screenshot
 * must not be able to separate a figure from its provenance.
 */
export default async function Image() {
  const { brands, meta } = getBenchmark();
  const top = brands.slice(0, 4);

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
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.05em" }}>CHOSEN</span>
            <span style={{ width: 11, height: 11, background: BLUE, border: `1px solid ${TEXT}` }} />
          </div>
          <span style={{ fontSize: 20, color: MUTED, letterSpacing: "0.08em" }}>
            EXAMPLE DATA · {meta.version.toUpperCase()}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 46 }}>
          <span style={{ fontSize: 74, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1 }}>
            What is AI actually
          </span>
          <span style={{ fontSize: 74, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1.1 }}>
            choosing?
          </span>
        </div>

        <div style={{ display: "flex", marginTop: 44, gap: 1, background: RULE }}>
          {top.map((record, index) => (
            <div
              key={record.brand.id}
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                padding: "20px 22px",
                background: index === 0 ? BLUE : GROUND,
              }}
            >
              <span style={{ fontSize: 19, color: index === 0 ? ON_BLUE : MUTED }}>
                {record.rank} {record.brand.name}
              </span>
              <span style={{ fontSize: 46, fontWeight: 700, letterSpacing: "-0.04em", marginTop: 6 }}>
                {pct(record.choice.share)}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            marginTop: "auto",
            paddingTop: 22,
            borderTop: `1px solid ${RULE}`,
            justifyContent: "space-between",
            fontSize: 20,
            color: MUTED,
          }}
        >
          <span>
            {meta.validDecisionCount.toLocaleString("en-US")} decisions counted ·{" "}
            {meta.scenarioCount} questions · {meta.platformCount} AI assistants
          </span>
          <span>Example data · made up to show how this works</span>
        </div>
      </div>
    ),
    size,
  );
}
