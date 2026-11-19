import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Kbd — docs/DESIGN-SYSTEM.md §6.1. A physical key, drawn the way §4.2 draws every raised thing in the
 * dark edition: an inset hairline plus one inset bottom line for the keycap's lip. No drop shadow
 * (§0.1 refuses those in dark mode), no pill radius.
 */
export function Kbd({ className, ...props }: ComponentPropsWithRef<"kbd">) {
  return (
    <kbd
      className={cn(
        "ident inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-xs border border-edge",
        "bg-panel px-1 text-rd-xs text-fg-caption",
        "shadow-[inset_0_-1px_0_0_var(--edge)]",
        className,
      )}
      {...props}
    />
  );
}
