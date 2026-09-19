import { pct } from "@/lib/format";

const W = 100;
const H = 32;
const PAD = 3;

/**
 * Twelve-week trace with a mark on the current value.
 *
 * The final point is the number printed beside it — that invariant is enforced in
 * scripts/verify-corpus.ts, so a sparkline here can never drift from its own headline figure.
 */
export function Sparkline({
  points,
  label,
  width,
  height,
}: {
  points: number[];
  label: string;
  width?: string;
  height?: string;
}) {
  if (points.length < 2) return null;

  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const span = hi - lo || 1;

  const x = (index: number) => PAD + (index / (points.length - 1)) * (W - PAD * 2);
  const y = (value: number) => H - PAD - ((value - lo) / span) * (H - PAD * 2);

  const path = points.map((value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(2)},${y(value).toFixed(2)}`).join(" ");
  const last = points[points.length - 1]!;
  const first = points[0]!;
  const direction = last > first ? "rising" : last < first ? "falling" : "flat";

  return (
    <svg
      className="spark"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      style={{ "--spark-w": width, "--spark-h": height } as React.CSSProperties}
    >
      <title>{`${label}: ${direction}, ${pct(first)} to ${pct(last)} over ${points.length} weeks`}</title>
      {/* preserveAspectRatio="none" stretches the box, so stroke widths are set in the
          non-scaling vector space to keep the line an even weight at any size. */}
      <path className="c-line" d={path} vectorEffect="non-scaling-stroke" />
      <circle cx={x(points.length - 1)} cy={y(last)} r={2.6} className="c-dot" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
