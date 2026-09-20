import type { Metadata } from "next";
import { PageShell } from "@/components/chrome/PageShell";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";
import { count } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { articles } from "@/lib/research";

/**
 * `/research` — the index of the pieces. §14.2: *"§07, §08: standfirsts deleted. Title + date and
 * one link."*
 *
 * It was a lead article in a filled dark band with its standfirst set at `lead`, then three cards
 * carrying title, standfirst and byline — 227 words, of which about 150 were standfirsts printed
 * here and printed again at the top of the piece they belong to. A listing's job is to let someone
 * choose which piece to open; the title does that, and the date orders them.
 *
 * So: four hairline rows, the title at the display rung, the byline and the date as readouts. The
 * pieces themselves keep their prose in full — they are the one route §14 leaves alone.
 *
 * Zero bezels (§8.6). No card, no filled band, no hover lift.
 */

export const metadata: Metadata = {
  title: "Research",
  description: "What we have found so far, with the numbers behind it and what it does not prove.",
};

const WRAP = "mx-auto w-full max-w-(--container-shell) px-5";

export default function ResearchIndex() {
  const { meta } = getBenchmark();

  return (
    <PageShell current="research">
      <div className="pb-20">
        <section className={cn(WRAP, "grid grid-cols-12 items-end gap-x-8 gap-y-8 pt-14")}>
          <h1 className="col-span-12 max-w-[14ch] text-d2 font-medium tracking-[-0.026em] text-balance text-fg lg:col-span-7">
            What we found.
          </h1>

          <dl className="readout col-span-12 divide-y divide-rule-faint border-t border-rule text-rd-sm sm:col-span-8 lg:col-span-4 lg:col-start-9">
            {[
              ["PIECES", String(articles.length)],
              ["N_EFF", count(meta.effectiveN)],
              ["METHOD", meta.version],
            ].map(([term, value]) => (
              <div className="flex items-baseline justify-between gap-4 py-2.5" key={term}>
                <dt className="text-fg-caption">{term}</dt>
                <dd className="text-right tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/*
          The listing. Each row is the link, so the whole row is the target rather than the title,
          and the divider belongs to the row below it — the list has no lid and no floor, the two
          edges that would turn it back into a box.
        */}
        <section className={cn(WRAP, "pt-16")}>
          <ul className="border-t border-rule">
            {articles.map((article) => (
              <li key={article.slug}>
                <Link
                  href={`/research/${article.slug}`}
                  underline="none"
                  className="group grid grid-cols-1 items-baseline gap-x-8 gap-y-2 border-b border-rule-faint py-6 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <span className="max-w-[28ch] text-d5 font-medium text-balance text-fg-secondary group-hover:text-fg">
                    {article.title}
                  </span>
                  <span className="readout text-rd whitespace-nowrap text-fg-caption sm:text-right">
                    {article.date} · {article.readingMinutes} MIN
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
