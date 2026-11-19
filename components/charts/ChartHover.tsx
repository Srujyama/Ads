"use client";

import { localPoint } from "@visx/event";
import { TooltipWithBounds, useTooltip } from "@visx/tooltip";
import clsx from "clsx";
import {
  useCallback,
  useRef,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

/**
 * `<ChartHover>` — THE ONE NEW CLIENT CAPABILITY (docs/DESIGN-SYSTEM.md §7.5).
 *
 * `@visx/tooltip` and `@visx/event` are the only client-only halves of visx the system uses, and
 * they live here and nowhere else. Every chart stays a Server Component: the svg is passed in as
 * `children`, so it is rendered on the server, serialised into the RSC payload and never
 * re-rendered on the client. This component adds an absolutely-positioned overlay *beside* it —
 * a crosshair, a tooltip, and the keyboard wiring — and nothing more.
 *
 * ────────────────────────────────────────────────────────────────────────────────
 * THE CONTRACT, which every chart that wants hover implements in its own SSR'd svg.
 *
 * A data point is a focusable `<g>` carrying its own numbers as data attributes:
 *
 *   <g data-hover-point
 *      data-label="Jun 3"                 ← the readout line
 *      data-value="24.4%"                 ← the num line
 *      data-interval="22.1% – 26.7%"      ← the readout interval line
 *      data-note="PILOT 0.3 → 0.4"        ← optional; a method change, a withdrawn run
 *      tabindex="0" role="button"
 *      aria-label="Jun 3: 24.4%, interval 22.1% to 26.7%"
 *      aria-describedby="{id}-hint">
 *     <rect fill="transparent" …/>  ← the hit area
 *     …the dot…
 *   </g>
 *
 * The attributes are read off the DOM rather than passed as props on purpose: it means the
 * geometry has exactly ONE source of truth (the server-rendered svg), the overlay never has to be
 * handed a parallel copy of the data, and the pixel positions come from `getBoundingClientRect`
 * on the real elements — so the overlay is correct at every viewport width without knowing the
 * chart's viewBox, its margins or its scales.
 *
 * ACCESSIBILITY, and the two decisions inside it:
 *
 *  1. The point carries its numbers in `aria-label`, not in the tooltip. A tooltip that only
 *     exists while it is open cannot be an `aria-describedby` target — the reference would dangle
 *     for the 99% of the time it is closed. So `aria-describedby` points at a permanent, visually
 *     hidden hint ("Use the arrow keys…"), and the data is in the point's own accessible name.
 *     The visual tooltip is `aria-hidden`: it is a second rendering of what was just announced.
 *  2. EVERY point is `tabindex="0"`, not a roving tabindex. That is twelve tab stops on a
 *     twelve-week series, and it is deliberate: the tabindex is in the SERVER HTML, so the series
 *     is walkable with the keyboard **before this component hydrates and with JS disabled
 *     entirely.** A roving tabindex is a nicer tab order that only exists once JS runs.
 *
 * The chart's `<svg>` must be `role="group"`, not `role="img"` — the subtree of a `role="img"` is
 * presentational, which would hide every one of these buttons from a screen reader.
 */

const POINT_SELECTOR = "[data-hover-point]";

/**
 * The points that are actually on screen.
 *
 * A chart may ship the same series more than once — `IntervalSeries` authors three tiers and lets
 * a container query pick one, because a `<text>` in a scaled `viewBox` cannot be legible from a
 * 204px column to a 1598px panel at one authored width. The hidden tiers are `display: none`, so
 * they are not focusable and not announced, but `querySelectorAll` still finds them and their
 * client rect is all zeros — which would make an invisible point at x=0 win every nearest-point
 * test. Zero-sized rects are therefore skipped, here and nowhere else.
 */
function visiblePoints(root: HTMLElement): SVGGElement[] {
  return Array.from(root.querySelectorAll<SVGGElement>(POINT_SELECTOR)).filter((el) => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0;
  });
}

