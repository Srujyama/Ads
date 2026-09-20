import type { Metadata } from "next";
import Link from "next/link";
import { Figure } from "@/components/charts/Figure";
import { RankedBars } from "@/components/charts/RankedBars";
import { PageShell } from "@/components/chrome/PageShell";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { Readout } from "@/components/instrument/Readout";
import { pct } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { BASIS_LABEL, basisValue, temperaments } from "./_temperament";
import { SHEET } from "./_sheet";

export const metadata: Metadata = {
  title: "Five AI assistants, measured side by side",
  description:
    "How often each assistant gives no answer, how often its pick breaks something the shopper asked for, and how often it gives the same answer twice. The assistant is named, not the model behind it. Example data.",
  alternates: { canonical: "/platforms" },
};

/**
 * `/platforms` — the five assistants, at the §14 budget.
 *
 * 786 words became a display heading, five hairline boxes and one figure. The page used to explain
 * what a decision function weighs, what "evidence" means, and which direction each of three rates
 * runs, in prose, above figures that say all three. §14.2 deletes every one of those paragraphs:
 * the filter explains itself, and so does a bar.
 *
 * The temperament line is the one place the cut had to be designed rather than performed. "One
 * sentence of temperament" → two words, and two words of opinion would have been worse than the
 * sentence. So the words are derived from the panel (`_temperament.ts`) and the number they were
 * read off is printed beside them.
 *
 * No `--lux-hue` here, deliberately: this route is about all five assistants and lighting it from
 * one of them would be a claim the page does not make. The five rooms start at `/platforms/[slug]`.
 */
export default function PlatformsPage() {
  const { platforms } = getBenchmark();
  const tags = temperaments(platforms);

  /* One ceiling per panel, not one across all three: the three rates live on different scales, and
     a shared axis would flatten the bad-pick rate into invisibility beside the no-answer rate. */
  const ceiling = (values: number[]) => Math.max(...values) * 1.15;

  return (
    <PageShell current="platforms" residue={{ kind: "corpus" }}>
      <div className={SHEET}>

        <h1 className="text-d1 text-fg">Five assistants</h1>

        {/* The hairline box grid (§14.3): 1px-outlined rectangles butted edge to edge, drawn by the
            gap and not by a border. One box per assistant, each a link into its own room. */}
        <div className="mt-10 grid grid-cols-1 gap-px border-y border-rule bg-rule sm:grid-cols-2 lg:grid-cols-5">
          {platforms.map((record) => {
            const tag = tags.get(record.platform.id)!;
            const leader = record.shares[0]!;

            return (
              <Link
                key={record.platform.id}
                href={`/platforms/${record.platform.slug}`}
                className="interactive group flex flex-col gap-3 bg-page p-5 hover:bg-hover"
              >
                <span className="flex items-center gap-2">
                  <PlatformDot id={record.platform.id} size={8} />
                  <span className="text-d6 font-medium text-fg">{record.platform.name}</span>
                </span>

                <span className="readout text-rd-sm text-accent">{tag.term}</span>

                <dl className="mt-auto">
                  <Readout
                    className="justify-between border-t border-rule-faint pt-2"
                    k={BASIS_LABEL[tag.basis]}
                    v={pct(basisValue(record, tag.basis))}
                  />
                  <Readout
                    className="justify-between border-t border-rule-faint pt-2"
                    k="Picks"
                    v={`${leader.brand.name} ${pct(leader.share)}`}
                  />
                </dl>
              </Link>
            );
          })}
        </div>

        {/* --- Fig. 1 — the three ways an assistant can fail a shopper ---------
            One figure, three panels, because it is one idea: what the assistant does instead of
            answering the question well. Three captions for three bars of the same run would have
            cost thirty words to say the same sentence three times. */}
        <div className="mt-12">
          <Figure
            id="rates"
            title="Where each assistant fails"
            caption={{
              n: getBenchmark().meta.effectiveN,
              uncertainty: "95% interval",
              /* The first clause is an uncertainty statement and stays (rule 6). The second —
                 "The assistant is named, not the model behind it" — was the same sentence said
                 five different ways on five routes; `/methodology` keeps the one. */
              note: "Consistency is a count over repeated cells and carries no interval.",
            }}
          >
            <div className="grid grid-cols-1 gap-px bg-rule lg:grid-cols-3">
              <section className="bg-page lg:pr-6">
                <p className="readout mb-3 text-rd-xs">No answer ↓ better</p>
                <RankedBars
                  labelWidth="6rem"
                  max={ceiling(platforms.map((record) => record.noDecisionInterval.hi))}
                  rows={platforms.map((record) => ({
                    key: record.platform.id,
                    label: record.platform.name,
                    href: `/platforms/${record.platform.slug}`,
                    value: record.noDecisionRate,
                    interval: record.noDecisionInterval,
                  }))}
                />
              </section>

              <section className="bg-page max-lg:pt-8 lg:px-6">
                <p className="readout mb-3 text-rd-xs">Bad picks ↓ better</p>
                <RankedBars
                  labelWidth="6rem"
                  max={ceiling(platforms.map((record) => record.invalidInterval.hi))}
                  rows={platforms.map((record) => ({
                    key: record.platform.id,
                    label: record.platform.name,
                    href: `/platforms/${record.platform.slug}`,
                    value: record.invalidRate,
                    interval: record.invalidInterval,
                  }))}
                />
              </section>

              <section className="bg-page max-lg:pt-8 lg:pl-6">
                <p className="readout mb-3 text-rd-xs">Same answer again ↑ better</p>
                <RankedBars
                  labelWidth="6rem"
                  max={1}
                  rows={platforms.map((record) => ({
                    key: record.platform.id,
                    label: record.platform.name,
                    href: `/platforms/${record.platform.slug}`,
                    value: record.stability,
                  }))}
                />
              </section>
            </div>
          </Figure>
        </div>
      </div>
    </PageShell>
  );
}
