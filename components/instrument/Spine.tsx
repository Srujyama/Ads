import clsx from "clsx";
import type { ReactNode } from "react";
import { Numeral } from "./Numeral";

/**
 * `CHOICE → TRAFFIC → PURCHASE` — the product, drawn (docs/26-ai-commerce-measurement.md).
 *
 * ## Why this component exists
 *
 * The site measured ONE THIRD of the product and presented that third as the whole thing. Doc 26:
 *
 * > **The product is the arrow, not the first box.** A shoe index is what you build if the first
 * > box is the product. An AI commerce measurement company is what you build if the arrow is.
 *
 * So the arrow is a drawn object, not a described one. Two of the three stages are MODELLED and
 * say so in their own labels, because the difference between this instrument and a pitch deck is
 * that it states which of its numbers it measured — and the gap between the measured box and the
 * modelled ones is the argument for connecting a source, not something to paper over.
 *
 * ## Three rules it is built to keep
 *
 * 1. **NOT THREE CARDS IN A ROW.** Three bordered boxes side by side are three independent
 *    readings; this is one reading that flows. There is exactly one border on the whole component
 *    — the band's own hairline — and the stages are separated by the connectors instead, drawn at
 *    the height of the numerals so the eye travels along them. Below `md` the connector turns
 *    ninety degrees and the flow runs down the page rather than becoming three stacked cards.
 * 2. **THE STAGES ALIGN ON THEIR OWN ROWS.** `grid-rows-subgrid` puts every label on one row,
 *    every numeral on the next and every unit on the third, whatever their lengths, so the
 *    connector can sit dead centre of the numeral row (`row-start-2`) without a magic offset.
 *    A stage whose unit wraps to two lines moves nothing else.
 * 3. **THE ARROW CARRIES A READING.** Under the three stages, on one hairline, are the two
 *    numbers that only exist because all three stages are measured together: how strongly a move
 *    in choice predicts a move in purchases, and how much of the demand AI causes referral
 *    analytics can actually see. Neither is available to anyone holding one stage on its own.
 *
 * ## The stamp
 *
 * Doc 26's amendment permits modelled commerce data for the demo on exactly one condition —
 * *"fabricated data is fine; fabricated data presented as real is not"* — so `basis: "modelled"`
 * prints the word and carries the same 45° hatch the funnel's unmeasured stage and a `carried`
 * report cell use. Callers put the figure inside a `<Figure>`, whose required caption states in
 * words that those two stages are example data.
 *
 * A Server Component. The three numerals are `<Numeral>`, which is the site's one count-up and is
 * capped at four instances on `/` (§1.6.5) — this band is the hero readout those four belonged to.
 */

/*
 * `forthcoming` is the honest third state, and the reason it exists is a credibility argument
 * rather than a design one. The demo printed 5,999,161 AI-REFERRED SESSIONS and $47M in the most
 * valuable band on the site, while /partners says in as many words that no partner has shared
 * sales data. A modelled number set at 40px reads as a result no matter what chip sits beside it,
 * and a reader who later learns it was modelled discounts the measured stage too. Stating that the
 * calibration is forthcoming costs nothing and claims nothing.
 */
export type SpineBasis = "measured" | "modelled" | "forthcoming";

export type SpineStage = {
  id: string;
  /** `CHOICE` · `TRAFFIC` · `PURCHASE`. One word. */
  label: string;
  /** Omitted on a `forthcoming` stage: there is no number to print yet. */
  value?: number;
  /** What the figure counts: `DECISIONS`, `AI-REFERRED SESSIONS`. */
  unit: ReactNode;
  basis: SpineBasis;
};

