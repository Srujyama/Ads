import NextLink from "next/link";
import { shortDate } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { cn } from "@/lib/cn";
import { Wordmark } from "./SiteHeader";

/**
 * The footer, under §14's copy budget.
 *
 * It carried three sentences of mission statement and four columns of descriptive link labels —
 * "See the decisions", "What we cannot do yet", "When we will not publish". Every one of those is
 * a sentence doing a signpost's job. The destinations did not change and neither did a single
 * href; the words around them did.
 *
 * What stays in full is the colophon: version, run id and run date, and the example-data
 * statement. Those are the edition, not decoration, and `lib/api.ts` treats the example-data mark
 * as ethical copy rather than chrome.
 */
const COLUMNS: Array<{ title: string; links: Array<[string, string]> }> = [
  {
    title: "Index",
    links: [
      ["Index", "/index"],
      ["Movers", "/movers"],
      ["Compare", "/compare"],
      ["Scenarios", "/intents"],
      ["Assistants", "/platforms"],
    ],
  },
  {
    title: "Evidence",
    links: [
      ["Decisions", "/decisions"],
      ["Method", "/methodology"],
      ["Limits", "/methodology#limitations"],
      ["Gates", "/methodology#gates"],
      ["Badges", "/badges"],
    ],
  },
  {
    title: "Published",
    links: [
      ["Reports", "/reports"],
      ["Research", "/research"],
      ["Dashboard", "/dashboard"],
      ["Developers", "/developers"],
      /* A benchmark that publishes its method and its margins and then keeps its code to itself is
         asking to be taken on trust for the one part it could simply show. */
      ["Source", "https://github.com/Srujyama/Ads"],
    ],
  },
  {
    title: "CHOSEN",
    links: [
      ["About", "/about"],
      ["Independence", "/about#independence"],
      ["Founding study", "/partners"],
      ["Challenge a number", "mailto:challenge@chosen.ai"],
    ],
  },
];

export function SiteFooter({ className }: { className?: string }) {
  const { meta } = getBenchmark();

  return (
    <footer className={cn("mt-20 border-t border-rule-faint pt-10 pb-6", className)}>
      <div className="mx-auto max-w-(--container-wide) px-5">
        {/* `[display:grid]` rather than `grid`: legacy `.grid` in editorial.css is unlayered and
            pins `grid-template-columns: repeat(var(--cols, 2), …)` over any Tailwind column
            utility, so the five columns came out as two. T22 removes that sheet. */}
        <div className="[display:grid] grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Wordmark />
            <p className="mt-3 max-w-[28ch] text-sm text-fg-faint">We count the pick, not the mention.</p>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="readout pb-2 text-rd-xs text-fg-faint">{column.title}</h3>
              <ul className="flex flex-col">
                {column.links.map(([label, href]) => (
                  <li key={label}>
                    {/*
                      `next/link` is for routes this app owns. A mailto: and an external URL are
                      neither, and handing them to the router makes it prefetch something that does
                      not exist. The external one says it opens a new tab in its accessible name
                      rather than only with an icon.
                    */}
                    {href.startsWith("mailto:") ? (
                      <a href={href} className={ROW}>
                        {label}
                      </a>
                    ) : href.startsWith("http") ? (
                      <a href={href} target="_blank" rel="noreferrer noopener" className={ROW}>
                        {label} <span aria-hidden>↗</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <NextLink href={href} className={ROW}>
                        {label}
                      </NextLink>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/*
          Two groups, not three islands. The colophon joins the copyright it belongs with — both are
          "who published this and which run it is" — and the one statement that is a claim about the
          figures above keeps the opposite end to itself.
        */}
        <div className="readout mt-10 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-rule-faint pt-4 text-rd-xs text-fg-faint">
          <span>© 2026 CHOSEN</span>
          <span className="tabular-nums">
            {meta.version} · {meta.runId.toUpperCase()} · {shortDate(meta.runDate)}
          </span>
          <span className="ml-auto">EXAMPLE DATA · NOT REAL BRAND PERFORMANCE</span>
        </div>
      </div>
    </footer>
  );
}

/** 24px minimum target height, which a 13px line of text does not reach on its own. */
const ROW = "interactive flex h-7 items-center gap-1 text-sm text-fg-secondary hover:text-fg";
