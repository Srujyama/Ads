"use client";

import { Drawer as Vaul } from "vaul";
import { cn } from "@/lib/cn";
import { POP_SURFACE } from "./surfaces";

/**
 * Drawer — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1, §6.5. The touch form of the command palette, and
 * the phone's navigation.
 *
 * The overlay language reaches the sheet too: the same `--surface-panel` ground, the same 1px
 * `--rule` hairline, the same `--shadow-pop`. What used to be `--radius-xl` (10px) at the top is
 * now the language's 8px, square at the bottom, so it reads as a sheet that came up from the edge
 * rather than a floating card.
 *
 * MOTION IS VAUL'S, not `POP_MOTION`. A sheet is dragged, and vaul drives `transform` frame by
 * frame off the pointer with `--ease-sheet` physics; a 4px CSS rise layered on top of that fights
 * the drag on every open. The 120ms rise is for layers that appear, not for a surface you hold.
 *
 * `max-h-[88svh]`, `svh` everywhere (§2.5). The handle is a 36×4 `--graphic` bar: the only
 * affordance, and it carries no hue.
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
        <div className="flex min-h-0 flex-col p-[var(--pad,1rem)]">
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
