import type { CSSProperties } from "react";
import { curveMonotoneX } from "@visx/curve";
import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { pct } from "@/lib/format";

const W = 100;
const H = 32;
const PAD = 3;

/**
 * Twelve-week trace with a mark on the current value (docs/DESIGN-SYSTEM.md §7.2, §7.4).
 *
 * **The final point is the number printed beside it.** That invariant is enforced in
 * scripts/verify-corpus.ts against the corpus itself, so a sparkline here can never drift from its
 * own headline figure — which is why the terminal dot is the one thing in this glyph that gets the
 * accent: it is the reading the table row already states, drawn where the series arrives at it.
 *
 * `@visx/shape`'s `LinePath` with `curveMonotoneX` — monotone rather than a basis spline because a
 * spline invents local minima the weeks do not contain, and a twelve-point series is short enough
 * that an invented dip is a quarter of the picture.
 *
 * THE STRETCHED BOX, AND THE ROUND DOT. A sparkline has to fill whatever cell it is handed —
 * `width="100%"` in one call site, `5rem` in another — so the viewBox is stretched
 * (`preserveAspectRatio="none"`) and the scale is non-uniform. Two consequences, both handled
 * rather than lived with: the trace keeps an even 1.5px weight through `vector-effect:
 * non-scaling-stroke`, and the dot is drawn as a **zero-length path with a round cap** instead of
 * a `<circle>`, because a circle in a stretched box is an ellipse. A round cap on a non-scaling
 * stroke is a true circle in device space at any cell size, and its diameter is the stroke width:
 * 5 user units of stroke is the house's r = 2.5, and the 7-unit stroke painted under it in the
 * page colour is the house's 1px halo (§7.2) — exact, and it follows the theme.
 *
 * Server Component: `@visx/shape`, `@visx/scale` and `@visx/curve` carry no client directive and
 * call no hooks, so this is geometry in the RSC pass and zero client JS.
 */
export function Sparkline({
  points,
  label,
  width,
  height,
}: {
  points: number[];
  /** Names the glyph for a screen reader. The `<title>` is built from it and the series. */
  label: string;
  /** CSS length. `100%` is legal and is why the box stretches. */
  width?: string;
  height?: string;
}) {
  const box: CSSProperties = {
    display: "block",
    inlineSize: width ?? "5.5rem",
    blockSize: height ?? "1.6rem",
    overflow: "visible",
  };

  /* One point is not a series. It still occupies its cell, hatched and named, rather than
     collapsing to an empty table cell that reads as "nothing happened" (§7.2). */
  if (points.length < 2) {
    return (
      <span
        role="img"
        aria-label={`${label}: no series at this granularity`}
        className="unmeasured rounded-xs"
        style={box}
      />
    );
  }

  const lo = Math.min(...points);
  const hi = Math.max(...points);
  /* A flat series is a real result. Centre it rather than pinning it to the floor, which is what
     a zero-span domain would otherwise draw and which reads as a collapse. */
  const flat = hi === lo;

  const x = scaleLinear<number>({ domain: [0, points.length - 1], range: [PAD, W - PAD] });
  const y = scaleLinear<number>({
    domain: flat ? [lo - 1, hi + 1] : [lo, hi],
    range: [H - PAD, PAD],
  });

  const first = points[0]!;
  const last = points[points.length - 1]!;
  const direction = last > first ? "rising" : last < first ? "falling" : "flat";
  const cx = x(points.length - 1);
  const cy = y(last);
  /* `l0,0` — a zero-length segment. With a round cap it is stroked as a dot (SVG 1.1 §11.4), and
     that dot is immune to the viewBox stretch above. */
  const dot = `M${cx.toFixed(2)},${cy.toFixed(2)}l0,0`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" style={box}>
      <title>{`${label}: ${direction}, ${pct(first)} to ${pct(last)} over ${points.length} weeks`}</title>
      <LinePath<number>
        data={points}
        x={(_, index) => x(index)}
        y={(value) => y(value)}
        curve={curveMonotoneX}
        fill="none"
        stroke="var(--graphic)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={dot}
        fill="none"
        stroke="var(--surface-page)"
        strokeWidth={7}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={dot}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={5}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
