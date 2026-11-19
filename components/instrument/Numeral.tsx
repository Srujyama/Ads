"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";
import type { Format } from "@number-flow/react";
import { count, pct, pts } from "@/lib/format";

/** The wrapped custom element, once its chunk has arrived. `null` until then, and on the server. */
type NumberFlowComponent = typeof import("@number-flow/react").default;

/**
 * The ONLY `@number-flow/react` call site in the repo (docs/DESIGN-SYSTEM.md §1.6.5, §6.2).
 *
 * 0.6.2 is pre-1.0 and ships a custom element with declarative shadow DOM inside React 19, so it
 * is wrapped exactly once: replacing it is a one-file change. Cap: four instances, on `/` only
 * (§8.2 §01 — the hero readout block).
 *
 * The policy, which is `useAnimateOnce` (§5.4) applied to a digit:
 *   - the number is rendered as STATIC TEXT on the server and on first client render, so the
 *     SSR HTML and the no-JS page carry the real figure, never a 0;
 *   - it counts from 0 to the value exactly once, over 900ms, after hydration;
 *   - never twice for the same figure, never under `prefers-reduced-motion`, never when the page
 *     was deep-linked to a hash, and never on a restored deep scroll. A figure being read off the
 *     instrument for the first time may animate; a printed figure is fixed.
 *
 * The local `seen` set is the module-scope one `components/motion/useAnimateOnce.ts` will own when
 * it lands; the semantics here are deliberately identical so swapping the import is mechanical.
 */
export type NumeralFormat = "count" | "pct" | "pts";

/** Kept in lockstep with `lib/format.ts` so the animated frame and the resting text agree.
 *  `Format` is number-flow's own narrowed `Intl.NumberFormatOptions` — it rejects `scientific`
 *  and `engineering` notation, which it cannot render as digit parts. */
const INTL: Record<NumeralFormat, Format> = {
  count: { maximumFractionDigits: 0 },
  pct: { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 },
  pts: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
};

const RESTING: Record<NumeralFormat, (value: number) => string> = {
  count: (value) => count(value),
  pct: (value) => pct(value),
  pts: (value) => pts(value),
};

const seen = new Set<string>();

const TIMING: EffectTiming = { duration: 900, easing: "cubic-bezier(0.16, 1, 0.30, 1)" };

export function Numeral({
  value,
  format = "count",
  animate = true,
  className,
}: {
  value: number;
  format?: NumeralFormat;
  animate?: boolean;
  className?: string;
}) {
  /** `null` is the resting state: static text, no custom element, no animation. */
  const [flow, setFlow] = useState<number | null>(null);
  /** The library, once it has been fetched. Never on the server, never before the guards pass. */
  const [NumberFlow, setNumberFlow] = useState<NumberFlowComponent | null>(null);

  useEffect(() => {
    if (!animate) return;
    const key = `${format}:${value}`;
    if (seen.has(key)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.location.hash.length > 1) return;
    if (window.scrollY > window.innerHeight) return;

    let live = true;
    let start = 0;
    let bump = 0;

    /*
     * The import is INSIDE the effect, past every guard. §10.3c.
     *
     * `@number-flow/react` is 9.6 KB gz. A static `import` at the top of this file put it in the
     * route's client module graph, which meant two things, both measured off the wire: it was on
     * `/`'s critical path even for the reader who gets the resting text and never the count-up,
     * and — because `<Link>` prefetches the routes in the masthead, and the masthead links to `/`
     * from everywhere — the browser pulled it down on all 30 routes, including the 24 whose whole
     * ceiling is 18 KB. An import expression makes it an async chunk instead: nothing references
     * it until a figure is actually about to animate, so it is not in any route's manifest and
     * not prefetched by any link.
     *
     * The resting text stays on screen until the chunk lands. That is the same swap the component
     * already performed one frame late, only now the frame it waits for is the network's.
     */
    void import("@number-flow/react").then((mod) => {
      if (!live) return;
      /* Both writes happen inside animation frames, never in the effect body: the first commits
         the custom element at 0, the second gives it the figure to travel to. React's own lint rule
         (`react-hooks/set-state-in-effect`) is right that a synchronous setState here would cascade,
         and a frame is where this belongs anyway — the count-up must not fight first paint. */
      start = requestAnimationFrame(() => {
        /* The figure is marked seen when the count-up actually STARTS, not when the effect runs.
           React's dev Strict Mode mounts every component twice and cancels the first effect; marking
           it in the effect body would burn the one allowed animation on a mount that was thrown away,
           and the hero would never count up in development. */
        seen.add(key);
        /* `() =>` because React reads a bare function argument as an updater, and this value IS a
           function — the component. */
        setNumberFlow(() => mod.default);
        setFlow(0);
        bump = requestAnimationFrame(() => setFlow(value));
      });
    });

    return () => {
      live = false;
      cancelAnimationFrame(start);
      cancelAnimationFrame(bump);
    };
  }, [animate, format, value]);

  if (flow === null || NumberFlow === null) {
    return <span className={clsx("tabular-nums", className)}>{RESTING[format](value)}</span>;
  }

  return (
    <NumberFlow
      value={flow}
      format={INTL[format]}
      locales="en-US"
      className={clsx("tabular-nums", className)}
      transformTiming={TIMING}
      spinTiming={TIMING}
      opacityTiming={{ duration: 450, easing: "ease-out" }}
      respectMotionPreference
      willChange
    />
  );
}
