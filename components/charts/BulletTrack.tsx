import { scaleLinear } from "@visx/scale";
import { Unmeasured } from "./HatchDefs";
import { TickLabel, ValueAxis, type PlotFrame } from "./Plot";

/**
 * `<BulletTrack>` — the one horizontal bar this system draws (docs/DESIGN-SYSTEM.md §7.2, §7.4).
 *
 * Every horizontal measure on the site is this object: a track, a bar, an optional interval drawn
 * ON the bar, an optional reference tick, and — where the value is `null` — the hatch at full
 * extent. `FunnelRail`, `PlatformSplit` and `StabilityDist` all draw through it, which is what
 * makes them read as one family rather than three charts that happen to share a palette.
 *
 * THE HOUSE STYLE IT ENFORCES, so no caller has to remember it:
 *   · bar radius at the VALUE END ONLY, 0 at the origin (§7.2) — hence `barPath`, not `<rect rx>`
 *   · 10px in a table row, 20px in a figure (`BAR_H_ROW` / `BAR_H_FIGURE`)
 *   · interval drawn on the bar, **in the bar's own ink**, between a 1px `--fg` cap pair. Never a
 *     whisker above it: a whisker floats off the quantity it belongs to.
 *   · reference tick 2px `--fg`, overhanging the bar 3px top and bottom so it reads as a gauge
 *     needle rather than as a segment boundary (the `<Measure>` grammar, §4.8)
 *   · `value: null` → `<Unmeasured>` at the FULL width of the track, labelled. Never a zero.
 *
 * ## THE INTERVAL IS THE BAR'S OWN INK — a deviation from the letter of §7.2, measured
 *
 * §7.2 spells the interval as "a 1px `--fg` cap pair + a `--graphic` span", and that span was
 * wrong in both directions at once. On a NEUTRAL bar the span is `--graphic` drawn over a
 * `--graphic` bar: invisible, so the only interval a reader could see was two hairline caps. On an
 * ACCENT bar it is a grey block sitting on the end of a green one — and that is exactly what the
 * owner read on `/brands/asics`: *"a green bar plus an unexplained grey segment"*, five times.
 *
 * The span now takes `BAR_FILL[tone]`, so it is the same ink as the quantity it qualifies: the bar
 * runs solid to the estimate and continues past it, at 45% height, to the top of the interval. One
 * object with a soft end, which is what an interval on an estimate IS — never a second, foreign
 * segment the reader has to account for. The caps stay `--fg` and now stop at the band's own
 * height, so the ONLY vertical that overhangs the track is the reference needle: a baseline reads
 * as a baseline because nothing else in the track is shaped like it.
 *
 * `PlatformSplit` is the only caller that passes an interval; `FunnelRail` and `StabilityDist`
 * pass none, so this changes one figure on the site and it was the one that was misreading.
 *
 * A Server Component, and it must stay one: `@visx/scale` carries no client directive and calls no
 * hooks, so the geometry is computed in the RSC pass and the route ships zero JS for it.
 *
 * ONE DEPARTURE FROM THE LETTER OF §7.4, and it is the same one `RankedBars` arrived at
 * independently: §7.4 names a `--graphic` track, but `--graphic` is also the unmarked BAR, and a
 * bar cannot sit on a track of its own colour. The track is `--rule` — the one step that sits
 * above every dark ground and below every light one — and the bar is `--graphic` or `--accent`.
 * The interval is 45% of the bar's height in both components, so a 20px figure bar carries a 9px
 * interval and a 10px row carries a 4.5px one. Two agents, one grammar.
 */

/** §7.2 — a bar in a table row. */
export const BAR_H_ROW = 10;
/** §7.2 — a bar in a figure. */
export const BAR_H_FIGURE = 20;
/** `--radius-xs`, in user units. The value end only. */
export const BAR_R = 3;

/** Any linear projection from value to user units. `bulletScale` returns one; visx scales fit too. */
export type BulletScale = (value: number) => number;

export function bulletScale(max: number, innerWidth: number): BulletScale {
  return scaleLinear<number>({
    domain: [0, max > 0 ? max : 1],
    range: [0, Math.max(0, innerWidth)],
  });
}

/*
 * A readable axis maximum. d3's `nice()` only has 1 / 2 / 5 / 10, which turns a 1,074-cell bucket
 * into a 2,000 domain and spends half the track on empty. The finer ladder keeps the longest bar
 * near the end of its track, which is the whole reason a bar chart is legible at a glance.
 */
