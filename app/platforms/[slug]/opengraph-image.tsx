import { ImageResponse } from "next/og";
import { count, pct } from "@/lib/format";
import { getBenchmark, getPlatformRecord } from "@/lib/metrics";
import { MUTED, OgFallback, OgFooter, OgFrame, OgHeader, OgStat, OgStatRow, ci } from "@/lib/og";

export const alt = "CHOSEN—how one AI assistant decides, when it gives no answer, and when it makes a bad pick";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return getBenchmark().platforms.map((record) => ({ slug: record.platform.slug }));
}

/**
 * Per-surface share image.
 *
 * In Next.js 16 the image function receives `params` as a Promise, in line with the async request
 * APIs change. Hedging and invalid recommendations sit side by side because they are separate
 * failures: declining to choose costs a buyer nothing, and choosing what the buyer ruled out costs
 * them the purchase. Both rates carry their intervals; a bare rate beside a share that has one
 * invites the reader to treat the rate as exact.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getPlatformRecord(slug);

  if (!record) {
    return new ImageResponse(<OgFallback />, size);
  }

  const { meta } = getBenchmark();
  const leader = record.shares[0]!;

  return new ImageResponse(
    (
      <OgFrame>
        <OgHeader note={`AI assistant · version ${meta.version}`} />

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            marginTop: 52,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 22, color: MUTED }}>{record.platform.surface}</span>
            <span style={{ fontSize: 104, fontWeight: 700, letterSpacing: "-0.06em", lineHeight: 1 }}>
              {record.platform.name}
            </span>
            <span style={{ fontSize: 24, color: MUTED, marginTop: 10 }}>
              How it decides · {count(record.evaluationCount)} tests
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontSize: 20, color: MUTED }}>Picks most often</span>
            <span style={{ fontSize: 60, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1.15 }}>
              {leader.brand.name}
            </span>
            <span style={{ fontSize: 21, color: MUTED }}>
              {pct(leader.share)} · {ci(leader.interval)}
            </span>
          </div>
        </div>

        <OgStatRow>
          <OgStat
            label="No answer"
            value={pct(record.noDecisionRate)}
            note={ci(record.noDecisionInterval)}
            mark
          />
          <OgStat
            label="Bad picks"
            value={pct(record.invalidRate)}
            note={ci(record.invalidInterval)}
          />
          <OgStat
            label="Consistency"
            value={pct(record.stability, 0)}
            note="gives the same answer again"
          />
          <OgStat
            label="Valid picks"
            value={count(record.decisionCount)}
            note={`sample size ${count(record.effectiveN)}`}
          />
        </OgStatRow>

        <OgFooter note="The assistant as a shopper meets it · not a score for a model" />
      </OgFrame>
    ),
    size,
  );
}
