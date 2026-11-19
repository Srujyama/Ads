"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/cn";
import { POP_MOTION, POP_SURFACE } from "./surfaces";

/**
 * Popover — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1. One of the seven things allowed to cast
 * `--shadow-pop`, and it wears the overlay language exactly as the dropdown does: 8px, a `--rule`
 * hairline, the layered shadow, a 120ms rise.
 *
 * A popover holds prose rather than rows, so its padding is 12px, not `POP_PAD`'s 4px — that is
 * the ONE number a popover is allowed to differ on, because 4px is a row inset and this has no
 * rows to inset. The surface, the radius, the hairline and the motion are not negotiable.
 *
 * `collisionPadding` keeps it off the fixed chrome: the masthead is `--chrome-h` at the top and
 * the readout rail is 26px at the bottom.
 */
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

export function PopoverContent({
  className,
  sideOffset = 6,
  align = "start",
  children,
  ...props
}: React.ComponentPropsWithRef<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={{ top: 88, bottom: 34, left: 12, right: 12 }}
        className={cn("z-[var(--z-popover)] w-72 p-3", POP_SURFACE, POP_MOTION, className)}
        {...props}
      >
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}
