import { count, pct } from "@/lib/format";
import { BAR_H_FIGURE, BulletAxis, BulletTrack, BulletValue, axisMax, bulletScale } from "./BulletTrack";
import { NoDataTrack } from "./HatchDefs";
import { Plot, TickLabel } from "./Plot";

/**
 * How often an equivalent run returns the same winner — as a distribution, not a score
 * (docs/DESIGN-SYSTEM.md §7.4).
 *
 * Stability is reported as three buckets because the shape is the finding: a benchmark where most
 * cells repeat perfectly and a few never do is a very different instrument from one where every
 * cell is mildly unstable, and one "confidence" percentage hides exactly that difference.
 *
 * §7.4: the bucket containing the overall figure gets the accent. Pass `overall` with buckets that
 * carry their own `lo`/`hi` and the accent lands on the bucket the headline number actually falls
 * in; with neither, it falls back to the modal bucket — the one most cells are in — which is
 * documented here rather than left as a surprise.
 *
 * Bar length is the SHARE of cells and the axis is in per cent; the raw count stays beside the
 * label. One figure, one unit. A Server Component.
 */

export type StabilityBucket = {
  label: string;
  /** The raw count, in the caller's own words — "1,074 cells". */
  note: string;
  /** Cells in this bucket. */
  value: number;
  /** The bucket's own range of repeat rates, if the caller knows it. Used with `overall`. */
  lo?: number;
  hi?: number;
};

type Size = { w: number; left: number; gap: number; label: number; note: number; value: number };

/* Half of a 1,200px page grid. */
const WIDE: Size = { w: 560, left: 150, gap: 22, label: 11, note: 8.5, value: 11 };
/* The phone column. Authoring a second sheet is §7.2's own remedy for a `viewBox` that would
   otherwise scale three sentence-length labels to 6px. It is a CONTAINER query: what matters is
   the column this figure was given, not the width of the window. */
const NARROW: Size = { w: 344, left: 124, gap: 16, label: 9.5, note: 7.5, value: 9.5 };

const RIGHT = 10;
const TOP = 6;
const BOTTOM = 26;

export function StabilityDist({
  buckets,
  overall,
}: {
  buckets: StabilityBucket[];
  /** The headline repeat rate. The bucket containing it takes the accent (§7.4). */
  overall?: number;
}) {
  const total = buckets.reduce((sum, bucket) => sum + bucket.value, 0);

  if (buckets.length === 0 || total === 0) {
    return (
      <Plot
        title="How often asking again gets the same answer"
        width={WIDE.w}
        height={BAR_H_FIGURE + 8}
        margin={{ top: 4, right: RIGHT, bottom: 4, left: WIDE.left }}
      >
        <NoDataTrack width={WIDE.w - WIDE.left - RIGHT} height={BAR_H_FIGURE} />
      </Plot>
    );
  }

  /* Both sheets are in the DOM and exactly one is displayed; `display: none` keeps the other out
     of the accessibility tree, so the buckets are read out once. */
  return (
    <div className="@container">
      <div className="@min-[30rem]:hidden">
        <StabilitySheet buckets={buckets} total={total} overall={overall} size={NARROW} />
      </div>
      <div className="hidden @min-[30rem]:block">
        <StabilitySheet buckets={buckets} total={total} overall={overall} size={WIDE} />
      </div>
    </div>
  );
}

function StabilitySheet({
  buckets,
  total,
  overall,
  size,
}: {
  buckets: StabilityBucket[];
  total: number;
  overall?: number;
  size: Size;
}) {
  const innerWidth = size.w - size.left - RIGHT;
  const shares = buckets.map((bucket) => bucket.value / total);
  const max = axisMax(Math.max(...shares));
  const scale = bulletScale(max, innerWidth);
  const lead = leadBucket(buckets, overall);
  const innerHeight = buckets.length * BAR_H_FIGURE + (buckets.length - 1) * size.gap;

  const desc = buckets
    .map((bucket, index) => `${bucket.label}: ${pct(shares[index]!, 0)}, ${bucket.note}.`)
    .join(" ");

  return (
    <Plot
      title={`How often asking again gets the same answer, across ${count(total)} cells`}
      desc={desc}
      width={size.w}
      height={innerHeight + TOP + BOTTOM}
      margin={{ top: TOP, right: RIGHT, bottom: BOTTOM, left: size.left }}
    >
      {(frame) => (
        <>
          {buckets.map((bucket, index) => {
            const y = index * (BAR_H_FIGURE + size.gap);
            const centre = y + BAR_H_FIGURE / 2;
            const share = shares[index]!;
            const isLead = index === lead;
            return (
              <g key={bucket.label}>
                {/* Two lines in the label column: the bucket, then its raw count. The count is a
                    readout because it is machine-set fact, and it stays next to the words it
                    belongs to rather than competing with the percentage at the bar's end. */}
                <text
                  x={-10}
                  y={centre - 4}
                  fontSize={size.label}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fill="var(--fg)"
                >
                  {bucket.label}
                </text>
                <TickLabel x={-10} y={centre + 9} anchor="end" fontSize={size.note}>
                  {bucket.note}
                </TickLabel>
                <BulletTrack
                  scale={scale}
                  trackWidth={frame.innerWidth}
                  value={share}
                  y={y}
                  height={BAR_H_FIGURE}
                  tone={isLead ? "accent" : "neutral"}
                  label={bucket.label}
                />
                <BulletValue
                  x={Math.min(scale(share), frame.innerWidth)}
                  y={centre}
                  innerWidth={frame.innerWidth}
                  tone={isLead ? "accent" : "neutral"}
                  fontSize={size.value}
                >
                  {pct(share, 0)}
                </BulletValue>
              </g>
            );
          })}
          <BulletAxis
            frame={frame}
            scale={scale}
            ticks={[0, max / 2, max]}
            format={(value) => pct(value, 0)}
          />
        </>
      )}
    </Plot>
  );
}

/**
 * The bucket the overall figure falls in (§7.4), or the modal bucket when the caller has not said
 * where its buckets begin and end. Never more than one: an accent on two bars is not an accent.
 */
function leadBucket(buckets: StabilityBucket[], overall?: number): number {
  if (overall !== undefined) {
    const hit = buckets.findIndex(
      (bucket) =>
        bucket.lo !== undefined &&
        bucket.hi !== undefined &&
        overall >= bucket.lo &&
        overall <= bucket.hi,
    );
    if (hit !== -1) return hit;
  }
  let lead = 0;
  for (let index = 1; index < buckets.length; index += 1) {
    if (buckets[index]!.value > buckets[lead]!.value) lead = index;
  }
  return lead;
}
