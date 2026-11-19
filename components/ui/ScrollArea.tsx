"use client";

import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import { cn } from "@/lib/cn";

/**
 * ScrollArea — docs/DESIGN-SYSTEM.md §6.1. A 6px track and a `--graphic` thumb: the scrollbar is
 * chrome, so it carries no hue (§2.6 rule 1) and it never becomes a decorative element. Used where
 * a panel must scroll inside a fixed shell — the dashboard rail, a long menu — and nowhere else,
 * because the document's own scrollbar is the honest one.
 */
export function ScrollArea({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof ScrollAreaPrimitive.Root>) {
  return (
    <ScrollAreaPrimitive.Root className={cn("relative overflow-hidden", className)} {...props}>
      <ScrollAreaPrimitive.Viewport className="size-full rounded-[inherit] focus-visible:outline-none">
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar />
      <ScrollBar orientation="horizontal" />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
}

export function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentPropsWithRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>) {
  return (
    <ScrollAreaPrimitive.ScrollAreaScrollbar
      orientation={orientation}
      className={cn(
        "flex touch-none p-px transition-colors duration-[140ms] ease-snap select-none",
        orientation === "vertical" ? "h-full w-1.5 border-l border-l-transparent" : "h-1.5 flex-col border-t border-t-transparent",
        className,
      )}
      {...props}
    >
      <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-graphic-faint hover:bg-graphic" />
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  );
}
