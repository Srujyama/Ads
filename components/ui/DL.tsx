import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * DL — docs/DESIGN-SYSTEM.md §6.1. A hairline-ruled definition list: the shape every "spec block" on
 * the site collapses to (a brand's basis, a platform's method, a decision's constraints).
 *
 * The key is `readout` mono caps; the value is `num` so a figure in it is tabular — §3.4: every
 * number on this site is tabular, no exceptions. Rows are divided by `--rule-faint`, the quietest
 * of the two line kinds, because a spec block is dense and a strong rule per row shouts.
 */
export interface DLRow {
  k: ReactNode;
  v: ReactNode;
}

export interface DLProps extends Omit<ComponentPropsWithRef<"dl">, "children"> {
  rows: DLRow[];
  cols?: 1 | 2;
}

export function DL({ rows, cols = 1, className, ...props }: DLProps) {
  return (
    <dl
      className={cn(
        "grid gap-x-8 border-t border-rule-faint",
        cols === 2 ? "sm:grid-cols-2" : "grid-cols-1",
        className,
      )}
      {...props}
    >
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex min-h-[var(--row-h,2.75rem)] items-baseline justify-between gap-4 border-b border-rule-faint py-2"
        >
          <dt className="readout text-rd">{row.k}</dt>
          <dd className="num text-right text-sm text-fg">{row.v}</dd>
        </div>
      ))}
    </dl>
  );
}
