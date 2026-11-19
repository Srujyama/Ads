import type { ReactNode, SVGProps } from "react";
import { Group } from "@visx/group";

/**
 * `<Plot>` — the svg frame every figure in the system is drawn on (docs/DESIGN-SYSTEM.md §7.1–7.2).
 *
 * THE RENDERING MODEL: server-rendered inline SVG via `@visx/*` primitives. visx supplies the
 * scales and the path generators; **we keep authorship of the marks, the domain semantics and the
 * accessibility.** `viewBox` + `width="100%"` gives responsiveness with no `ResponsiveContainer`
 * and no client JS. Hover, when a chart needs it, is one thin client overlay on top (`ChartHover`)
 * — never the chart itself.
 *
 * This is a Server Component and it must stay one. `@visx/scale`, `@visx/shape`, `@visx/group`,
 * `@visx/curve` and `@visx/pattern` carry no client directive and (outside `SplitLinePath`) call
 * no hooks, so they render in the RSC pass. Measured: a route rendering `AreaClosed` + `LinePath` +
 * `Bar` + `PatternLines` ships **byte-identical JS** to a route rendering a single `<p>`
 * (3,722,318 B of dev chunks either way). `@visx/tooltip` and `@visx/event` are the client-only
 * ones; they belong in `ChartHover` and nowhere else.
 *
 * THE HOUSE STYLE, which this file is the enforcement point for:
 *   · axis line — 1px `--rule`, on the VALUE axis only, never a box
 *   · gridline — only when it carries a reference, which is why `<Reference label>` is required
 *   · gridline ends — faded, because a line that touches the frame reads as a border
 *   · series stroke 1.5px · data dot r=2.5 with a 1px page-coloured halo
 *   · confidence band — `.ci-band`, masked to fade, FIGURES ONLY (§4.8)
 */

export type PlotMargin = { top: number; right: number; bottom: number; left: number };

export type PlotFrame = {
  /** Full viewBox width, in user units. */
  width: number;
  /** Full viewBox height, in user units. */
  height: number;
  margin: PlotMargin;
  /** Drawable width inside the margins. Scales are built against this. */
  innerWidth: number;
  /** Drawable height inside the margins. */
  innerHeight: number;
};

const DEFAULT_MARGIN: PlotMargin = { top: 8, right: 8, bottom: 20, left: 34 };

export function plotFrame(
  width: number,
  height: number,
  margin: Partial<PlotMargin> = {},
): PlotFrame {
  const m = { ...DEFAULT_MARGIN, ...margin };
  return {
    width,
    height,
    margin: m,
    innerWidth: Math.max(0, width - m.left - m.right),
    innerHeight: Math.max(0, height - m.top - m.bottom),
  };
}

export type PlotProps = {
  /**
   * The one-sentence description a screen reader hears in place of the picture. Required: a chart
   * with no `<title>` is announced as "graphic", which is the same as not shipping it.
   */
  title: string;
  /**
   * The numbers, read out. This is where the series values go in words — it is the only way a
   * non-sighted reader gets the data when the chart is not backed by a real `<table>`.
   */
  desc?: string;
  width: number;
  height: number;
  margin?: Partial<PlotMargin>;
  /** `width="100%"`, the default. Set false to pin the svg to its user-unit size. */
  fluid?: boolean;
  /**
   * Allow the svg to scale ABOVE 1:1. Off by default, and that default is load-bearing.
   *
   * A `<text>` inside a stretched viewBox scales with it: a 640-unit chart in a 1250px panel
   * paints a `font-size: 9` tick label at 17.6px, which is how a chart ends up with its axis set
   * in display type (`IntervalSeries` hit exactly this and had to move its labels out to HTML).
   * Capping at `max-inline-size: {width}px` means user units are never larger than CSS pixels, so
   * a label can only ever be *smaller* than authored, never ballooned. **Author `width` at the
   * widest the chart is actually rendered at.** Turn this on only for text-free geometry — a
   * sparkline, a residue strip.
   */
  stretch?: boolean;
  className?: string;
  /**
   * Children are drawn inside the margins — the origin is the top-left of the plot area, not of
   * the svg. Pass a function to receive the frame and build scales against `innerWidth` /
   * `innerHeight`; both forms run on the server.
   */
  children: ReactNode | ((frame: PlotFrame) => ReactNode);
} & Omit<SVGProps<SVGSVGElement>, "width" | "height" | "children" | "title" | "className" | "ref">;

