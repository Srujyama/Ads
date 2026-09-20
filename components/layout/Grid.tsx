import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Space } from "./Band";

/** The rhythm scale, as Tailwind gap utilities. Shared by all three primitives below. */
const GAP: Record<Space, string> = {
  3: "gap-3",
  4: "gap-4",
  5: "gap-6",
  6: "gap-8",
  7: "gap-12",
  8: "gap-20",
};

/**
 * Column counts collapse twice, and the call site states only the widest case: below 62rem a grid
 * of four or five drops to two, and below 34rem everything drops to one. Written out per count
 * rather than computed, because Tailwind scans source text for the class names it emits — a
 * template string it cannot read produces no CSS at all.
 */
const COLS: Record<2 | 3 | 4 | 5, string> = {
  2: "grid-cols-1 min-[34rem]:grid-cols-2",
  3: "grid-cols-1 min-[34rem]:grid-cols-2 min-[62rem]:grid-cols-3",
  4: "grid-cols-1 min-[34rem]:grid-cols-2 min-[62rem]:grid-cols-4",
  5: "grid-cols-1 min-[34rem]:grid-cols-2 min-[62rem]:grid-cols-5",
};

/**
 * Equal columns.
 *
 * `as="cards"` picks the card grid, which differs from the plain one only in its default gap —
 * both are `repeat(cols, minmax(0, 1fr))` underneath.
 */
export function Grid({
  children,
  cols = 2,
  gap,
  as = "grid",
  className,
  style,
}: {
  children: ReactNode;
  cols?: 2 | 3 | 4 | 5;
  gap?: Space;
  as?: "grid" | "cards";
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn("grid", COLS[cols], GAP[gap ?? (as === "cards" ? 5 : 4)], className)}
      style={style}
    >
      {children}
    </div>
  );
}

/** A column of related things. The default gap is the one most blocks want. */
export function Stack({
  children,
  gap = 4,
  className,
  style,
}: {
  children: ReactNode;
  gap?: Space;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={cn("flex flex-col", GAP[gap], className)} style={style}>
      {children}
    </div>
  );
}

/**
 * A narrow column of argument beside a wide column of evidence.
 *
 * `ratio` names the shape rather than taking two fractions, because the fractions were being typed
 * out at every call site and no two agreed. It collapses to one column at 62rem.
 */
export function Split({
  children,
  ratio = "argument",
  className,
  style,
}: {
  children: ReactNode;
  ratio?: "argument" | "even" | "evidence";
  className?: string;
  style?: CSSProperties;
}) {
  const columns =
    ratio === "even"
      ? "min-[62rem]:grid-cols-[1fr_1fr]"
      : ratio === "evidence"
        ? "min-[62rem]:grid-cols-[1.1fr_0.9fr]"
        : "min-[62rem]:grid-cols-[0.8fr_1.2fr]";
  return (
    <div className={cn("grid grid-cols-1 gap-8", columns, className)} style={style}>
      {children}
    </div>
  );
}
