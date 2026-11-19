import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Panel / PanelHead — docs/DESIGN-SYSTEM.md §6.1, §4.3.
 *
 * A panel is a `bezel`: the one raised surface, the only way a surface is drawn. It holds DATA.
 * §4.3 forbids it on the eighteen prose routes — `/research`, `/about`, `/methodology`,
 * `/partners`, `/badges`, `/developers`, `/reports`, `/movers` and every prose run anywhere are
 * hairline rules and whitespace, and a Panel on one of them is a review failure.
 *
 * Padding is `--pad` from `[data-density]` (§2.5): one attribute, not three hand-specified
 * paddings. The fallback matters — a Panel outside any `[data-density]` shell would otherwise have
 * no padding at all, so `1rem` (comfortable) is written into each `var()`.
 *
 * `relative z-[3]` on the content is not decoration: `bezel`'s rim (`::after`, z 2) and interior
 * wash (`::before`, z 1) are positioned, so an unpositioned child would paint UNDER both and read
 * its text through the wash.
 */
export interface PanelHeadProps extends Omit<ComponentPropsWithRef<"header">, "title" | "children"> {
  title: ReactNode;
  /** The machine line: run id, n, as-of. `readout`, and never fainter than `--fg-caption` (§0 #1). */
  meta?: ReactNode;
  action?: ReactNode;
}

export function PanelHead({ title, meta, action, className, ...props }: PanelHeadProps) {
  return (
    <header
      className={cn(
        "relative z-[3] flex min-h-10 items-start justify-between gap-4 border-b border-rule",
        "px-[var(--pad,1rem)] py-2.5",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="truncate text-d7 font-medium text-fg">{title}</h3>
        {meta ? <p className="readout text-rd">{meta}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </header>
  );
}

export interface PanelProps extends Omit<ComponentPropsWithRef<"section">, "title"> {
  title?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  /** Overrides the shell's density for this panel only. */
  density?: "comfortable" | "compact";
  /** Drop the body padding — for a panel whose whole body is one table. */
  flush?: boolean;
}

export function Panel({
  title,
  meta,
  action,
  density,
  flush = false,
  className,
  children,
  ...props
}: PanelProps) {
  return (
    <section data-density={density} className={cn("bezel", className)} {...props}>
      {title ? <PanelHead title={title} meta={meta} action={action} /> : null}
      <div className={cn("relative z-[3]", !flush && "p-[var(--pad,1rem)]")}>{children}</div>
    </section>
  );
}
