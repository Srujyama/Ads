import type { Metadata } from "next";
import Link from "next/link";
import { Figure } from "@/components/charts/Figure";
import { HatchDefs } from "@/components/charts/HatchDefs";
import { PageShell } from "@/components/chrome/PageShell";
import { TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { count, signedPts } from "@/lib/format";
import { getBenchmark, getHeadToHead, overlaps, pairSlug } from "@/lib/metrics";
import { DEFAULT_DRAWS } from "@/lib/metrics/bootstrap";
import { SHEET } from "@/app/platforms/_sheet";

export const metadata: Metadata = {
  title: "Head to head—every pair of brands",
  description:
    "Every pair of brands in the CHOSEN running-shoe index: the gap between them, whether that gap is bigger than the margin of error on either, and how often the two were on the same shortlist. Example data.",
  alternates: { canonical: "/compare" },
};

/**
 * `/compare` — fifteen pairs, one table.
 *
 * The column that matters is CALLED. Any two brands have a gap; the question a benchmark is
 * obliged to answer is whether its own sample can support the ordering, and the conservative test
 * — do the two 95% intervals overlap — says no for several of these. Printing the unsettled pairs
 * beside the settled ones, in the same column, is the argument. It needs no sentence.
 *
 * Canonicalised with `pairSlug` exactly as the route is, so this index and the page it links to can
 * never disagree about which URL owns a comparison.
 */
export default function ComparePairsPage() {
  const { meta, brands } = getBenchmark();

  const pairs = brands
    .flatMap((a, index) =>
      brands.slice(index + 1).map((b) => {
        const h2h = getHeadToHead(a.brand.slug, b.brand.slug)!;
        return {
          slug: pairSlug(a.brand.slug, b.brand.slug),
          a,
          b,
          h2h,
          gap: a.choice.share - b.choice.share,
          separable: !overlaps(a.choice.interval, b.choice.interval),
        };
      }),
    )
    .sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap));

  const called = pairs.filter((entry) => entry.separable).length;

  return (
    <PageShell inSection="index" residue={{ kind: "corpus" }}>
      <div className={SHEET}>
        <HatchDefs />

        <h1 className="text-d1 font-[450] text-fg">Every pair</h1>

        <div className="mt-12">
          <Figure
            id="pairs"
            title={`${called} of ${pairs.length} gaps are bigger than the margin of error`}
            caption={{
              n: meta.effectiveN,
              uncertainty: `95% cluster bootstrap per brand, ${DEFAULT_DRAWS} draws`,
              note: "A pair is called only when the two intervals do not overlap. Met counts the decisions where both were on the same shortlist.",
            }}
          >
            <div className="max-md:scroll-aware-x max-md:overflow-x-auto" data-density="compact">
              <Table role="table" cellWidth="5rem">
                <THead>
                  <tr>
                    <TH>Pair</TH>
                    <TH numeric>Gap</TH>
                    <TH>Called</TH>
                    <TH numeric>Met</TH>
                  </tr>
                </THead>
                <tbody>
                  {pairs.map((entry) => (
                    <TRow key={entry.slug}>
                      <TCell>
                        <Link
                          className="interactive inline-flex min-h-6 items-center text-fg underline-offset-4 hover:underline"
                          href={`/compare/${entry.slug}`}
                        >
                          {entry.a.brand.name} vs {entry.b.brand.name}
                        </Link>
                      </TCell>
                      <TCell className="num text-right text-fg">
                        {signedPts(entry.gap)} pts
                      </TCell>
                      <TCell>
                        <span
                          className={
                            entry.separable
                              ? "readout text-rd-xs text-accent"
                              : "readout text-rd-xs"
                          }
                        >
                          {entry.separable ? "Yes" : "Too close"}
                        </span>
                      </TCell>
                      <TCell className="num text-right">{count(entry.h2h.contestedCount)}</TCell>
                    </TRow>
                  ))}
                </tbody>
              </Table>
            </div>
          </Figure>
        </div>
      </div>
    </PageShell>
  );
}