export function Spine({
  stages,
  relation,
  attribution,
  className,
}: {
  /** Three of them. The component draws `stages.length - 1` connectors. */
  stages: SpineStage[];
  /** The arrow's own reading: what predicts what, and how strongly. */
  relation: { label: string; reading: ReactNode };
  /**
   * The attribution gap. `coverage` is the fraction of AI-caused demand referral analytics can
   * see; the rest of the track is hatched, because it is demand the merchant cannot attribute
   * rather than demand that did not happen.
   */
  attribution: { label: string; coverage: number; reading: ReactNode; description: string };
  className?: string;
}) {
  return (
    <div className={clsx("rounded-lg border border-rule", className)}>
      {/* THE GUTTERS ARE THE FLEXIBLE COLUMNS, NOT THE STAGES. Three `1fr` stages would left-align
          a 5-digit numeral and an 8-digit one in tracks of the same width, so the connector after
          the short one floats in 190px of nothing and the connector after the long one is welded
          to it — the line stops reading as a link between two figures. Sizing the stages to their
          own content and giving the space to the gutters centres each connector between the two
          numerals it actually joins, and lands the last stage on the band's right edge.
          `minmax(2rem,1fr)` is the floor: at 768 the three stages nearly fill the band, and a
          gutter that can collapse to 32px is what keeps them from overflowing it. */}
      <div className="grid grid-cols-1 gap-y-6 px-5 py-6 md:grid-cols-[auto_minmax(2rem,1fr)_auto_minmax(2rem,1fr)_auto] md:grid-rows-[auto_auto_auto] md:gap-x-0 md:gap-y-3 md:px-6 md:py-7">
        {stages.map((stage, index) => (
          <Stage key={stage.id} stage={stage} index={index} />
        ))}
      </div>

      {/* The two readings that need all three stages at once. One hairline, never a second box. */}
      <div className="flex flex-col gap-y-4 border-t border-rule-faint px-5 py-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-8 md:px-6">
        <dl className="readout flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
          <dt className="text-rd-xs">{relation.label}</dt>
          <dd className="num text-rd-xs text-fg">{relation.reading}</dd>
        </dl>

        <dl className="readout flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <dt className="text-rd-xs">{attribution.label}</dt>
          <dd className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {/* A null is never a zero, and an unattributable order is not an order that did not
                happen: the track runs the full width of AI-influenced demand, the solid part is
                what referral data can see, and the remainder carries the hatch. The counts behind
                the picture are in the accessible name rather than on the page (§14). */}
            <span
              role="img"
              aria-label={attribution.description}
              className="relative block h-2.5 w-32 shrink-0 overflow-hidden rounded-xs border border-rule"
            >
              <span aria-hidden className="unmeasured absolute inset-0" />
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-graphic"
                style={{ inlineSize: `${Math.max(0, Math.min(1, attribution.coverage)) * 100}%` }}
              />
            </span>
            <span className="text-rd-xs">{attribution.reading}</span>
          </dd>
        </dl>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------------------------- */
/* One stage                                                                                      */
/* -------------------------------------------------------------------------------------------- */

/** Column placement, spelled out because Tailwind reads class names literally. */
const COL = ["md:col-start-1", "md:col-start-3", "md:col-start-5"] as const;
const CONNECTOR_COL = ["", "md:col-start-2", "md:col-start-4"] as const;

function Stage({ stage, index }: { stage: SpineStage; index: number }) {
  return (
    <>
      {index > 0 && (
        <span
          aria-hidden
          className={clsx(
            /* Stacked, the connector hangs on the same left edge as the numerals rather than
               floating in the middle of the column — the flow runs down the page's own margin.
               Side by side, it centres in the gutter between the two figures it joins. */
            "flex items-center justify-start text-graphic",
            CONNECTOR_COL[Math.min(index, CONNECTOR_COL.length - 1)],
            "md:row-start-2 md:justify-center md:justify-self-center md:self-center",
          )}
        >
          <Connector />
        </span>
      )}

      <div
        className={clsx(
          COL[Math.min(index, COL.length - 1)],
          "md:row-span-3 md:row-start-1 md:grid md:grid-rows-subgrid md:gap-y-3",
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span className="readout text-rd-sm text-fg">{stage.label}</span>
          <BasisChip basis={stage.basis} />
        </div>

        {stage.basis === "forthcoming" ? (
          <span className="readout mt-3 block text-rd-sm text-fg-caption md:mt-0">
            Calibration forthcoming
          </span>
        ) : (
          <span className="figure-numeral mt-3 block text-n2 text-fg md:mt-0">
            <Numeral value={stage.value ?? 0} />
          </span>
        )}

        <span className="readout mt-2.5 block text-rd-xs md:mt-0">{stage.unit}</span>
      </div>
    </>
  );
}

/**
 * The connector. A line and a solid head, 56px of it, at the height of the numerals.
 *
 * Two sheets, exactly one displayed: horizontal where the stages sit side by side, vertical where
 * they stack. Both are `aria-hidden` — the flow is already in the reading order of the stages, and
 * an announced "right arrow" three times is noise.
 */
function Connector() {
  return (
    <>
      <svg
        viewBox="0 0 80 12"
        width="80"
        height="12"
        aria-hidden
        focusable="false"
        className="hidden md:block"
      >
        <path d="M0 6 H69" stroke="currentColor" strokeWidth="1" />
        <path d="M68 2.2 L76 6 L68 9.8 Z" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 12 48"
        width="12"
        height="48"
        aria-hidden
        focusable="false"
        className="block md:hidden"
      >
        <path d="M6 0 V37" stroke="currentColor" strokeWidth="1" />
        <path d="M2.2 36 L6 44 L9.8 36 Z" fill="currentColor" />
      </svg>
    </>
  );
}

/**
 * `MEASURED` or `MODELLED`, in the same chip `<BasisBadge>` gives a published cell.
 *
 * `MODELLED` is the word `BasisBadge` does not have, because until doc 26's amendment nothing on
 * the site was modelled. It takes `carried`'s treatment — the hatch — for the same reason: the
 * instrument did not see this.
 */
function BasisChip({ basis }: { basis: SpineBasis }) {
  const measured = basis === "measured";
  const forthcoming = basis === "forthcoming";
  return (
    <span
      title={
        measured
          ? "Estimated from this run's own decisions."
          : forthcoming
            ? "Awaiting a connected commerce source. Nothing is estimated here yet."
            : "Modelled example data. No commerce source is connected."
      }
      className={clsx(
        "readout relative isolate inline-flex items-center rounded-xs border border-rule px-1.5 py-px text-rd-xs",
        !measured && "unmeasured",
      )}
    >
      <span className={measured ? "text-accent" : undefined}>
        {measured ? "MEASURED" : forthcoming ? "NOT YET MEASURED" : "MODELLED"}
      </span>
    </span>
  );
}
