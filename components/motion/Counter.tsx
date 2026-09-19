"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/**
 * A figure that settles to its value.
 *
 * Same gesture as everything else: it climbs to the answer and damps onto it. Watching a number
 * resolve is the closest the interface gets to showing it was measured rather than typed.
 *
 * The real value is server-rendered and in the DOM from the first frame, so a crawler, a screen
 * reader and anyone with reduced motion on all get the correct number immediately. The animation
 * only overwrites what is already right.
 *
 * Two deliberate API choices:
 *
 * - It writes to the node rather than through state. A per-frame `setState` would re-render this
 *   subtree sixty times a second for a purely visual effect, which is the usual way this pattern
 *   makes a page slower instead of nicer.
 * - Formatting is described with primitives rather than a callback. A `format` function would be a
 *   fresh closure on every render, so the effect would either restart the animation constantly or
 *   need a ref written during render — which is not allowed.
 */
export function Counter({
  value,
  scale = 1,
  decimals = 0,
  prefix = "",
  suffix = "",
  group = false,
  duration = 1.1,
  delay = 0,
  className,
}: {
  value: number;
  /** Multiplier applied before formatting. Use 100 to render a 0–1 share as a percentage. */
  scale?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Thousands separators. For counts, not for percentages. */
  group?: boolean;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduced = useReducedMotion();

  const render = (input: number) => {
    const scaled = input * scale;
    const body = group
      ? scaled.toLocaleString("en-US", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : scaled.toFixed(decimals);
    return `${prefix}${body}${suffix}`;
  };

  useEffect(() => {
    if (!inView || reduced) return;

    const node = ref.current;
    if (!node) return;

    const paint = (input: number) => {
      const scaled = input * scale;
      const body = group
        ? scaled.toLocaleString("en-US", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })
        : scaled.toFixed(decimals);
      node.textContent = `${prefix}${body}${suffix}`;
    };

    const controls = animate(0, value, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: paint,
      onComplete: () => paint(value),
    });

    return () => {
      controls.stop();
      paint(value);
    };
  }, [inView, reduced, value, scale, decimals, prefix, suffix, group, duration, delay]);

  return (
    <span ref={ref} className={className}>
      {render(value)}
    </span>
  );
}
