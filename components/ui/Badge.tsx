import type { ComponentPropsWithRef } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

/**
 * Badge — docs/DESIGN-SYSTEM.md §6.1, §2.6.
 *
 * Four tones and they are not decorative: `accent` means chosen/called/separable/measured,
 * `flag` means the instrument caught a failure (never "down"), `neutral` and `outline` mean
 * nothing at all. The two tinted tones carry a transparent border rather than a tinted one —
 * §0.1 refuses a hue on any resting border, so the tint lives in the fill and the ink.
 *
 * The label is always `readout` (mono, uppercase, ligatures off). Radius is `rounded-xs` (3px):
 * a badge is a tick on an instrument, not a pill.
 */
export const badgeVariants = cva(
  "readout inline-flex shrink-0 items-center gap-1 rounded-xs border whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "border-edge bg-panel text-fg-caption",
        accent: "border-transparent bg-accent-tint text-accent",
        flag: "border-transparent bg-flag-tint text-flag",
        outline: "border-rule bg-transparent text-fg-secondary",
      },
      size: {
        sm: "h-[18px] px-1.5 text-rd-xs",
        md: "h-[22px] px-2 text-rd-sm",
      },
    },
    defaultVariants: { tone: "neutral", size: "md" },
  },
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>;

export interface BadgeProps
  extends ComponentPropsWithRef<"span">,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, size, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...props} />;
}
