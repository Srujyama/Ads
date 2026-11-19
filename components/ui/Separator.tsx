import * as SeparatorPrimitive from "@radix-ui/react-separator";
import { cn } from "@/lib/cn";

/**
 * Separator — docs/DESIGN-SYSTEM.md §6.1, §4.1.
 *
 * A true hairline: `--hair` is 1px, and 0.5px on any 2dppx display, which is the cheapest single
 * thing that separates machined from drawn-in-a-browser. `--rule` (opaque) not `--edge`
 * (translucent), because this is a division drawn INSIDE one surface, not the lit rim of something
 * raised off the page — §2.3 keeps those two apart on purpose.
 *
 * A Server Component: `@radix-ui/react-separator` ships no `"use client"`, it only writes the
 * right `role`/`aria-orientation` for a decorative-or-not rule.
 */
export function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  ...props
}: React.ComponentPropsWithRef<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      orientation={orientation}
      decorative={decorative}
      className={cn(
        "shrink-0 bg-rule",
        orientation === "horizontal"
          ? "h-[var(--hair)] w-full"
          : "h-full w-[var(--hair)] self-stretch",
        className,
      )}
      {...props}
    />
  );
}
