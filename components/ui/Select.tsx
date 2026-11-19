"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { POP_ITEM, POP_LABEL, POP_MOTION, POP_PAD, POP_RULE, POP_SURFACE } from "./surfaces";

/**
 * Select — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1. The period picker, the category picker, the sort
 * key. The trigger is the `outline` Button geometry to the pixel (32px, `rounded-md`, `--edge`),
 * because a select and a button standing side by side in a toolbar must not disagree by a pixel.
 *
 * The LIST is the overlay language — the same panel, padding, row and rule as the dropdown, from
 * `surfaces.ts`. A select that draws itself differently from a menu is two languages for one
 * gesture.
 *
 * `position="popper"` with a matched trigger width, so the list does not cover the control that
 * opened it — an instrument does not hide its own state.
 *
 * `SelectLabel` MUST be inside a `SelectGroup` — Radix reads the group's context to wire
 * `aria-labelledby`, and throws at render time otherwise. That is the label's whole job here.
 */
export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;
export const SelectGroup = SelectPrimitive.Group;

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      className={cn(
        "group interactive inline-flex h-8 items-center justify-between gap-2 rounded-md border border-edge",
        "bg-card px-3 text-sm text-fg hover:border-edge-strong hover:bg-hover",
        "data-placeholder:text-fg-faint data-disabled:pointer-events-none data-disabled:text-[var(--fg-disabled)]",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon>
        <ChevronDown
          aria-hidden
          strokeWidth={1.75}
          className="size-3.5 text-graphic transition-transform duration-[120ms] ease-out group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  position = "popper",
  ...props
}: React.ComponentPropsWithRef<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position={position}
        sideOffset={6}
        className={cn(
          "z-[var(--z-popover)] max-h-[60svh] min-w-[var(--radix-select-trigger-width)] overflow-hidden",
          POP_SURFACE,
          POP_MOTION,
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className={POP_PAD}>{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item className={cn(POP_ITEM, "pl-7", className)} {...props}>
      <span className="absolute left-2.5 flex size-3 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check aria-hidden className="size-3 text-accent" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

export function SelectLabel({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof SelectPrimitive.Label>) {
  return <SelectPrimitive.Label className={cn(POP_LABEL, className)} {...props} />;
}

export function SelectSeparator({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof SelectPrimitive.Separator>) {
  return <SelectPrimitive.Separator className={cn(POP_RULE, className)} {...props} />;
}
