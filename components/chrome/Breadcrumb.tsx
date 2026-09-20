import NextLink from "next/link";
import { cn } from "@/lib/cn";

export type Crumb = { label: string; href?: string };

/**
 * The trail, in the readout voice: this is chrome stating where you are, not prose.
 *
 * The separator is a `::after` on every item but the last, so it is never in the accessible name
 * and never a tab stop. Each link is 24px tall — WCAG 2.5.8's minimum, which a 12px line of text
 * does not reach on its own and which a row of crumbs cannot claim the in-sentence exemption for.
 *
 * COLOUR. The trail ran at `--fg-faint` with the separator at `--graphic`, and on the eleven
 * routes that carry the `--lux` rim light (§4.4) that put a crumb under the floor:
 * `tools/contrast.mjs` measured #8a8e94 on #112e4a — 4.22:1, against 4.5:1 for text. `--fg-faint`
 * is the tier §2.3 reserves for text DUPLICATED somewhere stronger, which a trail is not, and
 * `--graphic` is 2.79:1 on that ground and is marked NEVER TEXT in `globals.css` for this exact
 * reason. So the labels inherit `.readout`'s own `--fg-caption` (12.94:1 on the page, 9.07:1 on
 * the worst stop of the lux gradient) and the separator drops one rung to `--fg-secondary`
 * (8.77:1 / 6.14:1) — still dimmer than what it divides, and still ink rather than graphic.
 */
export function Breadcrumb({ trail, className }: { trail: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      {/* No `text-*` on the list: `.readout` already resolves to `--fg-caption`, which is both
          the tier this line belongs to and the one that survives a lit ground. */}
      <ol className="readout flex flex-wrap items-center gap-x-2 text-rd-xs">
        {trail.map((crumb, index) => (
          <li
            key={`${crumb.label}-${index}`}
            className={cn(
              "flex items-center gap-2",
              index < trail.length - 1 && "after:text-fg-secondary after:content-['/']",
            )}
          >
            {crumb.href ? (
              <NextLink
                href={crumb.href}
                className="interactive flex h-6 items-center hover:text-fg"
              >
                {crumb.label}
              </NextLink>
            ) : (
              <span aria-current="page" className="flex h-6 items-center text-fg">
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
