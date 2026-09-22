import { curveMonotoneX } from "@visx/curve";
import { scaleLinear } from "@visx/scale";
import { AreaClosed, LinePath } from "@visx/shape";
import { count, pct } from "@/lib/format";
import { hatch } from "./HatchDefs";
import { CIBand, DataDot, Plot, TickLabel, type PlotMargin } from "./Plot";

/**
 * `<CalibrationPlot>` — **the join, drawn** (docs/26-ai-commerce-measurement.md).
 *
 * The product is `CHOICE → TRAFFIC → PURCHASE`, and it is the ARROW, not the first box. Every
 * other figure on this site draws the first box. This one draws the arrow, by putting the two
 * series that have to be correlated on ONE clock:
 *
 * ```
 *   SHARE OF CHOICE · MEASURED WEEKLY          ╭──╮                        MEASURED
 *   ─────────────────────────────────────  ╭───╯  ╰──
 *   AI-ATTRIBUTED ORDERS · MODELLED     ░░░░░░░░░░░░░░░░░░   EXAMPLE DATA · MODELLED
 *   ░░░░░░░░░░ influenced, dashed ░░░░░╱▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀
 *   Jul 3                                                                     Sep 18
 * ```
 *
 * ## The demo build, and the line it does not cross
 *
 * This figure used to draw the lower lane as one hatched block reading `0 SOURCES CONNECTED`,
 * because there was no commerce data in the repository. `docs/26-ai-commerce-measurement.md`'s
 * amendment supersedes that: the owner needs a demo, `lib/commerce` models traffic and purchase
 * deterministically from the measured choice corpus, and those numbers now ship. The rule it ships
 * under is the one the whole site already runs on:
 *
 * > Fabricated data is fine. Fabricated data **presented as real** is not.
 *
 * So the two lanes are drawn in two different grammars, and a reader can tell which is which
 * without reading a word of prose:
 *
 * | | measured lane | modelled lane |
 * |---|---|---|
 * | series | solid 1.5px `--accent` | solid 1.5px `--graphic` |
 * | uncertainty | the real 95% band (`<CIBand>`) | none — a model has no sampling error |
 * | ground | the page | `url(#hatch-unmeasured)`, the instrument's own "I did not see this" (§4.7) |
 * | mark | `MEASURED` | `EXAMPLE DATA · MODELLED` |
 *
 * **Both lanes now carry a value axis**, which the empty-state version deliberately refused: an
 * axis implies a quantity, and there was no quantity under the hatch. There is one now, so it gets
 * a scale — hatched, because the quantity is generated rather than observed.
 *
 * ## The attribution gap, drawn rather than asserted
 *
 * The lower lane carries TWO series, and the distance between them is the most interesting number
 * on the site. `attributed` is what a merchant's referral analytics can SEE. `influenced` is what
 * the assistant actually caused — including the shopper who is told to buy On, does not click,
 * and types the brand into a browser two days later, which the merchant logs as direct. Referral
 * data cannot see that order, so an AI-commerce figure built only from referral data understates
 * AI by whatever the gap is. Drawing the caused series as a faint dashed ceiling over the visible
 * one states that in the picture: *this is what you can see, and this is what happened.*
 *
 * The correlation beside this figure is computed on the ATTRIBUTED series, never the influenced
 * one — you cannot calibrate against a quantity nobody can observe.
 *
 * A Server Component, like every other chart here: `@visx/scale`, `@visx/shape` and `@visx/curve`
 * carry no client directive, so the scales are solved and every `d` is resolved in the RSC pass
 * (§7.1).
 *
 * TWO TIERS, for the reason `IntervalSeries` documents at length: a `<text>` inside a scaled
 * `viewBox` scales with it, so a chart authored once at 800 units paints its axis at 4px in a
 * phone-width panel. The container picks the tier in CSS, with no measurement and no client JS.
 * Measured containers for this figure: ~803px in the dashboard panel at 1440, ~322px at 390.
 */

