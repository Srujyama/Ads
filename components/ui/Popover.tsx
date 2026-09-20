"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/cn";
import { POP_MOTION, POP_SURFACE } from "./surfaces";

/**
 * Popover — DESIGN-SYSTEM.md §6.1, §4.2. One of the seven things allowed to cast `--shadow-pop`.
 * `collisionPadding` keeps it off the fixed chrome: the masthead plus dateline is `--chrome-h`
 * (80px) at the top and the readout rail is 26px at the bottom.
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
        className={cn("z-[var(--z-popover)] w-72", POP_SURFACE, POP_MOTION, className)}
        {...props}
      >
        <div className="relative z-[3] p-3">{children}</div>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}
