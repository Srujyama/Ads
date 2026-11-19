"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/cn";

/**
 * Tabs — docs/DESIGN-SYSTEM.md §6.1, §5.2, §5.3.
 *
 * The indicator is a 2px accent rule under the active trigger, drawn on the trigger's own
 * `::after` so it needs no measuring JS and no layout animation: the selected tab IS the accent
 * (§2.6 rule 2 — "currently-selected" is in the accent's one family of meanings).
 *
 * The list sits on `--rule` and the indicator overlaps it, so the boundary reads as one line that
 * the active tab claims rather than two stacked rules.
 */
export const Tabs = TabsPrimitive.Root;

export function TabsList({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn("flex items-end gap-1 border-b border-rule", className)}
      {...props}
    />
  );
}

export function TabsTrigger({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "interactive relative -mb-[var(--hair)] inline-flex h-8 items-center rounded-t-sm px-3 text-sm",
        "text-fg-secondary hover:text-fg data-[state=active]:text-fg",
        "after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-transparent",
        "data-[state=active]:after:bg-accent",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn("pt-[var(--pad,1rem)] focus-visible:outline-none", className)}
      {...props}
    />
  );
}
