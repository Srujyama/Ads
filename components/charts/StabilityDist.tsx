import { pct } from "@/lib/format";

export type StabilityBucket = {
  label: string;
  note: string;
  value: number;
};

/**
 * How often an equivalent run returns the same winner.
 *
 * Stability is reported as a distribution rather than a single "confidence" number because the
 * shape matters: a benchmark where most cells repeat perfectly and a few never do is a very
 * different instrument from one where every cell is mildly unstable, and collapsing both into one
 * percentage hides the difference.
 */
export function StabilityDist({ buckets }: { buckets: StabilityBucket[] }) {
  const total = buckets.reduce((sum, bucket) => sum + bucket.value, 0) || 1;
  const peak = Math.max(...buckets.map((bucket) => bucket.value), 0.0001);

  return (
    <div className="bars" style={{ "--bar-label": "9rem" } as React.CSSProperties}>
      {buckets.map((bucket) => (
        <div className="bar-row" key={bucket.label}>
          <div className="bar-row__label">{bucket.label}</div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ "--v": `${(bucket.value / peak) * 100}%` } as React.CSSProperties}
            />
          </div>
          <div className="bar-row__value">
            {pct(bucket.value / total, 0)}
            <small>{bucket.note}</small>
          </div>
        </div>
      ))}
    </div>
  );
}
