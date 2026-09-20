import type { ComponentPropsWithRef } from "react";
import NextLink from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

/**
 * Link — DESIGN-SYSTEM.md §6.1, §2.6 rule 1.
 *
 * A link in its resting state carries NO hue. It is `--fg` text with a rule-coloured underline
 * that strengthens on hover; the accent is reserved for chosen/called/measured/selected/focused
 * and nothing else.
 *
 * `external` swaps `next/link` for a plain anchor with `rel="noreferrer noopener"`, because
 * prefetching and client navigation are meaningless off-site. Everything else routes through
 * `next/link` so the App Router prefetch still applies.
 */
const linkVariants = cva("interactive rounded-sm text-fg decoration-[var(--rule-strong)]", {
  variants: {
    underline: {
      hover: "no-underline underline-offset-[3px] hover:underline hover:decoration-[var(--fg-faint)]",
      always: "underline underline-offset-[3px] hover:decoration-[var(--fg-faint)]",
      none: "no-underline",
    },
  },
  defaultVariants: { underline: "hover" },
});

export interface LinkProps
  extends Omit<ComponentPropsWithRef<"a">, "href">,
    VariantProps<typeof linkVariants> {
  href: string;
  /** Leaves the site: renders a plain anchor, new tab, `rel="noreferrer noopener"`. */
  external?: boolean;
}

export function Link({ href, external = false, underline, className, ...props }: LinkProps) {
  const classes = cn(linkVariants({ underline }), className);
  if (external) {
    return <a href={href} target="_blank" rel="noreferrer noopener" className={classes} {...props} />;
  }
  return <NextLink href={href} className={classes} {...props} />;
}
