import { AxisBottom } from "@visx/axis";
import type { TickRendererProps } from "@visx/axis";
import { curveMonotoneX } from "@visx/curve";
import { scaleLinear } from "@visx/scale";
import { AreaClosed, LinePath } from "@visx/shape";
import { pct } from "@/lib/format";
import { ChartHover } from "./ChartHover";
import { NoDataTrack } from "./HatchDefs";
import { CIBand, DataDot, Plot, Reference, TickLabel, ValueAxis, type PlotMargin } from "./Plot";

export type SeriesDatum = {
  label: string;
  value: number;
  interval: { lo: number; hi: number };
  methodVersion: string;
  methodChange: boolean;
};

/**
 * `<IntervalSeries>` — a weekly series drawn with its confidence band (docs/DESIGN-SYSTEM.md §7.4).
 *
 * The band is the point of the chart. A bare trend line invites a reader to interpret every wiggle
 * as movement; drawing the interval makes it obvious when two weeks are indistinguishable. Method
 * changes are marked rather than smoothed over, because docs/02-evaluation-standard.md requires a
 * material method change to start a new series rather than silently rewrite the old one.
 *
 * WHAT CHANGED. This was 137 lines of hand-built `d` strings inside a stretched `viewBox`, with
 * the tick labels and the version marker lifted out into absolutely-positioned HTML at percentage
 * offsets. It is now `AreaClosed` (the band) + `LinePath` (the series) + `AxisBottom` (the time
 * axis) on `@visx/*` scales, and the percentage-overlay hack is gone.
 *
 * It is a SERVER COMPONENT. `@visx/scale`, `@visx/shape`, `@visx/curve` and `@visx/axis` carry no
 * client directive and use no client-only hooks, so the scales are solved and every `d` is
 * resolved in the RSC pass. The only client code on this chart is `<ChartHover>`, which wraps the
 * server-rendered svg as `children` — see §7.5 and the contract documented in that file.
 *
 * THE HOUSE STYLE (§7.2), which this chart shares with the other eleven: one 1px `--rule` axis on
 * the VALUE axis only and never a box; a gridline only where it carries a reference, which here is
 * the method-version change and nothing else; `readout` tick labels; a 1.5px series stroke; r=2.5
 * dots with a page-coloured halo; and `NO DATA AT THIS GRANULARITY` on a hatched track when there
 * is nothing to draw.
 */

/* ─────────────────────────────────────────────────────────────────────────────
   THE FOUR TIERS, and why a chart with text in it needs them.

   A `<text>` inside a scaled `viewBox` scales with the box. `<Plot>` caps the svg at 1:1
   (`max-inline-size: {width}px`) so a label can never BALLOON — that is the bug that pushed the
   old version's labels out into HTML — but it still shrinks when the container is narrower than
   the authored width. Measured, this component's container runs from **204px** (the brand page's
   two-up grid at a 640px viewport) to **1598px** (the dashboard's wide panel at 1920). One
   authored width cannot serve an 8× range: at 720 units the 204px case paints a 10-unit label at
   2.8px.

   So the chart is authored four times and the container picks one, in pure CSS with a container
   query — no `ResponsiveContainer`, no measurement, no client JS. Measured worst-case scale is
   0.73, at the 204px column; everywhere else it is 0.82–1.00, so the axis sits between 8px and
   11px at every width the site actually renders. The hidden tiers are `display: none`, so they
   are not focusable and not announced; `<ChartHover>` skips them by their zero-sized rects.

   Container breakpoints are Tailwind's `@md` (28rem), `@2xl` (42rem) and `@5xl` (64rem), against
   the `@container` on the wrapper — the CONTAINER, not the viewport, because the same viewport
   gives this chart a 204px column on one route and a 686px panel on another. The chart is left
   aligned rather than centred: it caps at its authored width, and a capped chart floating in the
   middle of a 1600px panel reads as detached from the panel head above it.
   ──────────────────────────────────────────────────────────────────────────── */

type Tier = {
  key: string;
  /** Container-query classes that show exactly this tier and hide the other three. */
  show: string;
  width: number;
  height: number;
  margin: PlotMargin;
  /** Dates on the time axis. Two is enough to bound a series; five is as many as 1200px holds. */
  xTicks: number;
  fontSize: number;
};

const TIERS: readonly Tier[] = [
  {
    key: "sm",
    show: "@md:hidden",
    width: 280,
    height: 190,
    margin: { top: 16, right: 12, bottom: 24, left: 34 },
    xTicks: 2,
    fontSize: 11,
  },
  {
    key: "md",
    show: "hidden @md:block @2xl:hidden",
    width: 560,
    height: 250,
    margin: { top: 18, right: 16, bottom: 26, left: 40 },
    xTicks: 3,
    fontSize: 10,
  },
  {
    key: "lg",
    show: "hidden @2xl:block @5xl:hidden",
    width: 820,
    height: 300,
    margin: { top: 20, right: 18, bottom: 26, left: 42 },
    xTicks: 4,
    fontSize: 10,
  },
  {
    key: "xl",
    show: "hidden @5xl:block",
    width: 1200,
    height: 360,
    margin: { top: 22, right: 20, bottom: 28, left: 48 },
    xTicks: 5,
    fontSize: 11,
  },
];