export type CalibrationDatum = {
  /** The week, as the axis prints it — `Sep 18`. */
  label: string;
  /** Share of Choice, 0..1. MEASURED. */
  choice: number;
  /** The real 95% interval on `choice`. */
  interval: { lo: number; hi: number };
  /** AI-attributed orders that week — what referral analytics can see. MODELLED. */
  attributed: number;
  /** AI-influenced orders that week — what the assistant caused. MODELLED. */
  influenced: number;
};

type Tier = {
  key: string;
  /** Container-query classes that show exactly this tier and hide the other. */
  show: string;
  width: number;
  height: number;
  margin: PlotMargin;
  xTicks: number;
  fontSize: number;
  /** The modelled lane's height in user units. */
  purchaseH: number;
  /** The air between the two lanes. They are separate readings, not a stacked area. */
  gap: number;
  /** Phone width: a lane's label and its mark share one baseline, so both take their short form. */
  compact: boolean;
};

const TIERS: readonly Tier[] = [
  {
    key: "sm",
    show: "@2xl:hidden",
    width: 360,
    height: 300,
    margin: { top: 26, right: 12, bottom: 22, left: 40 },
    xTicks: 2,
    fontSize: 11,
    purchaseH: 78,
    gap: 26,
    compact: true,
  },
  {
    key: "lg",
    show: "hidden @2xl:block",
    width: 800,
    height: 340,
    margin: { top: 26, right: 16, bottom: 24, left: 46 },
    xTicks: 5,
    fontSize: 10,
    purchaseH: 104,
    gap: 30,
    compact: false,
  },
];

