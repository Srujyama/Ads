import type { SVGProps } from "react";
import { PatternLines } from "@visx/pattern";

/**
 * THE HATCH — "the instrument cannot see this" (docs/DESIGN-SYSTEM.md §4.7).
 *
 * One pattern, five uses, learned once and read everywhere: the funnel's *Bought* stage, the
 * substitution-matrix diagonal, `/dashboard/calibration`, `basis: carried` cells in a report, and
 * the `EXAMPLE DATA` stamp. This is the SVG twin; the CSS twin is `@utility unmeasured` in
 * app/globals.css, for tables and other non-SVG surfaces. The two must keep the same pitch, which
 * is why both are 1px on a 5px grid.
 *
 * `<HatchDefs />` renders ONCE in the root layout, inside a 0×0 svg. SVG `<defs>` are document
 * scoped, so every chart on the page reaches them by id without shipping its own copy of the
 * pattern — twelve charts, two patterns.
 *
 * It is a Server Component: `@visx/pattern` carries no client directive and uses no hooks, so the
 * `<pattern>` element is in the server-rendered HTML and costs zero client JS (verified: a route
 * with a full visx chart ships byte-identical JS to a route with a single `<p>`).
 */

export const HATCH_UNMEASURED = "hatch-unmeasured";
export const HATCH_INVALID = "hatch-invalid";

export type HatchKind = "unmeasured" | "invalid";

/** `fill={hatch()}` — the paint server reference for a hatched region. */
export function hatch(kind: HatchKind = "unmeasured"): string {
  return `url(#${kind === "invalid" ? HATCH_INVALID : HATCH_UNMEASURED})`;
}

export function HatchDefs() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        {/* Unmeasured: not run, below the detection floor, or not resolvable at this granularity. */}
        <PatternLines
          id={HATCH_UNMEASURED}
          height={5}
          width={5}
          strokeWidth={1}
          stroke="var(--graphic-faint)"
          orientation={["diagonal"]}
        />
        {/* Invalid: measured, then withdrawn — a failed gate, a broken run. Leans the other way so
            the two are distinguishable without colour, which matters in print and at 1×. */}
        <PatternLines
          id={HATCH_INVALID}
          height={4}
          width={4}
          strokeWidth={1}
          stroke="var(--flag)"
          orientation={["diagonalRightToLeft"]}
        />
      </defs>
    </svg>
  );
}

/**
 * A null value drawn at FULL EXTENT, hatched and labelled.
 *
 * **A null is never a zero.** A zero is a measurement — "we asked and the answer was never this
 * brand". A null is the absence of one, and plotting it as a short bar or a gap in a line is the
 * single most common way a chart lies. So the region occupies the whole track it would have
 * occupied had it been measured, carries the hatch, and says so in words.
 *
 * `label` is required for the same reason `caption` is required on `<Figure>`: the hatch is
 * grammar you have to be taught once, and the words are the teaching.
 */
export function Unmeasured({
  x,
  y,
  width,
  height,
  label,
  kind = "unmeasured",
  labelPlacement = "inside",
  fontSize = 9,
  rx = 0,
  ...rest
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  /** e.g. `NOT MEASURED` · `BELOW DETECTION FLOOR` · `NO DATA AT THIS GRANULARITY`. */
  label: string;
  kind?: HatchKind;
  /** `inside` centres the label on the track; `after` sets it past the end, for thin bars. */
  labelPlacement?: "inside" | "after" | "none";
  fontSize?: number;
  rx?: number;
} & Omit<SVGProps<SVGGElement>, "x" | "y" | "width" | "height">) {
  const cy = y + height / 2;

  return (
    <g data-unmeasured={kind} {...rest}>
      {/* The band sits UNDER the hatch, matching `@utility unmeasured` (background-color:
          var(--surface-band) behind the diagonals) — and it is also the failure mode: if
          `<HatchDefs />` is not mounted in the layout, `url(#hatch-unmeasured)` resolves to
          nothing and this keeps the region visible, outlined and labelled rather than blank. */}
      <rect x={x} y={y} width={width} height={height} rx={rx} fill="var(--surface-band)" />
      <rect x={x} y={y} width={width} height={height} rx={rx} fill={hatch(kind)} />
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={rx}
        fill="none"
        stroke="var(--rule-faint)"
        strokeWidth={1}
      />
      {labelPlacement !== "none" && (
        <text
          className="readout"
          fontSize={fontSize}
          fill="currentColor"
          /* The label sits ON the hatch, so it gets a halo of the page colour painted underneath
             it — the same trick as the data dot. Without it, 1px diagonals run straight through
             the counters of the type and the one word that explains the region is the hardest
             thing in the figure to read. */
          stroke="var(--surface-page)"
          strokeWidth={3}
          paintOrder="stroke"
          x={labelPlacement === "after" ? x + width + 6 : x + width / 2}
          y={cy}
          textAnchor={labelPlacement === "after" ? "start" : "middle"}
          dominantBaseline="middle"
        >
          {label}
        </text>
      )}
      {/* The hatch is decorative to a screen reader; the sentence is not. */}
      <desc>{label}</desc>
    </g>
  );
}

/**
 * The empty state (§7.2): `NO DATA AT THIS GRANULARITY`, centred on a hatched track.
 *
 * An empty chart is still a figure — it keeps its frame, its caption, its n. Collapsing it to
 * nothing hides the fact that the question was asked.
 */
export function NoDataTrack({
  width,
  height,
  label = "NO DATA AT THIS GRANULARITY",
  fontSize = 9,
}: {
  width: number;
  height: number;
  label?: string;
  fontSize?: number;
}) {
  return (
    <Unmeasured x={0} y={0} width={width} height={height} label={label} fontSize={fontSize} />
  );
}
