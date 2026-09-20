"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/cn";
import { POP_MOTION } from "./surfaces";

/**
 * Tooltip — DESIGN-SYSTEM.md §6.1, §4.2.
 *
 * This one does NOT take `POP_SURFACE`, and that is the point of §4.2's `--shadow-punch`: a tooltip
 * lands over a dense server-rendered figure, and a panel there would hide four data points to show
 * one. So it is a ground-coloured glow that eats the background around the label — no card, no
 * border, nothing occluded but the four pixels the words need.
 *
 * `delayDuration={120}` because a readout that argues with the pointer is noise; `disableHoverableContent`
 * keeps it from becoming a place to put controls. It never carries interactive content.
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
          "readout z-[var(--z-tooltip)] max-w-64 rounded-sm bg-page px-2 py-1 text-rd",
          "shadow-[var(--shadow-punch)]",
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
