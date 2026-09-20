import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The hover state for a card.
 *
 * A 2px rise. No shadow, no scale. A card already sits on its own rounded surface, so the rise on
 * its own is enough to say the card is live — adding elevation would borrow a material language
 * the rest of the site does not use.
 *
 * ### Why this is not a client component any more (§10.3c)
 *
 * It was `motion.div` with `whileHover={{ y: -2 }}` and a spring, which is a correct way to write
 * a 2px rise and an indefensible way to pay for one: `motion/react` is **39.1 KB gz** of client
 * JavaScript, and importing it here put that chunk on `/research`, `/research/[slug]`, `/reports`
 * and `/reports/[period]` — four routes whose entire budget is 18 KB gz. Measured on the built
 * output: those routes were 94.1 KB against an 18 KB ceiling, and 39.1 KB of it was this file.
 *
 * A hover rise needs no state, no layout measurement and no interruption handling, so it is a CSS
 * transition, and a CSS transition needs no component boundary. This renders on the server and
 * ships **zero** bytes. The spring becomes 180ms on the house curve, which is what `--ease-snap`
 * is for; the difference is not visible on 2px of travel, and the 39 KB is.
 *
 * `motion-reduce:` pins it: under `prefers-reduced-motion` there is no transition and no rise,
 * which is exactly what `useReducedMotion()` bought before — except that the media query is now
 * answered by the browser at paint rather than by JavaScript after hydration, so a reduced-motion
 * reader never sees the un-reduced state at all.
 */
export function HoverLift({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  /* A card grid needs its wrapper to be the full-height grid item, so the style has to reach the
     element that actually sits in the grid. Without this the card stops stretching. */
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cn(
        "transition-transform duration-[180ms] ease-snap hover:-translate-y-0.5",
        "motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}
