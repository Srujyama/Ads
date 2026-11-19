"use client";

import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import { cn } from "@/lib/cn";

/**
 * ToggleGroup — docs/DESIGN-SYSTEM.md §6.1, §6.5.
 *
 * This exists so `IndexFilters` keeps its real URL-state filtering: every item is `asChild` over
 * the `<Link>` it already rendered, so the filter set stays crawlable and works with JS off, and
 * Radix contributes only the roving-focus keyboard model. That is the whole reason the 315-line
 * filter component is on the keep-list instead of the rewrite list.
 *
 * Pressed is `aria-pressed`/`data-state=on`, and it takes the accent, because "currently-selected"
 * is one of the accent's declared meanings (§2.6 rule 2).
 */
export const ToggleGroup = ToggleGroupPrimitive.Root;

export function ToggleGroupItem({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      className={cn(
        "readout interactive inline-flex h-7 items-center gap-1.5 rounded-sm border border-edge px-2.5 text-rd",
        "bg-card no-underline hover:border-edge-strong hover:bg-hover",
        "data-[state=on]:border-transparent data-[state=on]:bg-accent-tint data-[state=on]:text-accent",
        className,
      )}
      {...props}
    />
  );
}
