import type { ComponentPropsWithRef } from "react";
import NextLink from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";
import { TAP_SELF } from "./tapTarget";

/**
 * Link — docs/DESIGN-SYSTEM.md §6.1, §2.6 rule 1.
 *
 * A link in its resting state carries NO hue. It is `--fg` text with a rule-coloured underline
 * that strengthens on hover; the accent is reserved for chosen/called/measured/selected/focused
 * and nothing else.
 *
 * `external` swaps `next/link` for a plain anchor with `rel="noreferrer noopener"`, because
 * prefetching and client navigation are meaningless off-site. Everything else routes through
 * `next/link` so the App Router prefetch still applies.
 *
 * ## EVERY LINK IS A 24px TARGET (`TAP_SELF`, WCAG 2.2 §2.5.8)
 *
 * A link's box is the size of its text, and this site's text is 12–17px tall and sometimes 18px
 * wide (`On`, `95%`). At 390px that is not a thing a thumb can hit, and `tools/ux.mjs --mobile`
 * was counting 477 of them. `TAP_SELF` is 8px of padding-block and 4px of padding-inline with an
 * equal negative margin, so the hit box grows and the line box does not — the whole reason it
 * lives on the primitive is that a ranked-bar label, a matrix percentage and a table cell then
 * all get it without any of those files knowing about it. See `tapTarget.ts` for the measurement.
 */
const linkVariants = cva(cn("interactive rounded-sm text-fg decoration-[var(--rule-strong)]", TAP_SELF), {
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
