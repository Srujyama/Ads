import type { CSSProperties, ReactNode } from "react";
import type { Space } from "./Band";

/**
 * Equal columns.
 *
 * `as="cards"` picks the card grid, which differs from the plain one only in its default gap and
 * column count — both are `repeat(cols, minmax(0, 1fr))` underneath. Column counts collapse at
 * 62rem and again at 34rem in CSS, so a call site states the widest case and nothing else.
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
      className={className ? `${as} ${className}` : as}
      style={
        {
          "--cols": String(cols),
          ...(gap ? { "--grid-gap": `var(--space-${gap})` } : null),
          ...style,
        } as CSSProperties
      }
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
    <div
      className={className ? `stack ${className}` : "stack"}
      style={{ "--stack-gap": `var(--space-${gap})`, ...style } as CSSProperties}
    >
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
  const [a, b] =
    ratio === "even" ? ["1fr", "1fr"] : ratio === "evidence" ? ["1.1fr", "0.9fr"] : ["0.8fr", "1.2fr"];
  return (
    <div
      className={className ? `split ${className}` : "split"}
      style={{ "--split-a": a, "--split-b": b, ...style } as CSSProperties}
    >
      {children}
    </div>
  );
}