export type HoverDatum = {
  /** `readout` line — the category: a week, a brand, a platform. */
  label: string;
  /** `num` line — the value, already formatted by `lib/format`. */
  value: string;
  /** `readout` line — the interval, already formatted. */
  interval: string;
  /** Optional `readout` line — a method change, a withdrawn run, a below-floor note. */
  note?: string;
};

export type ChartHoverProps = {
  /**
   * The chart's id, matching the `{id}-hint` that its points point at with `aria-describedby`.
   * One per chart on a page.
   */
  id: string;
  /** The server-rendered `<Plot>`. Rendered on the server; never re-rendered on the client. */
  children: ReactNode;
  /** The description every point is described by. Overridden for non-series charts. */
  hint?: string;
  className?: string;
};

export function ChartHover({
  id,
  children,
  hint = "Use the arrow keys to move between points in this series.",
  className,
}: ChartHoverProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { tooltipOpen, tooltipLeft, tooltipTop, tooltipData, showTooltip, hideTooltip } =
    useTooltip<HoverDatum>();

  const showAt = useCallback(
    (el: SVGGElement, root: HTMLElement) => {
      const rootRect = root.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      showTooltip({
        tooltipLeft: rect.left + rect.width / 2 - rootRect.left,
        tooltipTop: rect.top + rect.height / 2 - rootRect.top,
        tooltipData: {
          label: el.dataset.label ?? "",
          value: el.dataset.value ?? "",
          interval: el.dataset.interval ?? "",
          note: el.dataset.note || undefined,
        },
      });
    },
    [showTooltip],
  );

  /* Nearest point by horizontal distance — the reading a time series wants, because the pointer is
     never on the line, it is somewhere in the band above or below it. `localPoint` resolves the
     event against the wrapper's own box, so the maths is in the same pixels as the overlay. */
  const handlePointer = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const root = wrapRef.current;
      if (!root) return;
      const local = localPoint(root, event.nativeEvent);
      if (!local) return;

      const rootRect = root.getBoundingClientRect();
      let nearest: SVGGElement | null = null;
      let nearestDx = Number.POSITIVE_INFINITY;

      for (const el of visiblePoints(root)) {
        const rect = el.getBoundingClientRect();
        const dx = Math.abs(rect.left + rect.width / 2 - rootRect.left - local.x);
        if (dx < nearestDx) {
          nearestDx = dx;
          nearest = el;
        }
      }

      if (nearest) showAt(nearest, root);
      else hideTooltip();
    },
    [hideTooltip, showAt],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const root = wrapRef.current;
      if (!root) return;
      const current = (event.target as Element | null)?.closest?.(POINT_SELECTOR) as
        | SVGGElement
        | null;
      if (!current) return;

      if (event.key === "Escape") {
        hideTooltip();
        current.blur();
        return;
      }

      const points = visiblePoints(root);
      const index = points.indexOf(current);
      if (index < 0) return;

      let next = index;
      switch (event.key) {
        case "ArrowRight":
        case "ArrowUp":
          next = Math.min(index + 1, points.length - 1);
          break;
        case "ArrowLeft":
        case "ArrowDown":
          next = Math.max(index - 1, 0);
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = points.length - 1;
          break;
        default:
          return;
      }

      /* Swallowed even at the ends of the series: an arrow key inside a chart should never scroll
         the page out from under the thing the reader is walking. */
      event.preventDefault();
      points[next]?.focus();
    },
    [hideTooltip],
  );

  /* React maps onFocus/onBlur to focusin/focusout, which bubble — so one pair of handlers on the
     wrapper covers every point in the svg without touching the server-rendered markup. */
  const handleFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const root = wrapRef.current;
      if (!root) return;
      const el = (event.target as Element | null)?.closest?.(POINT_SELECTOR) as SVGGElement | null;
      if (el) showAt(el, root);
    },
    [showAt],
  );

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const root = wrapRef.current;
      const next = event.relatedTarget as Node | null;
      if (root && next && root.contains(next)) return;
      hideTooltip();
    },
    [hideTooltip],
  );

  return (
    <>
      <ChartHoverStyle />
      <div
        ref={wrapRef}
        className={clsx("chart-hover", className)}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={hideTooltip}
        onPointerCancel={hideTooltip}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
      >
        {children}

        <span id={`${id}-hint`} className="sr-only">
          {hint}
        </span>

        {tooltipOpen && tooltipLeft != null && (
          <span
            aria-hidden
            className="chart-crosshair"
            style={{ left: tooltipLeft, "--cross-y": `${tooltipTop ?? 0}px` } as CSSProperties}
          />
        )}

        {tooltipOpen && tooltipData && (
          /* `withBoundingRects` measures once, on mount. Keying by the datum remounts the tooltip
             when the content changes, which is what keeps the flip-at-the-edge logic honest as the
             label width changes from "Jun 3" to "Sep 16". */
          <TooltipWithBounds
            key={tooltipData.label}
            unstyled
            left={tooltipLeft}
            top={tooltipTop}
            offsetLeft={14}
            offsetTop={-12}
            className="bezel chart-tip"
            aria-hidden
          >
            <span className="readout block text-rd-xs">{tooltipData.label}</span>
            <span className="num mt-1 block text-n4 text-fg">{tooltipData.value}</span>
            <span className="readout mt-1 block text-rd-xs">{tooltipData.interval}</span>
            {tooltipData.note && (
              <span className="readout mt-1.5 block text-rd-xs text-accent">
                {tooltipData.note}
              </span>
            )}
          </TooltipWithBounds>
        )}
      </div>
    </>
  );
}