/** `1.4K`, `12K`, `840`. An axis label is four characters wide or it is not an axis label. */
function ordersTick(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}K`;
  return String(Math.round(value));
}

/**
 * A lane's two strings, each with the form it takes when the chart is 360 units wide.
 *
 * The label and the mark share one baseline, left- and right-anchored, so at phone width a long
 * label runs straight through the mark — measured at 390px, `AI-ATTRIBUTED ORDERS · DASHED:
 * CAUSED, INCLUDING UNATTRIBUTED` overprinted `EXAMPLE DATA · MODELLED` and neither was readable.
 * `compact` is not a nicety: **the mark is the stamp**, and a stamp that collides with a label is
 * a modelled figure with no stamp on it.
 */
export type CalibrationLane = {
  label: string;
  /** Phone width. Required in practice for any label over ~22 characters. */
  compact?: string;
  /** Right-anchored over the lane: `MEASURED`, or `EXAMPLE DATA · MODELLED`. */
  mark: string;
  /** Phone width. */
  markCompact?: string;
};

export function CalibrationPlot({
  series,
  choice,
  purchase,
  subject,
}: {
  /** Both lanes, on one clock. Twelve weeks, aligned by index. */
  series: CalibrationDatum[];
  /** The measured lane's strings. */
  choice: CalibrationLane;
  /** The modelled lane's strings. Its `mark` carries the stamp. */
  purchase: CalibrationLane;
  /** Whose series this is — for the accessible name. */
  subject: string;
}) {
  const title = `${subject}: measured share of choice week by week, against modelled AI-attributed orders over the same weeks`;
  const first = series[0];
  const last = series[series.length - 1];
  const desc =
    series.length >= 2 && first && last
      ? `Measured share of choice runs from ${pct(first.choice)} in the week of ${first.label} to ` +
        `${pct(last.choice)} in the week of ${last.label}, each week with a 95% interval. ` +
        `Modelled AI-attributed orders run from ${count(first.attributed)} to ${count(last.attributed)} ` +
        `over the same weeks, against ${count(first.influenced)} to ${count(last.influenced)} ` +
        `modelled AI-influenced orders — the ones the assistant caused, including those a merchant ` +
        `records as direct. The orders series is modelled from the choice series and is example data.`
      : "No paired series.";

  return (
    <div className="@container">
      {TIERS.map((tier) => (
        <div key={tier.key} className={tier.show}>
          <JoinPlot
            series={series}
            tier={tier}
            title={title}
            desc={desc}
            choice={choice}
            purchase={purchase}
          />
        </div>
      ))}
    </div>
  );
}

/** The string this tier prints: the short form on a phone, the full one everywhere else. */
const at = (tier: Tier, full: string, compact?: string) =>
  tier.compact ? (compact ?? full) : full;

function JoinPlot({
  series,
  tier,
  title,
  desc,
  choice,
  purchase,
}: {
  series: CalibrationDatum[];
  tier: Tier;
  title: string;
  desc: string;
  choice: CalibrationLane;
  purchase: CalibrationLane;
}) {
  const last = series.length - 1;
  const lo = Math.min(...series.map((point) => point.interval.lo));
  const hi = Math.max(...series.map((point) => point.interval.hi));
  /* 20% of the band's own range as headroom, so the line never runs along the frame. */
  const pad = (hi - lo) * 0.2 || 0.02;
  /* The modelled lane is scaled to the CAUSED series, not the visible one: scaled to `attributed`
     the influenced ceiling would run off the top of the lane and the gap — the point of the lane —
     would be invisible. */
  const ordersTop = Math.max(...series.map((point) => point.influenced)) * 1.06;

  return (
    <Plot title={title} desc={desc} width={tier.width} height={tier.height} margin={tier.margin}>
      {(frame) => {
        const choiceH = Math.max(72, frame.innerHeight - tier.gap - tier.purchaseH);
        const purchaseY = choiceH + tier.gap;

        const x = scaleLinear({ domain: [0, Math.max(1, last)], range: [0, frame.innerWidth] });
        const y = scaleLinear({
          domain: [Math.max(0, lo - pad), hi + pad],
          range: [choiceH, 0],
          nice: true,
        });
        const yOrders = scaleLinear({
          domain: [0, ordersTop],
          range: [tier.purchaseH, 0],
          nice: true,
        });

        const ticks = [
          ...new Set(
            Array.from({ length: tier.xTicks }, (_, i) =>
              Math.round((i * last) / Math.max(1, tier.xTicks - 1)),
            ),
          ),
        ];

        return (
          <>
            {/* ── The measured lane ─────────────────────────────────────────── */}
            <LaneLabel
              y={-12}
              fontSize={tier.fontSize}
              right={frame.innerWidth}
              mark={at(tier, choice.mark, choice.markCompact)}
            >
              {at(tier, choice.label, choice.compact)}
            </LaneLabel>

            <CIBand>
              <AreaClosed
                data={series}
                x={(_, index) => x(index)}
                y0={(point) => y(point.interval.lo)}
                y1={(point) => y(point.interval.hi)}
                yScale={y}
                curve={curveMonotoneX}
                stroke="none"
              />
            </CIBand>

            <LinePath
              data={series}
              x={(_, index) => x(index)}
              y={(point) => y(point.choice)}
              curve={curveMonotoneX}
              stroke="var(--accent)"
              strokeWidth={1.5}
              fill="none"
            />

            {/* The terminal point is the figure printed beside this chart. */}
            <DataDot cx={x(last)} cy={y(series[last]!.choice)} r={3.5} />

            <line x1={0} x2={0} y1={0} y2={choiceH} stroke="var(--rule)" strokeWidth={1} />
            {y.ticks(3).map((value) => (
              <TickLabel key={value} x={-8} y={y(value)} fontSize={tier.fontSize}>
                {pct(value, 0)}
              </TickLabel>
            ))}

            {/* ── The modelled lane ─────────────────────────────────────────── */}
            <LaneLabel
              y={purchaseY - 10}
              fontSize={tier.fontSize}
              right={frame.innerWidth}
              mark={at(tier, purchase.mark, purchase.markCompact)}
            >
              {at(tier, purchase.label, purchase.compact)}
            </LaneLabel>

            <g transform={`translate(0, ${purchaseY})`}>
              {/* The ground says MODELLED before any line on it does (§4.7). No `--surface-band`
                  fill under it: the lane carries real geometry now, and a filled slab behind a
                  series reads as a second series. */}
              <rect
                x={0}
                y={0}
                width={frame.innerWidth}
                height={tier.purchaseH}
                fill={hatch()}
                opacity={0.55}
              />

              {/* WHAT THE MERCHANT CAN SEE IS THE SOLID REGION, and the gap is what is left of the
                  hatch above it. Filled the other way round — a block under the CAUSED series —
                  the lane painted one slab and the visible series disappeared inside it, which
                  inverts the argument: the point is that most of the caused demand is NOT in the
                  merchant's referral report. */}
              <AreaClosed
                data={series}
                x={(_, index) => x(index)}
                y={(point) => yOrders(point.attributed)}
                yScale={yOrders}
                curve={curveMonotoneX}
                fill="var(--graphic)"
                fillOpacity={0.16}
                stroke="none"
              />

              {/* The ceiling: everything the assistant caused, including the orders that arrive
                  looking like direct traffic. Dashed, because nobody can observe it either. */}
              <LinePath
                data={series}
                x={(_, index) => x(index)}
                y={(point) => yOrders(point.influenced)}
                curve={curveMonotoneX}
                stroke="var(--graphic)"
                strokeOpacity={0.7}
                strokeWidth={1}
                strokeDasharray="3 3"
                fill="none"
              />

              {/* The series the correlation is computed on. */}
              <LinePath
                data={series}
                x={(_, index) => x(index)}
                y={(point) => yOrders(point.attributed)}
                curve={curveMonotoneX}
                stroke="var(--graphic)"
                strokeWidth={1.5}
                fill="none"
              />
              <DataDot
                cx={x(last)}
                cy={yOrders(series[last]!.attributed)}
                r={3}
                tone="graphic"
              />

              <line
                x1={0}
                x2={0}
                y1={0}
                y2={tier.purchaseH}
                stroke="var(--rule)"
                strokeWidth={1}
              />
              {yOrders.ticks(2).map((value) => (
                <TickLabel key={value} x={-8} y={yOrders(value)} fontSize={tier.fontSize}>
                  {ordersTick(value)}
                </TickLabel>
              ))}
            </g>

            {/* ── One clock, under both ─────────────────────────────────────── */}
            {ticks.map((index, position) => (
              <TickLabel
                key={index}
                x={x(index)}
                y={frame.innerHeight + 7}
                anchor={position === 0 ? "start" : position === ticks.length - 1 ? "end" : "middle"}
                baseline="hanging"
                fontSize={tier.fontSize}
              >
                {series[index]!.label}
              </TickLabel>
            ))}
          </>
        );
      }}
    </Plot>
  );
}

/**
 * A lane's name on the left, and what it is on the right.
 *
 * The right-hand mark is the one piece of this figure that is not negotiable: `MEASURED` over the
 * lane we observed, `EXAMPLE DATA · MODELLED` over the lane we generated. Two words each, on the
 * same baseline as the label, so the distinction is legible in a screenshot with no caption.
 */
function LaneLabel({
  y,
  fontSize,
  right,
  mark,
  children,
}: {
  y: number;
  fontSize: number;
  right: number;
  mark: string;
  children: string;
}) {
  return (
    <>
      <text className="readout" x={0} y={y} fontSize={fontSize} fill="currentColor">
        {children}
      </text>
      <text
        className="readout"
        x={right}
        y={y}
        fontSize={fontSize}
        textAnchor="end"
        fill="currentColor"
      >
        {mark}
      </text>
    </>
  );
}
