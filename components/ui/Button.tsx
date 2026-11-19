import type { ComponentPropsWithRef, ElementType } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

/**
 * Button — docs/DESIGN-SYSTEM.md §6.1, §5.3, §2.6 rule 1.
 *
 * `invert` is the primary CTA and it is WHITE, not accent: hue means data, and the chrome has
 * none (§2.6 rule 1). No variant carries a hue on a resting border. Radius tops out at
 * `rounded-md` (6px) — §0.1 refuses pill buttons.
 *
 * Every state comes from `interactive` (§5.3): named transition properties, 140ms, `--ease-snap`,
 * `scale(0.985)` on press, `--shadow-focus` on `:focus-visible`, and one millisecond under
 * `prefers-reduced-motion`. Hover never translates and never floats.
 *
 * A Server Component. `@radix-ui/react-slot` ships no `"use client"` directive, so `asChild`
 * costs no client JS — which is what keeps a figure route at zero (§9, T8).
 */
export const buttonVariants = cva(
  [
    "interactive inline-flex shrink-0 select-none items-center justify-center gap-2",
    "rounded-md border whitespace-nowrap font-medium",
    "disabled:pointer-events-none disabled:border-transparent disabled:bg-transparent",
    "disabled:text-[var(--fg-disabled)] disabled:shadow-none",
  ],
  {
    variants: {
      variant: {
        invert: "border-transparent bg-invert text-invert-ink hover:bg-invert/90",
        outline: "border-edge bg-card text-fg hover:border-edge-strong hover:bg-hover",
        ghost: "border-transparent bg-transparent text-fg-secondary hover:bg-hover hover:text-fg",
        quiet:
          "border-transparent bg-transparent text-fg-secondary underline-offset-[3px] hover:text-fg hover:underline",
      },
      size: {
        sm: "h-7 px-2.5 text-xs",
        md: "h-8 px-3 text-sm",
        lg: "h-10 px-4 text-md",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export interface ButtonProps
  extends ComponentPropsWithRef<"button">,
    VariantProps<typeof buttonVariants> {
  /** Render the child element instead of a `<button>`, keeping every style. */
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp: ElementType = asChild ? Slot : "button";
  return (
    <Comp
      // `type` is a button-only attribute: passing it through Slot would put it on whatever the
      // child happens to be, so it is only set when this really renders a <button>.
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