/**
 * The hover layer's CSS, hoisted into `<head>` by React and deduped by `href` — twelve charts on a
 * page emit one stylesheet. It is unlayered, so it wins over `bezel`'s `--shadow-panel` without a
 * specificity fight (`@layer theme, base, components, legacy, utilities` are all layered; an
 * unlayered rule beats every one of them).
 */
function ChartHoverStyle() {
  return (
    <style href="chosen-chart-hover" precedence="medium">
      {CHART_HOVER_CSS}
    </style>
  );
}

const CHART_HOVER_CSS = `
.chart-hover { position: relative; }

/* THE CROSSHAIR — 1px --graphic, and the 40px radial hole around the pointer. Without the hole the
   rule runs straight through the dot it is pointing at, which is the one pixel the reader is
   trying to look at. */
.chart-crosshair {
  position: absolute;
  inset-block: 0;
  inline-size: 1px;
  background: var(--graphic);
  pointer-events: none;
  z-index: 1;
  mask-image: radial-gradient(40px 40px at 50% var(--cross-y, 50%),
    transparent 0%, transparent 42%, #000 100%);
  -webkit-mask-image: radial-gradient(40px 40px at 50% var(--cross-y, 50%),
    transparent 0%, transparent 42%, #000 100%);
}

/* THE TOOLTIP — bezel, plus --shadow-pop AND --shadow-punch. The punch is a ground-coloured glow
   that eats the background around the panel, which is what lets a tooltip sit over a dense
   server-rendered svg without a heavy card hiding four data points to show one (§7.5). */
.chart-tip {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  padding: 0.5rem 0.625rem;
  box-shadow: var(--shadow-pop), var(--shadow-punch);
  white-space: nowrap;
}

/* THE FOCUS RING. The default UA outline on an <svg> <g> is drawn around the geometric bounding
   box and is inconsistent across engines, so the ring is a circle the chart draws itself. */
[data-hover-point] { outline: none; cursor: default; }
[data-hover-point] .chart-point__ring { opacity: 0; }
[data-hover-point]:focus-visible .chart-point__ring { opacity: 1; }
@media (forced-colors: active) {
  [data-hover-point]:focus-visible { outline: 2px solid Highlight; outline-offset: 2px; }
}
@media (prefers-reduced-motion: no-preference) {
  .chart-tip { animation: chart-tip-in var(--dur-fast, 120ms) ease-out both; }
}
@keyframes chart-tip-in { from { opacity: 0; } to { opacity: 1; } }
`;
