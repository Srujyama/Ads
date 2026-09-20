"use client";

import { Drawer as Vaul } from "vaul";
import { cn } from "@/lib/cn";
import { POP_SURFACE } from "./surfaces";

/**
 * Drawer — DESIGN-SYSTEM.md §6.1, §6.5. Replaces the hand-rolled 109-line `MobileNav`, and it is
 * the touch form of the command palette.
 *
 * Bottom-anchored, `--ease-sheet` (the iOS sheet curve) by way of vaul's own drag physics, square
 * at the bottom and `--radius-xl` at the top so it reads as a sheet that came up from the edge
 * rather than a floating card. `max-h-[88svh]`, `svh` everywhere (§2.5).
 *
 * The handle is a 36×4 `--graphic` bar: the only affordance, and it carries no hue.
 */
export const Drawer = Vaul.Root;
export const DrawerTrigger = Vaul.Trigger;
export const DrawerClose = Vaul.Close;

export function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof Vaul.Content>) {
  return (
    <Vaul.Portal>
      <Vaul.Overlay className="fixed inset-0 z-[var(--z-overlay)] bg-[var(--surface-scrim)]" />
      <Vaul.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-[var(--z-dialog)] mt-24 flex max-h-[88svh] flex-col",
          POP_SURFACE,
          "rounded-b-none border-b-0",
          className,
        )}
        {...props}
      >
        {/* z-[3] clears bezel's rim (z 2) and interior wash (z 1). */}
        <div className="relative z-[3] flex min-h-0 flex-col p-[var(--pad,1rem)]">
          <div aria-hidden className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-graphic" />
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
      </Vaul.Content>
    </Vaul.Portal>
  );
}

export function DrawerTitle({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof Vaul.Title>) {
  return <Vaul.Title className={cn("text-d6 font-medium text-fg", className)} {...props} />;
}

export function DrawerDescription({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof Vaul.Description>) {
  return (
    <Vaul.Description className={cn("max-w-[56ch] text-md text-fg-secondary", className)} {...props} />
  );
}
