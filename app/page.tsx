import Link from "next/link";
import {
  BrandSearch,
  DeltaFlag,
  PageShell,
  ProvenanceStamp,
  SectionHead,
  Sparkline,
} from "@/components";
import { DecisionField, type FieldColumn } from "@/components/hero/DecisionField";
import { Band } from "@/components/layout";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, pct } from "@/lib/format";
import { getBenchmark, separabilityFlags } from "@/lib/metrics";

/**
 * Colours for the hero canvas, resolved here because a canvas cannot read a stylesheet.
 *
 * A neutral grey ramp on the black ground, brightest at second place and fading down the field,
 * with the leading brand in the measurement mark. One colour, used for the one thing being
 * measured — the same rule the rest of the site follows.
 *
 * The ramp is spaced by perceptual lightness, not by hex value: five stops of roughly 5 L* each, so
 * fifth place is as distinguishable from fourth as second is from third. It starts on Apple's own
 * #a1a1a6 and descends through the same neutral family.
 *
 * The floor is set by legibility, not by taste, and legibility here is not the hex — it is the ink.
 * A column of 1.5px dots on a 5px pitch only covers about half its own area, so a grey measured at
 * 3:1 on paper reads far weaker than that as a column, and the old bottom stop (#5e5e63, 2.3:1)
 * vanished outright at the two shortest columns. Every stop now clears 3:1 on black on its own
 * before the coverage is taken into account, the bottom one at 3.2:1.
 *
 * The mark is the blue that stays legible on a dark ground, not the filled-control blue: at 4.5:1
 * the fill blue would sit below three of the greys and the leader would stop reading as the leader.
 * It is the only chromatic thing in the figure, which is what keeps it first even where a lighter
 * grey stands next to it.
 */
const FIELD_RAMP = ["#a1a1a6", "#949499", "#86868b", "#78787d", "#6b6b70"];
const FIELD_MARK = "#2997ff";

/**
 * The homepage answers one question: **who is AI picking?**
 *
 * It used to answer nine more. Ten sections, 10.2 screens, and every section after the table
 * restated a page that is already one click away in the masthead — the movers panels (`/movers`),
 * the assistant split (`/platforms`), a sample decision (`/decisions`), the brand-blind experiment
 * (`/dashboard/lab`), the write-ups (`/research`) and the partner pitch (`/partners`). That is not
 * a homepage, it is a table of contents that decided to include the contents, and it cost ten
 * screens to save nobody a click. The funnel that sat under the table is on every brand page and on
 * `/dashboard`, and the table's own "Shortlisted" and "Then picked" columns carry the same idea.
 *
 * So: the hero, the table, and the provenance. Nothing true about the measurement was cut to get
 * there — the intervals, the sample size, the margin of error, the too-close-to-call rows and the
 * example-data mark are all still here, because the uncertainty is the product.
 */
