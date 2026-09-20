import NextLink from "next/link";
import { cn } from "@/lib/cn";

export type Crumb = { label: string; href?: string };

/**
 * The trail, in the readout voice: this is chrome stating where you are, not prose.
 *
 * The separator is a `::after` on every item but the last, so it is never in the accessible name
 * and never a tab stop. Each link is 24px tall — WCAG 2.5.8's minimum, which a 12px line of text
 * does not reach on its own and which a row of crumbs cannot claim the in-sentence exemption for.
 */
export function Breadcrumb({ trail, className }: { trail: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="readout flex flex-wrap items-center gap-x-2 text-rd-xs text-fg-faint">
        {trail.map((crumb, index) => (
          <li
            key={`${crumb.label}-${index}`}
            className={cn(
              "flex items-center gap-2",
              index < trail.length - 1 && "after:text-graphic after:content-['/']",
            )}
          >
            {crumb.href ? (
              <NextLink
                href={crumb.href}
                className="interactive flex h-6 items-center hover:text-fg-secondary"
              >
                {crumb.label}
              </NextLink>
            ) : (
              <span aria-current="page" className="flex h-6 items-center text-fg-secondary">
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
