import NextLink from "next/link";
import { cn } from "@/lib/cn";
import { Wordmark } from "./SiteHeader";

/**
 * The footer. One row.
 *
 * ## THE MEASUREMENT THAT DECIDED THIS
 *
 * isomorphiclabs.com is **65 visible text nodes for the whole page**. This site's chrome alone —
 * 11 in the masthead, 28 down here — was **39**, more than half of Isomorphic's entire document,
 * and it shipped on all 30 routes before the page said a word. Twenty-eight of those nodes were
 * the footer: five columns, four column headings, nineteen links and a tagline.
 *
 * Counted on the rendered page at 1440 (a `TreeWalker` over `<footer>`, text nodes whose parent
 * actually paints), it is **7** now, and the chrome is 18.
 *
 * ## WHAT WAS CUT, AND WHY IT COULD BE
 *
 * A link farm at the foot of every route is a sitemap a reader has to read. The nineteen links
 * were not a second path to anything: the masthead already carries Index, Assistants, Decisions,
 * Method and Research with panels on the two that are deep; `⌘K` indexes every brand, assistant,
 * cluster, pair, edition and article by name (§8.1 — "⌘K is the navigation"); the phone drawer
 * carries the same list; `app/sitemap.ts` is what a crawler reads. So the columns were a third
 * statement of a list stated twice already, in the one place on the page that has to be on 30
 * routes.
 *
 * What is left is what is NOT upstairs and could not be found by typing a word you already know:
 *
 * - **About** — who publishes this. The independence rules live inside it.
 * - **Developers** — the API, which is a destination nobody browses to.
 * - **Source** — a benchmark that publishes its method and its margins and then keeps its code to
 *   itself is asking to be taken on trust for the one part it could simply show.
 *
 * `We count the pick, not the mention.` went too. It is a good sentence and it is the product's
 * whole thesis, which is exactly why it belongs on `/` in display type rather than in 13px grey
 * at the foot of thirty pages — the same finding as the dateline and the status line before it:
 * a true statement repeated on every route is chrome, not information.
 *
 * ## WHAT MAY NEVER BE CUT
 *
 * `EXAMPLE DATA · NOT REAL BRAND PERFORMANCE` stays, and this is the ONE place on the site it is
 * stated (POLISH §P1.5). `lib/api.ts` treats that mark as ethical copy rather than chrome, so it
 * is the one string here no budget may touch. The colophon that used to sit beside it —
 * `PILOT 0.4 · RUN-2026-09-18-A · SEP 18, 2026` — is deleted with the dateline it duplicated, on
 * the owner's third request; the run id is printed by the pages whose subject it is
 * (`/reports/[period]`, `/decisions/[id]`, `/developers`, the badge SVG) and `x-chosen-run-id` is
 * in the OpenAPI document.
 */
const LINKS: Array<[label: string, href: string]> = [
  ["About", "/about"],
  ["Developers", "/developers"],
  ["Source", "https://github.com/Srujyama/Ads"],
];

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("mt-20 border-t border-rule-faint py-6", className)}>
      {/* The same box every route lays out in, so the wordmark down here sits on the same pixel
          as the wordmark in the masthead and as the page's own `h1` (POLISH P0). */}
      <div className="mx-auto max-w-(--container-wide) px-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Wordmark />

          <nav aria-label="Site" className="flex flex-wrap items-center gap-x-5">
            {LINKS.map(([label, href]) =>
              /*
                `next/link` is for routes this app owns. An external URL is not one, and handing it
                to the router makes it prefetch something that does not exist. It says it opens a
                new tab in its accessible name rather than only with an icon.
              */
              href.startsWith("http") ? (
                <a key={label} href={href} target="_blank" rel="noreferrer noopener" className={ROW}>
                  {label} <span aria-hidden>↗</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <NextLink key={label} href={href} className={ROW}>
                  {label}
                </NextLink>
              ),
            )}
          </nav>

          {/* Two ends, and nothing between them: who published this, and the one claim about every
              figure above it. `ml-auto` on the pair so they stay together as the row wraps — the
              disclosure must never end up orphaned on a line of its own reading as a caption. */}
          <p className="readout ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-rd-xs text-fg-faint">
            <span>© 2026 CHOSEN</span>
            <span>EXAMPLE DATA · NOT REAL BRAND PERFORMANCE</span>
          </p>
        </div>
      </div>
    </footer>
  );
}

/** 24px minimum target height, which a 13px line of text does not reach on its own. */
const ROW = "interactive inline-flex h-7 items-center gap-1 text-sm text-fg-secondary hover:text-fg";
