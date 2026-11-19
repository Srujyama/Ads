import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Card — docs/DESIGN-SYSTEM.md §6.1, §4.2, §4.3. Replaces `layout/Surface.tsx` (205 lines, 15 call
 * sites, a documented paint-order footgun) with one `bezel` and three elevations.
 *
 * ELEVATION POLICY, one sentence from §4.2: only a popover, dropdown, dialog, command palette,
 * drawer, toast or a sticky table header that has actually detached may cast `--shadow-pop`.
 * CONTENT NEVER FLOATS. So `lift` stops at `--shadow-raised`, and even that is for the hero readout
 * block and the self-test — a grid of lift-2 cards is the thing this system was built to delete.
 *
 * In dark mode these are RINGS, not shadows (§0.1 refuses drop shadows in the dark edition); the
 * same three token names resolve to real shadows in the light edition, so no component branches.
 */
const LIFT = {
  0: "shadow-[var(--shadow-hair)]",
  1: "shadow-[var(--shadow-panel)]",
  2: "shadow-[var(--shadow-raised)]",
} as const;

export interface CardProps extends ComponentPropsWithRef<"div"> {
  as?: "div" | "section" | "article" | "figure" | "li" | "aside";
  lift?: 0 | 1 | 2;
}

export function Card({ as = "div", lift = 1, className, children, ...props }: CardProps) {
  // Narrowed to "div" for typing only: all six allowed tags take the same HTML attribute set, and
  // a union of intrinsic tags would make `ref` unassignable across them (HTMLDivElement vs
  // HTMLLIElement). The element actually rendered is `as`.
  const Comp = as as "div";
  return (
    <Comp className={cn("bezel", LIFT[lift], className)} {...props}>
      {/* z-[3] clears bezel's rim (z 2) and interior wash (z 1). */}
      <div className="relative z-[3]">{children}</div>
    </Comp>
  );
}
