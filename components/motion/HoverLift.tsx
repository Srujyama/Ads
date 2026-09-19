"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/**
 * The hover state for a card.
 *
 * A 2px rise. No shadow, no scale. A card already sits on its own rounded surface, so the rise on
 * its own is enough to say the card is live — adding elevation would borrow a material language
 * the rest of the site does not use.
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
  const reduced = useReducedMotion();
  if (reduced)
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );

  return (
    <motion.div
      className={className}
      style={style}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
    >
      {children}
    </motion.div>
  );
}
