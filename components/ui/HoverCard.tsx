"use client";

import * as HoverCardPrimitive from "@radix-ui/react-hover-card";
import { cn } from "@/lib/cn";
import { POP_MOTION, POP_SURFACE } from "./surfaces";

/**
 * HoverCard — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1. The brand preview behind an index row: a
 * reading with its interval and its n, not a marketing card.
 *
 * Same panel as the popover, same 12px inset, same 120ms rise — a preview that appears on hover
 * and a panel that appears on click are the same object arriving two ways, and drawing them
 * differently is the "five overlay languages" the polish pass exists to collapse.
 *
 * Pointer-only by contract — Radix gives it no keyboard trigger, so anything inside it must also
 * be reachable by following the link.
 */
export const HoverCard = HoverCardPrimitive.Root;
export const HoverCardTrigger = HoverCardPrimitive.Trigger;

export function HoverCardContent({
  className,
  sideOffset = 8,
  align = "start",
  children,
  ...props
}: React.ComponentPropsWithRef<typeof HoverCardPrimitive.Content>) {
  return (
    <HoverCardPrimitive.Portal>
      <HoverCardPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn("z-[var(--z-popover)] w-72 p-3", POP_SURFACE, POP_MOTION, className)}
        {...props}
      >
        {children}
      </HoverCardPrimitive.Content>
    </HoverCardPrimitive.Portal>
  );
}