export function Plot({
  title,
  desc,
  width,
  height,
  margin,
  fluid = true,
  stretch = false,
  className,
  children,
  ...rest
}: PlotProps) {
  const frame = plotFrame(width, height, margin);

  return (
    <>
      <ChartLayerStyle />
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={fluid ? "100%" : width}
        height={fluid ? undefined : height}
        role="img"
        className={className}
        /* The svg carries the page's type so `<text>` inherits Inter / JetBrains Mono and flips
           with the theme. That is the thing a canvas chart library cannot do. */
        style={
          fluid
            ? { display: "block", height: "auto", maxInlineSize: stretch ? undefined : width }
            : { display: "block" }
        }
        {...rest}
      >
        <title>{title}</title>
        {desc && <desc>{desc}</desc>}
        <defs>
          {/* The end-fade for reference rules, as a GRADIENT STROKE rather than a CSS mask.
              A horizontal `<line>` has a zero-height bounding box, and both `mask-image` and an
              `objectBoundingBox` gradient are undefined on a zero-area box — the rule simply
              stops rendering (verified in Chromium: the dashed line disappeared entirely).
              `gradientUnits="userSpaceOnUse"` sidesteps the box. The id carries the dimensions,
              so two charts of the same size share one def and never collide. */}
          <linearGradient
            id={fadeId("x", frame.innerWidth)}
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={0}
            x2={frame.innerWidth}
            y2={0}
          >
            <stop offset="0%" stopColor="var(--graphic-faint)" stopOpacity={0} />
            <stop offset="4%" stopColor="var(--graphic-faint)" stopOpacity={1} />
            <stop offset="96%" stopColor="var(--graphic-faint)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--graphic-faint)" stopOpacity={0} />
          </linearGradient>
          <linearGradient
            id={fadeId("y", frame.innerHeight)}
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={0}
            x2={0}
            y2={frame.innerHeight}
          >
            <stop offset="0%" stopColor="var(--graphic-faint)" stopOpacity={0} />
            <stop offset="4%" stopColor="var(--graphic-faint)" stopOpacity={1} />
            <stop offset="96%" stopColor="var(--graphic-faint)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--graphic-faint)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Group left={frame.margin.left} top={frame.margin.top}>
          {typeof children === "function" ? children(frame) : children}
        </Group>
      </svg>
    </>
  );
}

/** Stable, collision-free id for the reference-rule end fade. No `useId` — this is a server pass. */
function fadeId(axis: "x" | "y", extent: number): string {
  return `plot-fade-${axis}-${Math.round(extent)}`;
}

/**
 * The value axis. **One line, 1px `--rule`, never a box, and only on the axis that carries
 * values.** A category axis is already drawn by its own labels; an L of two rules is a chart
 * pretending to be a spreadsheet.
 */
export function ValueAxis({
  frame,
  side = "left",
}: {
  frame: PlotFrame;
  side?: "left" | "bottom";
}) {
  const { innerWidth, innerHeight } = frame;
  return side === "left" ? (
    <line x1={0} x2={0} y1={0} y2={innerHeight} stroke="var(--rule)" strokeWidth={1} />
  ) : (
    <line
      x1={0}
      x2={innerWidth}
      y1={innerHeight}
      y2={innerHeight}
      stroke="var(--rule)"
      strokeWidth={1}
    />
  );
}

/**
 * A gridline, and **the only gridline this system draws.**
 *
 * `label` is required and that is the whole design: a rule across a chart is allowed exactly when
 * it carries a reference the reader needs — a baseline, a detection floor, a method-version
 * change, zero, index 1.0×. Decorative grids are what makes a chart look like a screenshot of a
 * spreadsheet, and they are banned. The ends are masked, because a line that reaches the frame
 * edge reads as a border.
 */
export function Reference({
  frame,
  y,
  x,
  label,
  labelAnchor = "end",
  fontSize = 9,
  tone = "faint",
}: {
  frame: PlotFrame;
  /** Reference value already projected into user units — `yScale(value)`. */
  y?: number;
  /** Vertical reference already projected into user units — `xScale(value)`. */
  x?: number;
  /** e.g. `DETECTION FLOOR` · `INDEX 1.0×` · `METHOD 0.4`. Required: see above. */
  label: string;
  labelAnchor?: "start" | "end";
  fontSize?: number;
  tone?: "faint" | "flag";
}) {
  const horizontal = y !== undefined;
  const pos = horizontal ? y : (x ?? 0);
  /* The ends fade so the rule never touches the frame — a line that reaches the edge reads as a
     border. `--flag` references (a withdrawn run, a broken gate) keep a solid stroke: that one is
     supposed to be alarming. */
  const stroke =
    tone === "flag"
      ? "var(--flag)"
      : `url(#${fadeId(horizontal ? "x" : "y", horizontal ? frame.innerWidth : frame.innerHeight)})`;

  return (
    <g data-reference={label}>
      <line
        x1={horizontal ? 0 : pos}
        x2={horizontal ? frame.innerWidth : pos}
        y1={horizontal ? pos : 0}
        y2={horizontal ? pos : frame.innerHeight}
        stroke={stroke}
        strokeWidth={1}
        strokeDasharray="2 4"
      />
      <text
        className="readout"
        fontSize={fontSize}
        fill="currentColor"
        /* Halo: the label often lands on the band or on a hatched region. */
        stroke="var(--surface-page)"
        strokeWidth={3}
        paintOrder="stroke"
        x={horizontal ? (labelAnchor === "end" ? frame.innerWidth : 0) : pos + 4}
        y={horizontal ? (pos ?? 0) - 4 : 8}
        textAnchor={horizontal ? labelAnchor : "start"}
      >
        {label}
      </text>
    </g>
  );
}

