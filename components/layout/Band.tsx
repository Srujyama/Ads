import type { CSSProperties, ReactNode } from "react";

/** The vertical rhythm scale, named so a call site cannot invent a value off the scale. */
export type Space = 3 | 4 | 5 | 6 | 7 | 8;

export type BandProps = {
  children: ReactNode;
  id?: string;
  /**
   * Re-points the colour tokens for everything inside. Omit for the page ground.
   *
   * `sunken` lifts the band onto the panel grey, `dark` is the subtler adjacent-section lift, and
   * `mark` is the filled blue emphasis panel. Each also adjusts the levels beneath it, so a panel
   * inside a lifted band still separates from it.
   */
  surface?: "dark" | "mark" | "sunken";
  /** `frame` centres on the content column; `bleed` runs the full width. */
  width?: "frame" | "bleed";
  /** Vertical padding. `flush` is for a section whose own child draws the edge. */
  pad?: "normal" | "tight" | "flush";
  /** Space between this section's direct children. */
  gap?: Space;
  className?: string;
  style?: CSSProperties;
};

/**
 * A page section, and the unit every page is built from.
 *
 * It exists because the pages were hand-rolling `<section className="band frame">` with a
 * `style={{ ... }}` object beside it, 470 of them across the site — and 70 of those were a child
 * setting its own `marginBlockStart` to hold itself off the thing above. Spacing that lives on the
 * child is spacing that has to be restated at every call site and drifts at every one. **A Band
 * owns the rhythm between its children**, so a section's contents never describe their own margins.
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
  const classes = ["band", "band--flow"];
  if (width === "frame") classes.push("frame");
  if (pad === "tight") classes.push("band--tight");
  if (pad === "flush") classes.push("band--flush");
  if (className) classes.push(className);

  return (
    <section
      id={id}
      data-surface={surface}
      className={classes.join(" ")}
      style={{ "--band-gap": `var(--space-${gap})`, ...style } as CSSProperties}
    >
      {children}
    </section>
  );
}
