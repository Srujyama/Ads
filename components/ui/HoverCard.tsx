"use client";

import * as HoverCardPrimitive from "@radix-ui/react-hover-card";
import { cn } from "@/lib/cn";
import { POP_MOTION, POP_SURFACE } from "./surfaces";

/**
 * HoverCard — DESIGN-SYSTEM.md §6.1. The brand preview behind an index row: a reading with its
 * interval and its n, not a marketing card. Pointer-only by contract — Radix gives it no keyboard
 * trigger, so anything inside it must also be reachable by following the link.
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
        className={cn("z-[var(--z-popover)] w-72", POP_SURFACE, POP_MOTION, className)}
        {...props}
      >
        {/* z-[3] clears bezel's rim (z 2) and interior wash (z 1). */}
        <div className="relative z-[3] p-3">{children}</div>
      </HoverCardPrimitive.Content>
    </HoverCardPrimitive.Portal>
  );
}
