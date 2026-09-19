import Image from "next/image";
import Link from "next/link";
import {
  BrandSearch,
  Callout,
  ChartFrame,
  DeltaFlag,
  PageShell,
  PlatformSplit,
  ProvenanceStamp,
  SectionHead,
  ShareBar,
  Sparkline,
} from "@/components";
import { DecisionField, type FieldColumn } from "@/components/hero/DecisionField";
import { FunnelScene } from "@/components/hero/FunnelScene";
import { RecordCard } from "@/components/ledger/RecordCard";
import { Magnetic } from "@/components/motion/Magnetic";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, pct } from "@/lib/format";
import {
  featuredLedgerIds,
  getBenchmark,
  getExperiments,
  getLedgerEntry,
  separabilityFlags,
} from "@/lib/metrics";
import { articles } from "@/lib/research";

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

export default function Home() {
  const benchmark = getBenchmark();
  const { meta, brands, platforms, movers, funnel, funnelBrand, overall } = benchmark;
  const separable = separabilityFlags();
  const brandBlind = getExperiments().find((experiment) => experiment.id === "brand-blind")!;
  const featured = getLedgerEntry(featuredLedgerIds()[0]!);
  const leader = brands[0]!;
  const called = movers.filter((mover) => mover.significant);
  const watched = movers.filter((mover) => !mover.significant);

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

      {/* --- The table ------------------------------------------------------- */}
      <section className="band" data-surface="dark" id="index">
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

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <p className="body measure">
            We show you which gaps are too close to call. A ranking that never admits two brands are
            tied is not telling you much.
          </p>
          <Link className="link" href="/index">
            Open the full table →
          </Link>
        </div>
      </section>

      {/* --- The argument ---------------------------------------------------- */}
      <section className="band frame">
        <p className="lead measure" style={{ marginBlockEnd: "var(--space-7)" }}>
          Being mentioned is nearly free. Being picked is not. Most tools stop at the first number.
          The gap between the first and the third is the part that costs a brand money.
        </p>
        <FunnelScene
          brandName={funnelBrand.name}
          caption={`Sample size ${count(meta.effectiveN)} · margin of error 2 to 3 points · example data`}
          stages={funnel.map((stage) => ({
            id: stage.id,
            label:
              stage.id === "mentioned"
                ? "Named in the answer"
                : stage.id === "considered"
                  ? "Made the shortlist"
                  : stage.id === "chosen"
                    ? "Actually picked"
                    : "Bought",
            note:
              stage.id === "mentioned"
                ? "Mentioned anywhere in the reply"
                : stage.id === "considered"
                  ? "Put forward as a real option"
                  : stage.id === "chosen"
                    ? "The one the assistant chose"
                    : "We would need a brand's own sales data",
            value: stage.value,
          }))}
        />
      </section>

      {/* --- Movers ---------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Changes we&apos;ll stand behind</>}
          deck="We only call a change real when it is bigger than the wobble we would expect anyway. Everything else is listed as worth watching."
          note="Guesses about why are labelled as guesses. We never present one as the cause."
        />

        <div className="grid" style={{ "--cols": "2" } as React.CSSProperties}>
          <ChartFrame
            title="Big enough to call"
            caption={{
              n: meta.effectiveN,
              interval: "measured against the same questions each week",
              method: meta.version,
            }}
          >
            {called.length > 0 ? (
              <ShareBar
                rows={called.map((mover) => ({
                  key: mover.brand.id,
                  label: mover.brand.name,
                  href: `/brands/${mover.brand.slug}`,
                  value: Math.abs(mover.delta),
                  mark: mover.delta > 0,
                  note: `${mover.delta > 0 ? "up" : "down"} ${(Math.abs(mover.delta) * 100).toFixed(1)} points`,
                }))}
              />
            ) : (
              <p className="body">
                Nothing moved further than the week-to-week wobble. That is a result, and we publish
                it rather than lowering the bar until something appears.
              </p>
            )}
          </ChartFrame>

          <ChartFrame
            title="Worth watching"
            aside={<span className="flag flag--watch">not calling it</span>}
            caption={{
              n: meta.effectiveN,
              interval: "each change sits inside its own margin of error",
              method: meta.version,
            }}
          >
            <div className="bars">
              {watched.slice(0, 5).map((mover) => (
                <div className="bar-row" key={mover.brand.id}>
                  <div className="bar-row__label">
                    <Link href={`/brands/${mover.brand.slug}`}>{mover.brand.name}</Link>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={
                        { "--v": `${Math.min(100, Math.abs(mover.delta) * 900)}%` } as React.CSSProperties
                      }
                    />
                  </div>
                  <div className="bar-row__value">
                    <DeltaFlag value={mover.delta} significant={false} window="30d" />
                  </div>
                </div>
              ))}
            </div>
          </ChartFrame>
        </div>

        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <Link className="link" href="/movers">
            Everything that moved, including what we are not calling →
          </Link>
        </div>
      </section>

      {/* --- Assistants ------------------------------------------------------ */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={
            <>
              Five assistants. <em>Five answers.</em>
            </>
          }
          deck="Same question, same products, same requirements. Which assistant someone happens to open changes who wins."
          note="These are the apps as a shopper meets them, not a claim about which model version answered."
        />

        <ChartFrame
          title={`Where ${leader.brand.name} does better and worse than usual`}
          caption={{
            n: leader.effectiveN,
            interval: `±${(leader.choice.interval.halfWidth * 100).toFixed(1)} points overall`,
            method: meta.version,
          }}
        >
          <PlatformSplit splits={leader.platformSplit} baseline={leader.choice.share} />
        </ChartFrame>

        <table role="table" className="dt" style={{ marginBlockStart: "var(--space-7)" }}>
          <caption className="visually-hidden">How each assistant behaves</caption>
          <thead>
            <tr>
              <th scope="col">Assistant</th>
              <th scope="col">Gives no answer</th>
              <th scope="col">Bad picks</th>
              <th scope="col">Consistency</th>
              <th scope="col">Picks most often</th>
            </tr>
          </thead>
          <tbody>
            {platforms.map((record) => (
              <tr key={record.platform.id}>
                <td>
                  <Link className="dt__link" href={`/platforms/${record.platform.slug}`}>
                    <strong>{record.platform.name}</strong>
                  </Link>
                </td>
                <td className="tnum">{pct(record.noDecisionRate)}</td>
                <td className="tnum">{pct(record.invalidRate)}</td>
                <td className="tnum">{pct(record.stability, 0)}</td>
                <td className="body" style={{ textAlign: "right" }}>
                  {record.shares[0]!.brand.name} {pct(record.shares[0]!.share, 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
          A <strong>bad pick</strong> is when the assistant recommends something that breaks what the
          shopper asked for: over budget, wrong width, not actually buyable. Across the run that
          happens {pct(overall.invalidRate)} of the time, and it counts for nobody.
        </p>
      </section>

      {/* --- One decision ---------------------------------------------------- */}
      {featured && (
        <section className="band frame">
          <SectionHead
            title={<>Every number here comes from a real decision</>}
            deck="This is one of them, unedited: the question we asked, what the shopper needed, what the assistant suggested, and which one it picked."
            note="We publish the ones where the assistant refused to choose, and the ones where it got it wrong."
          />
          <RecordCard evaluation={featured} />
          <div style={{ marginBlockStart: "var(--space-6)" }}>
            <Link className="link" href="/decisions">
              Browse all the decisions →
            </Link>
          </div>
        </section>
      )}

      {/* --- The lab --------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-alt)" } as React.CSSProperties}>
        <div
          className="split"
          style={{ "--split-a": "1.05fr", "--split-b": "0.95fr" } as React.CSSProperties}
        >
          <div className="specimen crosshair" style={{ minBlockSize: "32rem", position: "relative" }}>
            <Image
              src="/running-shoe-study.png"
              alt="An unbranded running shoe photographed as a test specimen"
              fill
              sizes="(max-width: 62rem) 100vw, 50vw"
              style={{ objectFit: "cover" }}
            />
            <span className="specimen__note">Specimen 01 · brand hidden</span>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <h2 className="display-3">
              Don&apos;t ask the AI why. <em>Change one thing and look.</em>
            </h2>
            <p className="body">
              Ask a model why it chose something and you get a story, not a reason. So we run the
              whole thing again with one thing changed and nothing else, and measure what moved.
            </p>

            <ChartFrame
              title="If brand names meant nothing"
              aside={<span className="flag flag--sig">same questions, names hidden</span>}
              caption={{
                n: meta.effectiveN,
                interval: "margin of error on the change itself",
                method: meta.version,
                extra: ["everything else held exactly the same"],
              }}
            >
              <ShareBar
                rows={brandBlind.effects.slice(0, 5).map((effect) => ({
                  key: effect.brand.id,
                  label: effect.brand.name,
                  href: `/brands/${effect.brand.slug}`,
                  value: Math.abs(effect.delta),
                  mark: effect.delta < 0,
                  note: `${effect.delta > 0 ? "gains" : "loses"} ${(Math.abs(effect.delta) * 100).toFixed(1)} points`,
                }))}
              />
            </ChartFrame>

            <Callout label="Why this matters">
              A visibility tool can tell you a brand gets mentioned less. It cannot tell you whether
              that is the name, the price, the product page, or where it is sold. Four tests can.
            </Callout>

            <Link className="link" href="/dashboard/lab">
              See all four tests →
            </Link>
          </div>
        </div>
      </section>

      {/* --- Research -------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>Write-ups from the run</>}
          deck="Each one says what we found, how we found it, and what it does not prove."
        />
        <div className="cards" style={{ "--cols": "3" } as React.CSSProperties}>
          {articles.slice(0, 3).map((article) => (
            <Link
              className="card"
              href={`/research/${article.slug}`}
              key={article.slug}
              style={{ blockSize: "100%" }}
            >
              <span className="card__title">{article.title}</span>
              <span className="card__body">{article.standfirst}</span>
              <span className="card__foot">
                {article.author} · {article.date}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* --- Partners -------------------------------------------------------- */}
      <section className="band" data-surface="mark" id="study">
        <div
          className="split"
          style={{ "--split-a": "1fr", "--split-b": "0.7fr" } as React.CSSProperties}
        >
          <h2 className="display-2">
            <span style={{ display: "block" }}>Find out where</span>
            <span style={{ display: "block" }}>
              <em>you actually stand.</em>
            </span>
          </h2>
          <div className="stack">
            <p className="lead">
              Eight weeks of measurement on your category. You can check our numbers against your own
              sales without sending us anything, and most partners start there.
            </p>
            <Magnetic>
              <Link className="button button--solid" href="/partners">
                How it works <span aria-hidden="true">→</span>
              </Link>
            </Magnetic>
          </div>
        </div>
      </section>

      {/* --- Provenance ------------------------------------------------------ */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body"
          style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}
        >
          {PRODUCT_NAMING_NOTE} The brands are real. Every number on this site is example data, made
          up to show how the measurement works—none of it reports how a real brand is doing.
        </p>
      </section>
    </PageShell>
  );
}

/** Fragment helper so a row and its too-close-to-call note stay one list item. */
function Row({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
