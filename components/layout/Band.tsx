import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** The vertical rhythm scale, named so a call site cannot invent a value off the scale. */
export type Space = 3 | 4 | 5 | 6 | 7 | 8;

export type BandProps = {
  children: ReactNode;
  id?: string;
  /**
   * The ground this section sits on. Omit for the page itself.
   *
   * `band` is the adjacent-section lift and `panel` the step above it. There is no filled-accent
   * variant: §2.6 rule 1 reserves hue for data, so a section cannot be emphasised by being blue.
   */
  surface?: "band" | "panel";
  /** `frame` centres on the content column; `bleed` runs the full width. */
  width?: "frame" | "bleed";
  /** Vertical padding. `flush` is for a section whose own child draws the edge. */
  pad?: "normal" | "tight" | "flush";
  /** Space between this section's direct children. */
  gap?: Space;
  className?: string;
  style?: CSSProperties;
};

/** `gap={n}` is Tailwind's spacing scale, resolved here so a call site names a rung, not a length. */
const GAP: Record<Space, string> = {
  3: "gap-3",
  4: "gap-4",
  5: "gap-6",
  6: "gap-8",
  7: "gap-12",
  8: "gap-20",
};

const SURFACE = { band: "bg-band", panel: "bg-panel" } as const;

/**
 * A page section, and the unit every page is built from.
 *
 * It exists because the pages were hand-rolling a full-bleed section with a `style={{ ... }}`
 * object beside it, 470 of them across the site — and 70 of those were a child setting its own
 * `marginBlockStart` to hold itself off the thing above. Spacing that lives on the child is
 * spacing that has to be restated at every call site and drifts at every one. **A Band owns the
 * rhythm between its children**, so a section's contents never describe their own margins.
 *
 * The variants are named for what they mean rather than for what they set, which is what stops a
 * call site reaching past the component for a raw token.
 */
export function Band({
  children,
  id,
  surface,
  width = "frame",
  pad = "normal",
  gap = 6,
  className,
  style,
}: BandProps) {
  return (
    <section
      id={id}
      className={cn(
        // A band owns the rhythm between its own children, so nothing inside states its margins.
        "flex flex-col",
        GAP[gap],
        // `--band-y` is the density system's band rhythm: 7rem comfortable, 3rem compact, 4rem on
        // a phone. One token, so a section's vertical air is never a number typed at a call site.
        pad === "normal" && "py-(--band-y)",
        pad === "tight" && "py-[calc(var(--band-y)*0.6)]",
        // `bleed` runs edge to edge and pads its contents in to the frame line; `frame` is the
        // constrained centred column. Combining the two would compound both insets, which is why
        // only one of them ever sets `max-width`.
        width === "frame"
          ? "mx-auto w-full max-w-(--container-shell) px-5"
          : "px-[max(1.25rem,calc((100%-var(--container-shell))/2))]",
        surface && SURFACE[surface],
        className,
      )}
      style={style}
    >
      {children}
    </section>
  );
}
