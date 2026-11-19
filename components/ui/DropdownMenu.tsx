"use client";

import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { POP_ITEM, POP_LABEL, POP_MOTION, POP_PAD, POP_RULE, POP_SURFACE } from "./surfaces";

/**
 * DropdownMenu — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1.
 *
 * The overlay language, unmodified: 8px panel, `--rule` hairline, `--shadow-pop`, 4px of padding,
 * 32px rows at 10px padding-inline, a full-bleed `--rule-faint` section rule, a 120ms rise. Every
 * one of those numbers lives in `surfaces.ts` and none of them is re-typed here, because six
 * hand-copied class lists is precisely how nine competing treatments happened the first time.
 *
 * The checked mark is a glyph, not a colour: direction and state are drawn, never hued (§2.6).
 */
export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuGroup = DropdownMenuPrimitive.Group;
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

export function DropdownMenuContent({
  className,
  sideOffset = 6,
  align = "end",
  children,
  ...props
}: React.ComponentPropsWithRef<typeof DropdownMenuPrimitive.Content>) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-[var(--z-popover)] min-w-44",
          POP_SURFACE,
          POP_PAD,
          POP_MOTION,
          className,
        )}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
}

export function DropdownMenuItem({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof DropdownMenuPrimitive.Item>) {
  return <DropdownMenuPrimitive.Item className={cn(POP_ITEM, className)} {...props} />;
}

/** `pl-7` clears the indicator well: a 12px glyph at `left-2.5`, inside the 10px inset. */
export function DropdownMenuCheckboxItem({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem className={cn(POP_ITEM, "pl-7", className)} {...props}>
      <span className="absolute left-2.5 flex size-3 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <Check aria-hidden className="size-3 text-accent" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  );
}

export function DropdownMenuLabel({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof DropdownMenuPrimitive.Label>) {
  return <DropdownMenuPrimitive.Label className={cn(POP_LABEL, className)} {...props} />;
}

export function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof DropdownMenuPrimitive.Separator>) {
  return <DropdownMenuPrimitive.Separator className={cn(POP_RULE, className)} {...props} />;
}