export function IntervalSeries({
  data,
  label,
  id,
}: {
  data: SeriesDatum[];
  label: string;
  /** Chart id, for the `aria-describedby` hint. Defaults to a slug of `label`. */
  id?: string;
}) {
  const chartId = `series-${slug(id ?? label)}`;
  const title = `${label}: pick rate week by week, with the margin of error around each week`;

  /* The empty state is still a figure (§7.2). Collapsing to `null` — which is what this component
     used to do — hides the fact that the question was asked at all. */
  if (data.length < 2) {
    const tier = TIERS[TIERS.length - 1]!;
    return (
      <Plot
        title={`${label}: pick rate week by week`}
        desc="Not enough weekly runs to draw a series yet."
        width={tier.width}
        height={tier.height}
        margin={tier.margin}
      >
        {(frame) => (
          <NoDataTrack width={frame.innerWidth} height={frame.innerHeight} fontSize={10} />
        )}
      </Plot>
    );
  }

  const desc = seriesDesc(data, label);

  return (
    <ChartHover id={chartId} className="@container">
      {TIERS.map((tier) => (
        <div key={tier.key} className={tier.show}>
          <SeriesPlot data={data} tier={tier} chartId={chartId} title={title} desc={desc} />
        </div>
      ))}
    </ChartHover>
  );
}

function SeriesPlot({
  data,
  tier,
  chartId,
  title,
  desc,
}: {
  data: SeriesDatum[];
  tier: Tier;
  chartId: string;
  title: string;
  desc: string;
}) {
  const lo = Math.min(...data.map((point) => point.interval.lo));
  const hi = Math.max(...data.map((point) => point.interval.hi));
  const pad = (hi - lo) * 0.18 || 0.02;
  const domain: [number, number] = [Math.max(0, lo - pad), hi + pad];

  const last = data.length - 1;
  const current = data[last]!;
  const changeIndex = data.findIndex((point, index) => index > 0 && point.methodChange);
  const change = changeIndex > 0 ? data[changeIndex]! : null;

  const tickIndexes = [
    ...new Set(
      Array.from({ length: tier.xTicks }, (_, i) => Math.round((i * last) / (tier.xTicks - 1))),
    ),
  ];

  return (
    <Plot
      /* `role="group"`, NOT the default `role="img"`: the subtree of a `role="img"` is
         presentational, which would hide all twelve focusable data points from a screen reader.
         The name still comes from `aria-label`; the summary from `<desc>`. */
      role="group"
      aria-label={title}
      title={title}
      desc={desc}
      width={tier.width}
      height={tier.height}
      margin={tier.margin}
    >
      {(frame) => {
        const x = scaleLinear({ domain: [0, last], range: [0, frame.innerWidth] });
        const y = scaleLinear({ domain, range: [frame.innerHeight, 0], nice: true });
        const hit = Math.min(22, Math.max(10, frame.innerWidth / last));
        /*
         * The focus ring has to fit BETWEEN two points, not just around one. At a fixed r=7 the
         * rings are 14px wide, and on a 390px viewport the weekly points sit closer than that —
         * so the neighbour's ring painted over the focused point's own centre. `tools/ux.mjs
         * --mobile` caught it as "focus stop is on screen but covered by circle": the occluder is
         * a sibling <g>'s ring, which is why the hit test called it covered even though the
         * element is correctly labelled and perfectly visible at 1440.
         * Half the point spacing, less a pixel so two rings never touch, clamped so the ring stays
         * a ring at both ends.
         */
        const ringR = Math.min(7, Math.max(3.5, frame.innerWidth / last / 2 - 1));

        return (
          <>
            {/* THE BAND. `AreaClosed` with an explicit `y0` is a true band rather than an area to
                a baseline, and `<CIBand>` supplies the 14% fill and the mask that fades it at ±1
                half-width (§4.8) — figures only, never a table row. */}
            <CIBand>
              <AreaClosed
                data={data}
                x={(_, index) => x(index)}
                y0={(d) => y(d.interval.lo)}
                y1={(d) => y(d.interval.hi)}
                yScale={y}
                curve={curveMonotoneX}
                stroke="none"
              />
            </CIBand>

            <LinePath
              data={data}
              x={(_, index) => x(index)}
              y={(d) => y(d.value)}
              curve={curveMonotoneX}
              stroke="var(--accent)"
              strokeWidth={1.5}
              fill="none"
            />

            {/* The method-version change, as the one reference this chart is allowed (§7.2).
                `<Reference>` is the house gridline: 1px, dashed 2 4, ends faded so it never
                touches the frame and reads as a border. */}
            {change && (
              <Reference
                frame={frame}
                x={x(changeIndex)}
                fontSize={9}
                label={methodLabel()}
              />
            )}

            <AxisBottom
              scale={x}
              top={frame.innerHeight}
              tickValues={tickIndexes}
              tickFormat={(value) => data[Math.round(Number(value))]?.label ?? ""}
              hideAxisLine
              hideTicks
              tickLength={0}
              tickLabelProps={(_, index, values) => ({
                fontSize: tier.fontSize,
                textAnchor: index === 0 ? "start" : index === values.length - 1 ? "end" : "middle",
              })}
              tickComponent={renderTick}
            />

            {y.ticks(tier.xTicks <= 2 ? 3 : 4).map((value) => (
              <TickLabel key={value} x={-8} y={y(value)} fontSize={tier.fontSize}>
                {pct(value, 0)}
              </TickLabel>
            ))}

            <ValueAxis frame={frame} />

            {/* THE DATA POINTS. Each one is a focusable button carrying its own numbers — the
                contract `<ChartHover>` reads off the DOM, and the reason the series can be walked
                with the arrow keys before any JS has run. */}
            {data.map((point, index) => {
              const cx = x(index);
              const cy = y(point.value);
              const note = point.methodChange
                ? methodLabel()
                : undefined;

              return (
                <g
                  key={point.label}
                  data-hover-point=""
                  data-label={point.label}
                  data-value={pct(point.value)}
                  data-interval={`${pct(point.interval.lo)} – ${pct(point.interval.hi)}`}
                  {...(note ? { "data-note": note } : null)}
                  tabIndex={0}
                  role="button"
                  aria-describedby={`${chartId}-hint`}
                  aria-label={`${point.label}: ${pct(point.value)}, interval ${pct(
                    point.interval.lo,
                  )} to ${pct(point.interval.hi)}${
                    point.methodChange ? `. Method version ${point.methodVersion} starts here` : ""
                  }`}
                >
                  <rect x={cx - hit / 2} y={cy - hit / 2} width={hit} height={hit} fill="transparent" />
                  <circle
                    className="chart-point__ring"
                    cx={cx}
                    cy={cy}
                    r={ringR}
                    fill="none"
                    stroke="var(--focus)"
                    strokeWidth={1.5}
                  />
                  <DataDot cx={cx} cy={cy} tone={index === last ? "accent" : "graphic"} />
                </g>
              );
            })}

            {/* The terminal point is the printed headline figure — the value `verify-corpus` pins
                to the number beside the chart — so it is drawn twice: once as a walkable dot
                above, once as the accent mark the eye lands on. */}
            <DataDot cx={x(last)} cy={y(current.value)} r={3.5} />
          </>
        );
      }}
    </Plot>
  );
}

