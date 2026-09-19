"use client";

import { motion, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

/**
 * The entrance, and the only entrance.
 *
 * One motion idea, applied everywhere: things **settle**. They arrive slightly low and slightly
 * masked, then spring into place with just enough damping to stop without a bounce. It is the same
 * gesture as a measurement resolving out of noise, which is what this whole product is about — so
 * the motion says the same thing the content does.
 *
 * Richness here comes from repeating one gesture with discipline, not from five different ones.
 * Nothing on this site fades, slides sideways, scales up, or flips.
 */

export const SETTLE = {
  type: "spring" as const,
  stiffness: 220,
  damping: 30,
  mass: 0.9,
};

const variants: Variants = {
  hidden: { opacity: 0, y: 18, filter: "blur(6px)" },
  shown: { opacity: 1, y: 0, filter: "blur(0px)", transition: SETTLE },
};

export function Reveal({
  children,
  className,
  delay = 0,
  as = "div",
  amount = 0.25,
  once = true,
  style,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "span" | "li" | "article" | "header";
  amount?: number;
  once?: boolean;
  style?: React.CSSProperties;
}) {
  const reduced = useReducedMotion();
  const Component = motion[as];

  if (reduced) {
    const Static = as;
    return (
      <Static className={className} style={style}>
        {children}
      </Static>
    );
  }

  return (
    <Component
      className={className ? `m-anim ${className}` : "m-anim"}
      style={style}
      variants={variants}
      initial="hidden"
      whileInView="shown"
      viewport={{ once, amount }}
      transition={{ ...SETTLE, delay }}
    >
      {children}
    </Component>
  );
}

/**
 * A group whose children settle in sequence.
 *
 * Stagger is what turns an entrance into a composition: the eye is led through the section in the
 * order the argument is meant to be read, instead of everything arriving at once.
 */
export function RevealGroup({
  children,
  className,
  stagger = 0.06,
  delay = 0,
  amount = 0.2,
  style,
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
  amount?: number;
  style?: React.CSSProperties;
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={className}
      style={style}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount }}
      variants={{
        hidden: {},
        shown: { transition: { staggerChildren: stagger, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

/** A child of `RevealGroup`. Inherits the group's sequence rather than timing itself. */
export function RevealItem({
  children,
  className,
  as = "div",
  style,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "span" | "li" | "article" | "tr";
  style?: React.CSSProperties;
}) {
  const reduced = useReducedMotion();
  const Component = motion[as];

  if (reduced) {
    const Static = as;
    return (
      <Static className={className} style={style}>
        {children}
      </Static>
    );
  }

  return (
    <Component className={className ? `m-anim ${className}` : "m-anim"} style={style} variants={variants}>
      {children}
    </Component>
  );
}
