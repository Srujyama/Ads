"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import { POP_SURFACE } from "./surfaces";

/**
 * Toaster — docs/history/POLISH.md §P3, docs/DESIGN-SYSTEM.md §6.1, §4.2. One of the seven things allowed to cast
 * `--shadow-pop`.
 *
 * `unstyled: true` is deliberate: sonner ships its own light/dark palette, and this system has
 * exactly one theme switch (`[data-theme]`, §2.3). Letting sonner theme itself would put a second,
 * unmeasured colour system on the page. Every toast surface here is `POP_SURFACE` — the same 8px
 * panel, `--rule` hairline and `--shadow-pop` as the dropdown and the palette — reading the same
 * tokens as every other overlay, so a toast in the light edition needs no branch.
 *
 * `error` takes `--flag`, which means the instrument caught a failure — never "down" (§2.6 rule 4).
 */
export function Toaster({ position = "bottom-right", ...props }: ToasterProps) {
  return (
    <Sonner
      position={position}
      gap={8}
      offset={{ bottom: "calc(var(--readout-h) + 12px)", right: "12px" }}
      style={{ zIndex: "var(--z-toast)" } as React.CSSProperties}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: `${POP_SURFACE} flex w-full items-start gap-3 p-3 text-sm text-fg`,
          title: "text-sm font-medium text-fg",
          description: "text-sm text-fg-secondary",
          actionButton:
            "interactive ml-auto inline-flex h-7 items-center rounded-md border border-transparent bg-invert px-2.5 text-xs font-medium text-invert-ink",
          cancelButton:
            "interactive inline-flex h-7 items-center rounded-md border border-edge bg-card px-2.5 text-xs text-fg",
          icon: "shrink-0",
          error: "text-flag",
          success: "text-accent",
        },
      }}
      {...props}
    />
  );
}

/* `toast()` itself is NOT re-exported here. Everything exported from a `"use client"` module is a
   client reference, and a client reference is not callable on the server — a Server Component that
   imported it through the barrel would fail at run time rather than at build time. Call sites do
   `import { toast } from "sonner"` from their own client component. */