/**
 * A tick label. `readout` at `text-rd-xs`, `--fg-caption` — the same readout type as every other
 * machine-set string on the site, so the chart is set in the page's own type.
 *
 * `fontSize` is in USER UNITS, not CSS pixels: a `<text>` inside a scaled `viewBox` scales with
 * it. `<Plot>` caps the scale at 1:1 so a label can never balloon, but it still SHRINKS when the
 * container is narrower than `width` — a 1040-unit chart in a 390px phone viewport paints a 9 at
 * 3.4px. For a chart that has to be legible on mobile, either author a narrower `width` for that
 * breakpoint or put the labels in HTML beside the svg, which is what `IntervalSeries` does and
 * why.
 */
export function TickLabel({
  x,
  y,
  children,
  anchor = "end",
  baseline = "middle",
  fontSize = 9,
  className = "readout",
}: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  baseline?: "middle" | "hanging" | "auto";
  fontSize?: number;
  className?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      className={className}
      fontSize={fontSize}
      fill="currentColor"
      textAnchor={anchor}
      dominantBaseline={baseline}
    >
      {children}
    </text>
  );
}

/**
 * A data dot: `r: 2.5`, plus a 1px halo of the page colour so the dot separates from the line
 * running behind it. The halo is a `drop-shadow`, not a second circle, so it costs nothing and
 * follows the theme.
 */
export function DataDot({
  cx,
  cy,
  tone = "accent",
  r = 2.5,
}: {
  cx: number;
  cy: number;
  tone?: "accent" | "graphic" | "fg";
  r?: number;
}) {
  const fill =
    tone === "accent" ? "var(--accent)" : tone === "graphic" ? "var(--graphic)" : "var(--fg)";
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={fill}
      style={{ filter: "drop-shadow(0 0 1px var(--surface-page))" }}
    />
  );
}

/**
 * The confidence band (§4.8). Wrap the band geometry — an `AreaClosed`, a set of rects — and it
 * picks up the fill, the 14% opacity and the mask that fades it at ±1 half-width.
 *
 * **In a FIGURE, and only in a figure.** A hard-edged band in a 44px table row reads as a
 * rendering bug; that surface uses `<Measure>`, which never blurs, fades or masks. The
 * `data-blur="ci"` attribute is the allowlist key `tools/depth.mjs` checks — it is emitted here
 * and nowhere else.
 *
 * Children inherit `fill`, so pass geometry with no fill of its own.
 */
export function CIBand({
  children,
  tone = "accent",
  tie = false,
}: {
  children: ReactNode;
  tone?: "accent" | "graphic";
  /** Two intervals that overlap: the overlapping region physically brightens (§4.8). */
  tie?: boolean;
}) {
  const band = (
    <g className="ci-band" data-blur="ci" data-tone={tone}>
      {children}
    </g>
  );
  return tie ? <g className="tie-group">{band}</g> : band;
}

/**
 * The chart layer's own CSS (§4.8, §7.2). It lives here rather than in app/globals.css because it
 * is chart grammar, not system vocabulary: `.ci-band` is meaningless outside an svg, and the hard
 * rule in §4.8 is that this fade exists in the chart layer ONLY.
 *
 * `precedence` makes React hoist it into `<head>` and `href` dedupes it, so twelve figures on one
 * page emit one stylesheet — and it streams correctly under RSC because React owns the insertion.
 */
export function ChartLayerStyle() {
  return (
    <style href="chosen-chart-layer" precedence="medium">
      {CHART_LAYER_CSS}
    </style>
  );
}

const CHART_LAYER_CSS = `
.ci-band { fill: var(--accent); fill-opacity: 0.14;
  mask: linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%);
  -webkit-mask: linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%); }
.ci-band[data-tone="graphic"] { fill: var(--graphic); }
.tie-group { isolation: isolate; }
@supports (mix-blend-mode: plus-lighter) { .tie-group .ci-band { mix-blend-mode: plus-lighter; } }
@supports not (mix-blend-mode: plus-lighter) { .tie-group .ci-band { opacity: 0.6; } }
/* §4.13 — at raised contrast the band stops being a whisper and the fade comes off, because a
   14% wash masked at both ends is exactly what a high-contrast user cannot see. */
@media (prefers-contrast: more) {
  .ci-band { fill-opacity: 0.26; mask: none; -webkit-mask: none; }
}
`;
