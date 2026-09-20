import clsx from "clsx";
import Link from "next/link";
import { indexLabel, pct } from "@/lib/format";
import type { PlatformShare } from "@/lib/metrics";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { BAR_H_FIGURE, BulletTrack, axisMax, bulletScale } from "./BulletTrack";
import { NoDataTrack } from "./HatchDefs";
import { Plot } from "./Plot";

/**
 * Five bullet charts: the brand's share on each assistant, against its cross-platform share
 * (DESIGN-SYSTEM.md §7.4).
 *
 * The tick is what earns this figure its place beside the headline instead of repeating it. Over-
 * and under-indexing is visible without reading a number: past the tick, that assistant favours
 * the brand. The index is printed as `1.24×` — a ratio, in `num`, not a second percentage the
 * reader has to unpick from the first.
 *
 * COLOUR (§7.2): hue is never spent on rank. The platform hue is a DOT beside the name and
 * nothing else — a hue never touches a surface here (§2.6 rule 6) — and the bar is accent only
 * where the assistant is genuinely above the cross-platform baseline. Position and length carry
 * the ordering, which is what the data means.
 *
 * Small multiples share ONE scale, including the interval ends, or they are five unrelated
 * pictures. A Server Component.
 */

/* Each multiple is one column of a 1,200px page grid at `lg`, and the bar column of a stacked row
   below that. Text-free geometry, so the 1:1 cap costs nothing. */
const W = 220;
/* The same track, authored for a stacked row rather than a column. */
const W_WIDE = 420;
const PAD = 2;

