import type { ReactNode } from "react";

/**
 * Used for limitations and caveats. The limitations callout is deliberately prominent: the most
 * persuasive thing on a measurement site is the part that says what it cannot do.
 */
export function Callout({
  label,
  tone = "default",
  children,
}: {
  label: string;
  tone?: "default" | "limit" | "warn";
  children: ReactNode;
}) {
  return (
    <aside className={`callout${tone === "default" ? "" : ` callout--${tone}`}`}>
      <span className="callout__label">{label}</span>
      <div className="body">{children}</div>
    </aside>
  );
}