export default function Home() {
  const { meta, brands } = getBenchmark();
  const separable = separabilityFlags();

  /*
   * Ordered by decisions won, not by the table's rank.
   *
   * The table ranks on pick rate, which is each brand's share of the decisions it was actually in
   * the running for — so a brand that appears in fewer scenarios can rank above one that won more
   * decisions outright. Here that inversion would be a drawing error: this figure is one dot per
   * decision, its columns are literally those dots, and a shorter column sitting to the left of a
   * taller one would read as a bug in the chart rather than as the honest difference between two
   * measurements. The column is a count, so the field is sorted on the count, and the axis prints
   * the count under each column so nobody has to guess what the height means.
   */
  const columns: FieldColumn[] = [...brands]
    .sort((a, b) => b.choice.count - a.choice.count)
    .map((record, index) => ({
      id: record.brand.id,
      label: record.brand.name,
      count: record.choice.count,
      color: index === 0 ? FIELD_MARK : FIELD_RAMP[Math.min(index - 1, FIELD_RAMP.length - 1)]!,
      mark: index === 0,
    }));

  return (
    <PageShell inSection="index">
      {/*
        --- Hero --------------------------------------------------------------

        One centred column of type, and then immediately the thing itself.

        This used to be a headline pinned to the left with an empty right half beside it and the
        field a whole section further down, which meant the first screen of the site was type over
        nothing and the one asset nobody else could build was below the fold. The references all
        settle this the same way — restrained centred type, then the crafted object, in the first
        viewport — and the field is the strongest thing this site has. It goes where it can be seen.
      */}
      <section className="hero hero--stage frame">
        <TextReveal
          className="display-1 hero__title"
          lines={[{ text: "What is AI" }, { text: "actually picking?", em: true }]}
        />

        <p className="hero__claim">
          When someone asks an AI assistant what to buy, one product gets picked. We ask that
          question {count(meta.scenarioCount)} ways across {meta.platformCount} assistants and count
          who wins.
        </p>

        <div className="hero__search">
          <BrandSearch
            entries={brands.map((record) => ({
              slug: record.brand.slug,
              name: record.brand.name,
              note: `${pct(record.choice.share)} · #${record.rank}`,
              href: `/brands/${record.brand.slug}`,
            }))}
            label="Look up a brand"
            hint={`Pick rate, 30-day change and platform split for every brand we measure`}
          />
        </div>

        <figure className="hero__figure">
          <DecisionField columns={columns} />
          <figcaption className="field__caption">
            <b>Every dot is one decision.</b> All {count(meta.validDecisionCount)} from this week,
            sorted into a column per brand. Not a drawing of the result: the decisions themselves,
            stacked up and counted. Example data.
          </figcaption>
        </figure>
      </section>

      {/* --- The table -------------------------------------------------------

        The product. Someone who reads only this has the whole idea.
      */}
      <Band width="bleed" surface="dark" id="index" gap={6}>
        <SectionHead
          title={<>Who AI picks</>}
          deck="How often each brand is the one chosen, out of every decision where an assistant committed to a pick."
          note={`${count(meta.evaluationCount)} questions asked · sample size ${count(meta.effectiveN)} · margin of error 2 to 3 points`}
        />

        <table role="table" className="dt dt--roomy">
          <caption className="visually-hidden">
            Pick rate by brand, with margin of error and change over 30 days
          </caption>
          <thead>
            <tr>
              <th scope="col">Brand</th>
              <th scope="col">Pick rate</th>
              <th scope="col">30 days</th>
              <th scope="col">12 weeks</th>
              <th scope="col">Shortlisted</th>
              <th scope="col">Then picked</th>
              <th scope="col">Consistency</th>
            </tr>
          </thead>
          <tbody>
            {brands.map((record, index) => (
              <Row key={record.brand.id}>
                <tr className={separable[index] === false ? "dt__tie" : undefined}>
                  <td>
                    <Link className="dt__link" href={`/brands/${record.brand.slug}`}>
                      <span className="dt__rank">{String(record.rank).padStart(2, "0")}</span>
                      <strong>{record.brand.name}</strong>
                    </Link>
                  </td>
                  <td>
                    <span className="dt__share">{pct(record.choice.share)}</span>
                    <span className="dt__sub">
                      ±{(record.choice.interval.halfWidth * 100).toFixed(1)} points
                    </span>
                  </td>
                  <td>
                    <DeltaFlag
                      value={record.delta}
                      significant={record.significant}
                      halfWidth={record.choice.interval.halfWidth}
                    />
                  </td>
                  <td>
                    <Sparkline
                      points={record.history.map((point) => point.value)}
                      label={`${record.brand.name} pick rate`}
                    />
                  </td>
                  <td className="tnum">{pct(record.consideration.share, 0)}</td>
                  <td className="tnum">{pct(record.conversion, 0)}</td>
                  <td className="tnum">{pct(record.stability, 0)}</td>
                </tr>
                {separable[index] === false && (
                  <tr className="dt__tienote">
                    <td colSpan={7}>
                      <span>
                        {record.brand.name} and {brands[index + 1]!.brand.name} are too close to
                        call. Their margins of error overlap, so the order between them could flip.
                      </span>
                    </td>
                  </tr>
                )}
              </Row>
            ))}
          </tbody>
        </table>

        <div className="row row--between row--wrap">
          <p className="body measure">
            We show you which gaps are too close to call. A ranking that never admits two brands are
            tied is not telling you much.
          </p>
          <Link className="link" href="/index">
            Open the full table →
          </Link>
        </div>
      </Band>

      {/* --- Provenance ------------------------------------------------------

        What the data is, that it is example data, the run and the version. The stamp carries the
        mark and the run; the line beside it carries the two things the stamp does not say — the
        product designations are invented, the brands are not.
      */}
      <Band pad="tight" gap={4}>
        <ProvenanceStamp variant="block" />
        <p className="body body--note">{PRODUCT_NAMING_NOTE} The brands are real.</p>
      </Band>
    </PageShell>
  );
}

/** Fragment helper so a row and its too-close-to-call note stay one list item. */
function Row({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