export function PlatformSplit({
  splits,
  baseline,
  linkPlatforms = true,
}: {
  splits: PlatformShare[];
  /** The brand's cross-platform choice share — the tick every multiple is measured against. */
  baseline: number;
  linkPlatforms?: boolean;
}) {
  if (splits.length === 0) {
    return (
      <Plot
        title="Share by assistant"
        width={W}
        height={BAR_H_FIGURE + PAD * 2}
        margin={{ top: PAD, right: 0, bottom: PAD, left: 0 }}
      >
        <NoDataTrack width={W} height={BAR_H_FIGURE} />
      </Plot>
    );
  }

  /* ONE domain for all five multiples — including every interval bound, so a wide interval can
     never run off the end of its own track. The projection is built per sheet, because the two
     authored widths below map that one domain onto two different track lengths. */
  const max = axisMax(
    Math.max(...splits.map((split) => Math.max(split.share, split.interval.hi)), baseline),
  );

  return (
    <div>
      {/* `gap-0` is not redundant: app/styles/base.css still owns the bare `.grid` class and gives
          it `gap: var(--space-5)`. Layering legacy under Tailwind only settles the properties a
          utility actually sets, and `grid` sets `display` alone — so without this the five
          multiples carried a 20px gutter on top of their own padding and, stacked on a phone,
          floated 75px away from the hairline that joins them. Seen at 390px, then fixed. The
          separation here is a rule and its padding, never a gap (§8.2: hairlines, not cards). */}
      <div className="grid grid-cols-1 gap-0 lg:-mx-4 lg:grid-cols-5">
        {splits.map((split, index) => {
          const over = split.index >= 1.02;
          const name = (
            <span className="flex items-center gap-2 text-sm font-medium text-fg">
              <PlatformDot id={split.platform.id} size={6} />
              {split.platform.name}
            </span>
          );

          return (
            <div
              key={split.platform.id}
              /* Hairlines, not cards (§8.2): a rule between two columns says "these are the same
                 measurement, five times". A border box around each says "five separate things".
                 The rule flips axis at `lg`, where the multiples stop stacking. */
              /* EVERY column carries the same padding, and the row gives it back with `-mx-4`,
                 so the figure still starts flush with the section above it. Flushing the two end
                 columns instead makes them wider than the middle three, and in a small multiple
                 that means the baseline needle lands at a different x in each one — the single
                 thing the five tracks exist to let you compare. Measured at 1440: 405px to the
                 first needle against 386px to the rest, before this. */
              className={clsx(
                /* The vertical inset is deliberately uneven, and `tools/depth.mjs` reads it the
                   way it is meant: symmetric padding on both axes is an object — a card — and
                   this is a column, not a card. It is also simply better set. The rule belongs to
                   the block beneath it, so the text under a hairline wants more clearance than
                   the descenders above the next one. */
                "min-w-0 border-rule-faint pt-3.5 pb-2.5 lg:px-4 lg:pt-3 lg:pb-2",
                index > 0 && "border-t lg:border-t-0 lg:border-l",
              )}
            >
              {/* Stacked at `lg`, where each multiple is its own column; on one line below that,
                  where five stacked blocks of name-over-number turn a figure into a page of
                  scrolling. Same marks, same order, less air. */}
              <div className="flex items-baseline justify-between gap-3 lg:block">
                {linkPlatforms ? (
                  <Link href={`/platforms/${split.platform.slug}`} className="interactive block">
                    {name}
                  </Link>
                ) : (
                  name
                )}
                <p className="num text-n4 text-fg lg:mt-1.5">{pct(split.share)}</p>
              </div>

              {/* Two authored widths, because `<Plot>` caps its svg at 1:1 and this track has to
                  fill the column it was given at both ends of the layout: ~230px when the five
                  multiples are five columns, and the best part of a phone's width when they are
                  five stacked rows. The svg carries no text, so the only thing the swap changes
                  is how far the geometry runs. */}
              <div className="@container mt-2">
                <div className="@min-[18rem]:hidden">
                  <Bullet split={split} max={max} baseline={baseline} over={over} w={W} />
                </div>
                <div className="hidden @min-[18rem]:block">
                  <Bullet split={split} max={max} baseline={baseline} over={over} w={W_WIDE} />
                </div>
              </div>

              <p className="readout mt-2 text-rd-xs">
                <span className="num">{split.index.toFixed(2)}×</span>
                <span className="sr-only"> — {indexLabel(split.index)}</span>
              </p>
            </div>
          );
        })}
      </div>

      {/* The tick is grammar, so it is taught once, in the figure, rather than left to a deck the
          figure may not be rendered beneath. */}
      <p className="readout mt-3 text-rd-xs">
        Tick — pick rate across all assistants <span className="num">{pct(baseline)}</span> ·
        band — 95% interval
      </p>
    </div>
  );
}

/*
 * One multiple's track. The DOMAIN is the figure's, not the multiple's: five small multiples on
 * five domains are five unrelated pictures, and the whole claim of this figure is that they are
 * comparable. Only the range — how many user units that shared domain is drawn across — belongs
 * to the sheet.
 */
function Bullet({
  split,
  max,
  baseline,
  over,
  w,
}: {
  split: PlatformShare;
  /** The figure's shared domain maximum. */
  max: number;
  baseline: number;
  over: boolean;
  w: number;
}) {
  const scale = bulletScale(max, w);
  return (
    <Plot
      title={`${split.platform.name}: ${pct(split.share)} against ${pct(baseline)} across all assistants`}
      desc={`${pct(split.share)}, ${indexLabel(split.index)}. 95% interval ${pct(split.interval.lo)} to ${pct(split.interval.hi)}.`}
      width={w}
      height={BAR_H_FIGURE + PAD * 2}
      margin={{ top: PAD, right: 0, bottom: PAD, left: 0 }}
    >
      {(frame) => (
        <BulletTrack
          scale={scale}
          trackWidth={frame.innerWidth}
          value={split.share}
          y={0}
          height={BAR_H_FIGURE}
          tone={over ? "accent" : "neutral"}
          interval={split.interval}
          reference={baseline}
          label={split.platform.id}
        />
      )}
    </Plot>
  );
}