const NICE_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalised = value / magnitude;
  const step = NICE_STEPS.find((candidate) => normalised <= candidate + 1e-9) ?? 10;
  return step * magnitude;
}

/**
 * The axis maximum for a stack of tracks: the longest bar, plus headroom, rounded up.
 *
 * The headroom is not cosmetic. It does two things the funnel depends on: it leaves room for the
 * value to sit PAST the end of its own bar rather than flipping inside it, and — the load-bearing
 * one — it keeps every measured bar visibly shorter than the full track, so the hatched
 * `NOT MEASURED` region reads as the longest object in the figure instead of tying with the
 * longest measured bar. Without it a 78.9% leader nice-ceils to a 0.8 domain and fills 98.6% of
 * its track, and the most important object on the homepage quietly stops looking like one.
 */
export function axisMax(max: number, headroom = 1.15): number {
  return niceCeil(max * headroom);
}

/**
 * A bar rounded at the value end and square at the origin (§7.2).
 *
 * `<rect rx>` rounds all four corners, which detaches the bar from its baseline — the origin end
 * has to be square because that is where the measurement starts from.
 */
export function barPath(
  x: number,
  y: number,
  width: number,
  height: number,
  r: number = BAR_R,
): string {
  const radius = Math.max(0, Math.min(r, width, height / 2));
  const right = x + width;
  const bottom = y + height;
  if (radius === 0) return `M${x},${y}H${right}V${bottom}H${x}Z`;
  return [
    `M${x},${y}`,
    `H${right - radius}`,
    `A${radius},${radius} 0 0 1 ${right},${y + radius}`,
    `V${bottom - radius}`,
    `A${radius},${radius} 0 0 1 ${right - radius},${bottom}`,
    `H${x}`,
    "Z",
  ].join("");
}

export type BulletTone = "accent" | "neutral" | "quiet";

/** Exported so a legend key can be drawn in the SAME ink as the mark it explains, never a copy. */
export const BAR_FILL: Record<BulletTone, string> = {
  /* The subject, or a value clear of its reference. */
  accent: "var(--accent)",
  /* Everything else. §7.2: hue is never spent on rank — position and length carry it. */
  neutral: "var(--graphic)",
  /* Context rather than subject: a bar that is on the page to be compared against. */
  quiet: "var(--graphic-faint)",
};

export function BulletTrack({
  scale,
  trackWidth,
  value,
  y,
  height = BAR_H_FIGURE,
  tone = "neutral",
  interval,
  reference,
  unmeasuredLabel = "NOT MEASURED",
  unmeasuredFontSize = 9,
  label,
}: {
  scale: BulletScale;
  /** Width of the plot area this track spans, in user units. */
  trackWidth: number;
  /** `null` is not zero: it renders as the hatch at full width (§4.7). */
  value: number | null;
  y: number;
  height?: number;
  tone?: BulletTone;
  /** The 95% interval, drawn on the bar. Pass `null` where there genuinely is none. */
  interval?: { lo: number; hi: number } | null;
  /** A cross-series baseline, drawn as a 2px `--fg` needle (§7.4). */
  reference?: number | null;
  /** The words that teach the hatch. Required in spirit: a hatch with no label is a texture. */
  unmeasuredLabel?: string;
  unmeasuredFontSize?: number;
  /** Row identity for tests and for the DOM to be readable. */
  label?: string;
}) {
  if (value === null) {
    return (
      <Unmeasured
        x={0}
        y={y}
        width={trackWidth}
        height={height}
        label={unmeasuredLabel}
        fontSize={unmeasuredFontSize}
        /* Square, unlike a measured bar: the hatch is a region the instrument cannot see into,
           not a quantity, and it should not borrow a bar's silhouette. */
        rx={0}
        data-row={label}
      />
    );
  }

  const barWidth = Math.max(0, Math.min(scale(value), trackWidth));
  const refX = reference == null ? null : Math.max(0, Math.min(scale(reference), trackWidth));
  const lo = interval ? Math.max(0, Math.min(scale(interval.lo), trackWidth)) : 0;
  const hi = interval ? Math.max(0, Math.min(scale(interval.hi), trackWidth)) : 0;

  return (
    <g data-row={label}>
      {/* The track. It runs the full extent at every row, which is what makes a short bar read as
          a small share of something rather than as a small object. */}
      <path d={barPath(0, y, trackWidth, height, BAR_R)} fill="var(--rule)" />
      {barWidth > 0 && <path d={barPath(0, y, barWidth, height, BAR_R)} fill={BAR_FILL[tone]} />}
      {interval && hi > lo && (
        /* The interval is the BAR CONTINUING, thinner, to the top of its range — not a band laid
           across it in another colour. Drawn at full bar height it is a second block the same size
           as the bar, and a 5-up small multiple becomes three stacked greys and two white verticals
           that nobody can parse — looked at, at 390px, before it was changed. At 45% of the height,
           in the bar's own ink, between two caps of exactly that height, it is one quantity with a
           soft end, and the only vertical that overhangs the track is the reference needle. */
        <g data-interval="95">
          <rect
            x={lo}
            y={y + height * 0.275}
            width={hi - lo}
            height={height * 0.45}
            fill={BAR_FILL[tone]}
          />
          <rect x={lo} y={y + height * 0.275} width={1} height={height * 0.45} fill="var(--fg)" />
          <rect
            x={hi - 1}
            y={y + height * 0.275}
            width={1}
            height={height * 0.45}
            fill="var(--fg)"
          />
        </g>
      )}
      {refX !== null && (
        /* 3px of overhang, not 2. The needle is the one mark in the track that is not a quantity,
           and it has to be unmistakable at a glance against the interval caps beside it: those are
           1px and stop at 45% height, this is 2px and stands proud of the track at both ends. */
        <rect
          x={Math.min(refX, trackWidth - 2)}
          y={y - 3}
          width={2}
          height={height + 6}
          fill="var(--fg)"
          data-reference="baseline"
        />
      )}
    </g>
  );
}

