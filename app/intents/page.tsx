import type { Metadata } from "next";
import { Figure } from "@/components/charts/Figure";
import { HatchDefs } from "@/components/charts/HatchDefs";
import { IntentGrid } from "@/components/charts/IntentGrid";
import { RankedBars } from "@/components/charts/RankedBars";
import { PageShell } from "@/components/chrome/PageShell";
import { count, pct, pts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { SHEET } from "@/app/platforms/_sheet";

export function generateMetadata(): Metadata {
  const { meta, clusters } = getBenchmark();

  return {
    title: `Shopping scenarios—${clusters.length} of them`,
    description: `The ${meta.category.toLowerCase()} index split into ${clusters.length} shopping scenarios across ${count(meta.scenarioCount)} standard questions. Different requirements, different shortlists, different winners. Example data.`,
    alternates: { canonical: "/intents" },
  };
}

/**
 * `/intents` — the index average, taken apart.
 *
 * Two figures and a heading. The matrix is the argument: one rank per brand is an average over
 * twelve different questions, and the swing figure underneath puts a number on how much that
 * average destroys. §14 deletes the 883 words that used to say the same thing in sentences.
 *
 * No `--lux-hue`: twelve scenarios are not one assistant's room. The scenario pages light
 * themselves from the assistant that answers there most readily, which is a fact about that
 * scenario and not about this list.
 */
export default function IntentsPage() {
  const { meta, brands, clusters } = getBenchmark();

  /* A brand's best scenario against its worst. The distance between them is exactly what the
     headline average hides, so it is the second figure rather than a sentence about the first. */
  const swings = brands
    .map((record) => {
      const shares = clusters.map(
        (entry) => entry.shares.find((share) => share.brand.id === record.brand.id)!.share,
      );
      const high = Math.max(...shares);
      const low = Math.min(...shares);
      return { record, high, low, swing: high - low };
    })
    .sort((a, b) => b.swing - a.swing);

  return (
    <PageShell inSection="index" residue={{ kind: "corpus" }}>
      <div className={SHEET}>
        <HatchDefs />

        <h1 className="text-d1 font-[450] text-fg">{clusters.length} shopping scenarios</h1>

        {/* --- Fig. 1 — the matrix -------------------------------------------- */}
        <div className="mt-12">
          <Figure
            id="matrix"
            title="Pick rate in every scenario"
            caption={{
              n: meta.effectiveN,
              uncertainty: "no interval drawn here; each cell carries one",
              note: "Rows are scenarios, columns are brands; every cell is a link.",
            }}
          >
            <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
              <IntentGrid clusters={clusters} brands={brands.map((entry) => entry.brand)} />
            </div>
          </Figure>
        </div>

        {/* --- Fig. 2 — what the average destroys ----------------------------- */}
        <div className="mt-px border-t border-rule py-8">
          <Figure
            id="swing"
            title="Best scenario against worst"
            caption={{
              n: meta.effectiveN,
              uncertainty: "no interval: a distance between two shares",
            }}
          >
            <RankedBars
              labelWidth="7rem"
              rows={swings.map((entry, rank) => ({
                key: entry.record.brand.id,
                label: entry.record.brand.name,
                href: `/brands/${entry.record.brand.slug}`,
                value: entry.swing,
                mark: rank === 0,
                note: `${pct(entry.low, 0)}–${pct(entry.high, 0)} · index ${pts(entry.record.choice.share)}`,
              }))}
            />
          </Figure>
        </div>
      </div>
    </PageShell>
  );
}
