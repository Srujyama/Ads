import type { ReactNode } from "react";
import clsx from "clsx";
import Link from "next/link";
import { indexLabel, pct } from "@/lib/format";
import type { PlatformShare } from "@/lib/metrics";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { TAP_SELF } from "@/components/ui/tapTarget";
import { BAR_FILL, BAR_H_FIGURE, BAR_R, BulletTrack, axisMax, barPath, bulletScale } from "./BulletTrack";
import { NoDataTrack } from "./HatchDefs";
import { Plot } from "./Plot";

/**
 * Five bullet charts: the brand's share on each assistant, against its cross-platform share
 * (docs/DESIGN-SYSTEM.md §7.4).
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
/* 3, not 2: the baseline needle stands 3 user units proud of the track at both ends, and a 2-unit
   margin clipped the last unit of it against the svg edge. The needle is the mark this figure is
   built around — it is not allowed to be the one thing the frame cuts. */
const PAD = 3;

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
      {/* `gap-0` is not redundant. Until T22 the legacy base sheet owned a class literally named `.grid` and gave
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
                  <Link href={`/platforms/${split.platform.slug}`} className={clsx("interactive inline-block", TAP_SELF)}>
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

      {/* THE KEY, DRAWN WITH THE MARKS IT NAMES.
          It was two phrases of mono — "TICK — PICK RATE ACROSS ALL ASSISTANTS 17.3% · BAND — 95%
          INTERVAL" — 10px, below five gauges, naming marks the reader then had to find. The owner
          read the result as "a green bar plus an unexplained grey segment", which is what a legend
          made of words alone earns. Each item now carries the mark itself, at the size and in the
          ink it is drawn at above, so the mapping is seen rather than parsed — and the first item
          states the track's own extent, which nothing on this figure said before: the track is not
          "the rest of the bar", it is 0 to the figure's shared maximum, and a bar at half the track
          is half of THAT. Same word count as the line it replaces. */}
      <dl className="readout mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-rd-xs">
        <KeyItem mark={<TrackMark />}>
          Track — 0 to <span className="num">{pct(max, 0)}</span>
        </KeyItem>
        <KeyItem mark={<IntervalMark />}>95% interval</KeyItem>
        <KeyItem mark={<NeedleMark />}>
          <span className="num">{pct(baseline)}</span> across all assistants
        </KeyItem>
      </dl>
    </div>
  );
}

/* ── The key's three marks ──────────────────────────────────────────────────────────────────
 * Drawn from `barPath` and `BAR_FILL` — the chart's own geometry and the chart's own ink, so a
 * swatch cannot drift away from the mark it stands for. 26×14 user units at 26px wide: the track
 * is the same 10:1-ish proportion as the real one and the needle keeps its overhang.
 */
const KEY_W = 26;
const KEY_H = 10;
const KEY_Y = 2;

function KeyItem({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="flex shrink-0 items-center" aria-hidden>
        {mark}
      </dt>
      <dd className="text-fg-caption">{children}</dd>
    </div>
  );
}

function KeySvg({ children }: { children: ReactNode }) {
  return (
    /* `aria-hidden` on the svg itself, not only on the <dt> that wraps it: the swatch is a
       decoration for the <dd> beside it, which carries the whole meaning in words. An
       ancestor's aria-hidden does hide it from a real screen reader, but nothing reading the
       element in isolation — `tools/semantics.mjs`, a browser a11y panel — can tell, and a
       decorative graphic that has to be inferred from its parent is a claim, not a fact. */
    <svg aria-hidden width={KEY_W} height={KEY_H + KEY_Y * 2} viewBox={`0 0 ${KEY_W} ${KEY_H + KEY_Y * 2}`}>
      <path d={barPath(0, KEY_Y, KEY_W, KEY_H, BAR_R)} fill="var(--rule)" />
      {children}
    </svg>
  );
}

/** The whole track, with a bar across part of it. */
function TrackMark() {
  return (
    <KeySvg>
      <path d={barPath(0, KEY_Y, KEY_W * 0.45, KEY_H, BAR_R)} fill={BAR_FILL.neutral} />
    </KeySvg>
  );
}

/** The bar continuing, thinner, to the top of its range, between two caps. */
function IntervalMark() {
  const lo = KEY_W * 0.34;
  const hi = KEY_W * 0.78;
  return (
    <KeySvg>
      <path d={barPath(0, KEY_Y, KEY_W * 0.55, KEY_H, BAR_R)} fill={BAR_FILL.neutral} />
      <rect x={lo} y={KEY_Y + KEY_H * 0.275} width={hi - lo} height={KEY_H * 0.45} fill={BAR_FILL.neutral} />
      <rect x={lo} y={KEY_Y + KEY_H * 0.275} width={1} height={KEY_H * 0.45} fill="var(--fg)" />
      <rect x={hi - 1} y={KEY_Y + KEY_H * 0.275} width={1} height={KEY_H * 0.45} fill="var(--fg)" />
    </KeySvg>
  );
}

/** The needle: 2px of `--fg` standing proud of the track at both ends. */
function NeedleMark() {
  return (
    <KeySvg>
      <rect x={KEY_W * 0.55} y={0} width={2} height={KEY_H + KEY_Y * 2} fill="var(--fg)" />
    </KeySvg>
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