/**
 * The value axis under a stack of tracks: one 1px `--rule` line, 3px ticks, `readout` labels.
 *
 * Never a box and never a decorative grid (§7.2) — a reference INSIDE the plot is `<Reference>`,
 * which requires a label precisely so it cannot become one. The end labels are anchored inward so
 * the first and last never hang outside the frame.
 */
export function BulletAxis({
  frame,
  scale,
  ticks,
  format,
  fontSize = 9,
}: {
  frame: PlotFrame;
  scale: BulletScale;
  ticks: number[];
  format: (value: number) => string;
  fontSize?: number;
}) {
  const last = ticks.length - 1;
  return (
    <g data-axis="value">
      <ValueAxis frame={frame} side="bottom" />
      {ticks.map((tick, index) => {
        const x = Math.max(0, Math.min(scale(tick), frame.innerWidth));
        return (
          <g key={tick}>
            <line
              x1={x}
              x2={x}
              y1={frame.innerHeight}
              y2={frame.innerHeight + 3}
              stroke="var(--rule)"
              strokeWidth={1}
            />
            <TickLabel
              x={x}
              y={frame.innerHeight + 6}
              anchor={index === 0 ? "start" : index === last ? "end" : "middle"}
              baseline="hanging"
              fontSize={fontSize}
            >
              {format(tick)}
            </TickLabel>
          </g>
        );
      })}
    </g>
  );
}

/**
 * The value at the end of its own bar — one rule, every chart in the family.
 *
 * It sits past the bar end, and flips inside only when the bar has run out of track. `ShareBar`
 * counted characters to decide this and carried a `--bar-value-fit` escape hatch for when the
 * count was wrong (§7.4); the estimate survives, but it now has one job — keeping a number inside
 * the frame — and the number is legible either way, because on a fill it flips to the ink that
 * fill was designed to carry.
 */
export function BulletValue({
  x,
  y,
  innerWidth,
  tone = "neutral",
  fontSize = 11,
  children,
}: {
  /** The bar's end, in user units. */
  x: number;
  /** The bar's vertical centre. */
  y: number;
  innerWidth: number;
  tone?: BulletTone;
  fontSize?: number;
  children: string;
}) {
  /* Inter's tabular digits run ~0.6em; the gap is 7. Erring wide only ever moves a label inside a
     bar that had room, which is legible. Erring narrow clips it at the frame, which is not. */
  const inside = innerWidth - x < children.length * fontSize * 0.62 + 8;
  const fill = !inside
    ? "var(--fg)"
    : tone === "accent"
      ? "var(--accent-ink)"
      : "var(--surface-page)";

  return (
    <text
      x={inside ? x - 7 : x + 7}
      y={y}
      className="num"
      fontSize={fontSize}
      fill={fill}
      textAnchor={inside ? "end" : "start"}
      dominantBaseline="middle"
    >
      {children}
    </text>
  );
}
