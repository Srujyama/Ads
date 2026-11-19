"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/cn";
import { POP_MOTION, POP_SURFACE } from "./surfaces";

/**
 * Tooltip — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1.
 *
 * This one used to be the exception: a `--shadow-punch` glow with no panel at all, on the argument
 * that a tooltip lands over a dense figure and a panel there would hide four data points to show
 * one. POLISH §P3 settles that argument the other way — **one overlay language, not five** — and
 * the exception was paying for itself twice, because the tooltip that actually lands over a figure
 * is `<ChartHover>`'s, which is a visx layer with its own `.chart-tip` treatment and does not come
 * through this file at all. So the UI tooltip is the panel: 8px, `--rule`, `--shadow-pop`, a 120ms
 * rise. `--shadow-punch` keeps its one real job over in the chart.
 *
 * It is smaller than a popover and that is the only difference — 10px of padding-inline (the same
 * inset as a menu row) around a single line, because a tooltip is one row without a list.
 *
 * `delayDuration={120}` matches the entrance: a readout that argues with the pointer is noise.
 * `disableHoverableContent` keeps it from becoming a place to put controls — it never carries
 * interactive content.
 */
export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
  className,
  sideOffset = 6,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          "readout z-[var(--z-tooltip)] max-w-64 px-2.5 py-1.5 text-rd",
          POP_SURFACE,
          POP_MOTION,
          className,
        )}
        {...props}
      >
        {children}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}
