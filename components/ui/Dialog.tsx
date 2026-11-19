"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { POP_MOTION, POP_SURFACE } from "./surfaces";
import { IconButton } from "./IconButton";

/**
 * Dialog — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1, §4.12.
 *
 * The overlay language at its largest: the same 8px panel, `--rule` hairline and `--shadow-pop` as
 * a 176px dropdown, because a modal is not a different kind of object, only a bigger one. The
 * entrance is the same 120ms rise too — the old 220ms `zoom-in-98` was a 2% scale on a 544px box,
 * which is 11px of width materialising, and POLISH refuses the scale outright.
 *
 * The scrim is `--surface-scrim` — a solid 72% ink, NOT a blur. §4.12 names the complete
 * `backdrop-filter` inventory (masthead, readout rail, sticky thead) and §0.1 refuses
 * glassmorphism as decoration, so a dialog darkens the page instead of frosting it.
 *
 * `max-h-[85svh]`: every viewport unit in this system is `svh`, never `vh` (§2.5) — a `vh` in a
 * diff is a review failure.
 */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  showClose = true,
  ...props
}: React.ComponentPropsWithRef<typeof DialogPrimitive.Content> & { showClose?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        className={cn(
          "fixed inset-0 z-[var(--z-overlay)] bg-[var(--surface-scrim)]",
          "duration-[120ms] ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none!",
        )}
      />
      <DialogPrimitive.Content
        className={cn(
          "fixed top-1/2 left-1/2 z-[var(--z-dialog)] w-[min(34rem,calc(100vw-2rem))]",
          "max-h-[85svh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto",
          POP_SURFACE,
          POP_MOTION,
          className,
        )}
        {...props}
      >
        <div className="flex flex-col gap-4 p-[var(--pad,1rem)]">
          {children}
          {showClose ? (
            <DialogPrimitive.Close asChild>
              <IconButton label="Close" variant="ghost" size="sm" className="absolute top-2 right-2">
                <X aria-hidden className="size-3.5" />
              </IconButton>
            </DialogPrimitive.Close>
          ) : null}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("text-d6 font-medium text-fg", className)} {...props} />;
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn("max-w-[56ch] text-md text-fg-secondary", className)}
      {...props}
    />
  );
}
