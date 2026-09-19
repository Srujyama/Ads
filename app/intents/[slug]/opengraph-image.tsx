import { ImageResponse } from "next/og";
import { count, pct } from "@/lib/format";
import { getBenchmark, getClusterRecord } from "@/lib/metrics";
import {
  MUTED,
  OgFallback,
  OgFooter,
  OgFrame,
  OgHeader,
  OgStat,
  OgStatRow,
  ci,
  truncate,
} from "@/lib/og";

export const alt = "CHOSEN shopping scenario—which brand AI picks in one shopping situation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return getBenchmark().clusters.map((record) => ({ slug: record.cluster.slug }));
}

/**
 * Per-buyer-situation share image.
 *
 * In Next.js 16 the image function receives `params` as a Promise, in line with the async request
 * APIs change. The leader is the marked figure and carries its interval, because the whole point of
 * a stratum page is that a brand can lead here and trail in the index — a claim that is only worth
 * anything with the interval attached.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getClusterRecord(slug);

  if (!record) {
    return new ImageResponse(<OgFallback />, size);
  }

  const { meta } = getBenchmark();
  const leader = record.shares[0]!;

  return new ImageResponse(
    (
      <OgFrame>
        <OgHeader note={`Shopping scenario · ${meta.version}`} />

        <div style={{ display: "flex", flexDirection: "column", marginTop: 46 }}>
          <span style={{ fontSize: 22, color: MUTED }}>
            {meta.category} · {record.scenarioCount} standard questions
          </span>
          <span
            style={{
              fontSize: 72,
              fontWeight: 700,
              letterSpacing: "-0.06em",
              lineHeight: 1.05,
              marginTop: 8,
            }}
          >
            {record.cluster.name}
          </span>
          <span style={{ fontSize: 26, color: MUTED, lineHeight: 1.35, marginTop: 16, maxWidth: 950 }}>
            {truncate(record.cluster.summary, 120)}
          </span>
        </div>

        <OgStatRow>
          <OgStat
            label="Questions"
            value={String(record.scenarioCount)}
            note={`${count(record.evaluationCount)} tests`}
          />
          <OgStat
            label={`${leader.brand.name} picked`}
            value={pct(leader.share)}
            note={ci(leader.interval)}
            mark
          />
          <OgStat
            label="No answer"
            value={pct(record.noDecisionRate)}
            note="wouldn’t pick one"
          />
          <OgStat
            label="Bad picks"
            value={pct(record.invalidRate)}
            note="never counted as a win"
          />
        </OgStatRow>

        <OgFooter
          note={`Picks one most often: ${record.mostDecisive.name} · sample size ${count(record.effectiveN)}`}
        />
      </OgFrame>
    ),
    size,
  );
}