/**
 * The DRAWN label on the discontinuity. It used to read `PILOT 0.3 → 0.4`, built from the two
 * version strings either side of the break.
 *
 * POLISH §P1.1 puts the method version on `/methodology` and in the API envelope and nowhere else,
 * and the owner has asked three times for that token to stop appearing. A slop scan of all 30
 * rendered routes found it surviving here, and only here, on `/dashboard` and `/brands/[slug]` —
 * two of the routes he actually reads.
 *
 * The marker is NOT the slop and does not move: a series measured two different ways either side
 * of a line is a comparability statement, which §14 and POLISH both protect. But the marker's job
 * has never needed the identifier — it says *do not read across this line*, and `METHOD CHANGE`
 * says that in the words the reader needs. Which versions they were is one click away on
 * `/methodology`.
 *
 * NOTHING IS LOST FROM THE ACCESSIBILITY TREE. The point's own `aria-label` still announces
 * "Method version Pilot 0.4 starts here", and `seriesDesc` still names the version in the figure's
 * description. This function is the painted string only, and the painted string is the one §P1.1
 * is about.
 */
function methodLabel(): string {
  return "METHOD CHANGE";
}

/**
 * The summary a screen reader hears in place of the picture. Deliberately NOT all twelve values —
 * every point is its own labelled button, so reading the series twice would be noise. This is the
 * shape of the series and the one discontinuity in it.
 */
function seriesDesc(data: SeriesDatum[], label: string): string {
  const first = data[0]!;
  const last = data[data.length - 1]!;
  const change = data.find((point, index) => index > 0 && point.methodChange);
  return [
    `${data.length} weekly points for ${label}, from ${pct(first.value)} on ${first.label} to ${pct(
      last.value,
    )} on ${last.label}.`,
    `The shaded band is the 95% interval; the latest week runs ${pct(last.interval.lo)} to ${pct(
      last.interval.hi,
    )}.`,
    change
      ? `Method version ${change.methodVersion} starts at ${change.label} and is marked, not smoothed over.`
      : "No method change in this window.",
  ].join(" ");
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "chart"
  );
}

function renderTick({ x, y, formattedValue, textAnchor, fontSize }: TickRendererProps) {
  return (
    <TickLabel
      x={x}
      y={y}
      anchor={(textAnchor as "start" | "middle" | "end" | undefined) ?? "middle"}
      baseline="auto"
      fontSize={typeof fontSize === "number" ? fontSize : 10}
    >
      {formattedValue}
    </TickLabel>
  );
}
