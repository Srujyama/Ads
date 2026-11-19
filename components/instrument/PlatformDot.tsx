import clsx from "clsx";
import type { CSSProperties } from "react";
import type { PlatformId } from "@/lib/corpus/types";
import { PLATFORM_VAR } from "@/lib/format";

/**
 * One assistant, as a mark (docs/DESIGN-SYSTEM.md §6.2, §2.6 rule 6).
 *
 * A platform hue never touches a surface — it is a dot, a 1.5–2px stroke, a series mark or a
 * legend swatch, and nothing else. The dot also publishes `--series`, which is how a route
 * shell or a legend row lights its own rim from the platform it is about (§4.4) without any
 * component naming a `--pf-*` token directly.
 *
 * Decorative by construction: the label always sits beside it in text, so the dot is
 * `aria-hidden` and adds nothing for a screen reader to re-read.
 */
export function PlatformDot({
  id,
  size = 6,
  className,
}: {
  id: PlatformId;
  /** Diameter in px. 6 in a legend, 8 beside a heading. */
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={clsx("inline-block shrink-0 rounded-full", className)}
      style={
        {
          "--series": PLATFORM_VAR[id],
          width: `${size}px`,
          height: `${size}px`,
          background: "var(--series)",
        } as CSSProperties
      }
    />
  );
}
