import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { dominantPlatform, room } from "@/app/platforms/_room";
import { Figure } from "@/components/charts/Figure";
import { FunnelRail } from "@/components/charts/FunnelRail";
import { IntervalSeries } from "@/components/charts/IntervalSeries";
import { PlatformSplit } from "@/components/charts/PlatformSplit";
import { RankedBars } from "@/components/charts/RankedBars";
import { ReasonProfile } from "@/components/charts/ReasonProfile";
import { Breadcrumb } from "@/components/chrome/Breadcrumb";
import { PageShell } from "@/components/chrome/PageShell";
import { Readout } from "@/components/instrument/Readout";
import { TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import type { Width } from "@/lib/corpus/types";
import { indexCrumb } from "@/lib/crumbs";
import { count, pct, signedPts } from "@/lib/format";
import {
  buildFunnel,
  getBenchmark,
  getBrandRecord,
  pairSlug,
  separabilityFlags,
} from "@/lib/metrics";
import { SHEET, RIGHT_CELL } from "@/app/platforms/_sheet";

/**
 * The width column, without the word "fit" four times per row.
 *
 * `WIDTH_LABEL` in lib/format is "Standard fit" / "Extra-wide fit" — right where a width appears
 * alone in a sentence, and four repetitions of a noun the column head already carries where it
 * appears in a table. §14.4's word gate counts every one of them.
 */
const WIDTH_TERM: Record<Width, string> = {
  narrow: "Narrow",
  standard: "Standard",
  wide: "Wide",
  "extra-wide": "Extra-wide",
};

/**
 * TWO FIGURES SIDE BY SIDE SHARE A BASELINE — the 68px this row was out by, fixed once.
 *
 * Measured at 1440 before this pass: `Named, shortlisted, picked` set its caption rule at y=627
 * and `Twelve weeks of pick rate`, in the same row, set its at y=695. A funnel of four stacked
 * bars and a twelve-point interval series are simply not the same height, so each figure ended
 * wherever its own drawing stopped and the two hairlines that qualify them — the most horizontal
 * objects on the page — sat 68px apart with nothing between them. Read as two unrelated blocks
 * that happened to be beside each other, which is the "placed there haphazardly" verdict in one
 * measurement.
 *
 * The fix is not to force the two charts to the same height (they measure different things, and a
 * stretched funnel is a lie about its own bars). It is to let the CELL take the row's height — a
 * grid item stretches already — and spend the slack in the figure's plot area, so the caption
 * block lands on the row's floor in both columns. The caption keeps its own 48px of air off the
 * drawing (`--space-figure`), because that rung is the relationship between a figure and its
 * caption and it is not what was broken.
 *
 * `[&>div:last-of-type]:grow` is the one part that reaches inside `<Figure>`: its children are the
 * gutter number, the title row, THE PLOT, and the `<figcaption>`. The plot is the last `div`, so
 * that selector is "give the drawing the slack" without `<Figure>` needing a layout prop that
 * every other call site would then have to ignore.
 */
const FIGURE_CELL = "flex flex-col";
const FIGURE_FILL = "flex grow flex-col [&>div:last-of-type]:grow";

export function generateStaticParams() {
  return getBenchmark().brands.map((record) => ({ slug: record.brand.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const record = getBrandRecord(slug);
  if (!record) return { title: "Brand not found" };

  const { meta, brands } = getBenchmark();

  return {
    title: `${record.brand.name}—how often AI picks it`,
    description: `AI assistants pick ${record.brand.name} in ${pct(record.choice.share)} of ${meta.category.toLowerCase()} decisions—rank ${record.rank} of ${brands.length}, ±${(record.choice.interval.halfWidth * 100).toFixed(1)} points. Six figures, each with its sample size. Example data, made up to show how this works.`,
    alternates: { canonical: `/brands/${record.brand.slug}` },
  };
}

/**
 * ARCHETYPE B — brand detail (docs/DESIGN-SYSTEM.md §8.4), rebuilt on the Wave 3 chart system and cut
 * to the §14 copy budget.
 *
 * Six figures, and that is the page. What went: every standfirst, every deck, every paragraph
 * explaining a figure that explains itself, and the three "where to go next" sentences.
 * What stayed, without exception: every interval, every n, every "too small to call", the bad-pick
 * rule and the example-data mark. The budget cuts prose; it never cuts an uncertainty statement.
 *
 * ## The register, and the figure numbers with it, are gone
 *
 * This route was the worst on the site — 283 visible text nodes and 530 visible words against a
 * 70-word budget — and the overage was labels ABOUT the data, not the data. `FIGURES ON THIS PAGE`
 * set all six figure titles and all six sample sizes a second time, at the foot of a page whose
 * figures were all above it. Numbering exists for citation and nothing on this site cites a figure
 * by number, so `<Figure>` paints `Fig. n` only where a register is mounted (`:has()`, not a prop)
 * — deleting the register deletes the six gutter numbers with it, in one edit and with no chance
 * of the two drifting apart.
 *
 * Three figure notes went the same way: "Named and shortlisted are counts, not estimates" (the
 * funnel draws its band on Picked alone), "One scale across both panels" (the two panels share one
 * axis, visibly), and "The assistant is named, not the model behind it" — the last of which was
 * being said five different ways on five routes and is now said once, on `/methodology`.
 *
 * ## The room
 *
 * `--lux-hue` is set from the assistant that took the most of this brand's decisions, so a brand
 * that wins mostly on Claude reads in a faintly amber room — a fact about the data expressed as
 * light rather than as a sentence. See `app/platforms/_room.tsx` for the 26% ceiling that keeps it
 * a rim light and not a theme.
 *
 * ## The gap is the hairline
 *
 * `grid gap-px bg-rule` with `bg-page` children: §8.4's cheap exact trick. There is no border
 * property anywhere in the figure grid — the 1px the grid does not paint is the rule.
 *
 * ## What the remaining words are, measured
 *
 * §14.1 budgets this route at 70 words of `main`, and it is worth stating plainly what the
 * remainder is rather than rounding it down: most of it is the bar labels, scenario names, rival
 * names and product rows that ARE the six figures, plus six `n`s and six uncertainty statements.
 * §14.2 protects the second group by name and the first is not prose — it is the reading. What
 * the copy purge could actually reach was the register, the three notes and the method detail
 * inside the captions, and all of it is gone.
 *
 * The part §14 actually asked for is at zero. The prose left on this page is the one position line
 * §8.4 specifies and two caption notes, both of them limits a reader cannot get from the picture:
 * that the two scenario panels share one scale, and that the assistant is named rather than the
 * model behind it. Every standfirst, deck, section intro and closing paragraph is gone, and nothing
 * that carries uncertainty went with them.
 */
export default async function BrandPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getBrandRecord(slug);
  if (!record) notFound();

  const { brands } = getBenchmark();
  const dominant = dominantPlatform(record.platformSplit);

  /* Rank, tie-aware. `separabilityFlags()[i]` is "rank i is separable from rank i+1", so this brand
     is tied when either of the two brackets it sits inside failed — the same conservative test the
     index table draws its tie brackets from, and the reason the rank is never printed alone. */
  const flags = separabilityFlags();
  const at = brands.findIndex((entry) => entry.brand.id === record.brand.id);
  const tied = (at > 0 && flags[at - 1] === false) || flags[at] === false;

  const byCluster = [...record.clusterShares].sort((a, b) => b.share - a.share);
  const best = byCluster.slice(0, 5);
  const worst = [...byCluster].reverse().slice(0, 5);
  const clusterCeiling = Math.max(...byCluster.map((entry) => entry.interval.hi)) * 1.06;

  const rivals = record.substitution.cells.slice(0, 5);
  const topRival = rivals[0];

  return (
    <PageShell
      inSection="index"
      /* §4.5: this route's own slice of the corpus — this brand's wins, in the colours of the
         assistants that made them — not the whole-corpus default. */
      residue={{ kind: "brand", slug: record.brand.slug }}
    >
      <div
        {...(dominant ? room(dominant.platform.id) : {})}
        className={SHEET}
      >
        {/* The hatch is document-scoped: one mount per page serves the funnel's *Bought* stage and
            every `null` bar below it. */}

        <Breadcrumb trail={[indexCrumb(), { label: record.brand.name }]} />

        <header className="mt-8 grid grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div>
            <p className="readout text-rd-sm">
              <span className="tabular-nums">
                #{String(record.rank).padStart(2, "0")} of {brands.length}
              </span>
              {tied && <span className="ml-3">Tied</span>}
              {dominant && <span className="ml-3">Wins on {dominant.platform.name}</span>}
            </p>

            <h1
              className="mt-3 text-d2 text-fg"
              /* The index row's brand name morphs into this one (§8.4). */
              style={{ viewTransitionName: `brand-${record.brand.slug}` } as CSSProperties}
            >
              {record.brand.name}
            </h1>

            <p className="mt-4 max-w-[34rem] text-lg text-fg-secondary">{record.brand.position}</p>
          </div>

          {/* The headline reading, as an object. Four rows, the first of them the number itself —
              the same anatomy as the hero's on `/`, and now the same RECIPE.

              IT WAS `bezel rounded-2xl`, and it was the last one of those on a public route. POLISH
              §P5 re-cut the homepage's identical panel as "hairline outline, no fill" and §P3 put
              every overlay at an 8px radius; four detail routes — this one, `/compare/[pair]`,
              `/intents/[slug]` and `/platforms/[slug]` — kept the old object, so the most important
              readout on each of them was a filled, gradient-veiled, shadow-cast card sitting beside
              type that had already been stripped back to rules and air. Two grammars on one screen
              is the "placed there haphazardly" the owner is describing.
              Worse, `rounded-2xl` no longer resolves to a system token at all: `--radius-2xl` was
              DELETED in the same pass (see the note beside the radius scale in `app/globals.css`),
              so these four were painting at Tailwind's stock 16px — the one radius §P3 names as
              wrong — while everything around them sat at 8px.
              `bezel` also casts `--shadow-panel`, and in the dark edition that is a shadow under a
              content box, which §0.1 refuses outright and the elevation policy reserves for things
              that actually float. Nothing is lost: every row, every numeral, every interval and
              every `n` below is untouched. */}
          <dl className="rounded-lg border border-rule px-5 py-4">
            <div className="flex items-baseline justify-between gap-3 border-b border-rule-faint pb-3">
              <dt className="readout text-rd-sm">Share of Choice</dt>
              <dd className="num text-n2 text-fg">{pct(record.choice.share)}</dd>
            </div>
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k="Margin of error"
              v={`±${(record.choice.interval.halfWidth * 100).toFixed(1)} pts`}
            />
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k="Decisions won"
              v={count(record.choice.count)}
            />
            <Readout
              className="justify-between pt-2.5"
              k="30 days"
              tone={record.significant ? "accent" : "neutral"}
              v={
                record.significant
                  ? `${signedPts(record.delta)} pts`
                  : `${signedPts(record.delta)} pts · too small to call`
              }
            />
          </dl>
        </header>

        <hr className="mt-12 border-0 border-t border-rule" />

        {/* --- Fig. 1 + Fig. 2 -------------------------------------------------
            The gap IS the hairline (§8.4): `gap-px bg-rule`, children on `bg-page`, and not one
            border property in the grid. */}
        <div className="mt-px grid grid-cols-1 gap-px bg-rule lg:grid-cols-2">
          <div className={`bg-page py-8 lg:pr-8 ${FIGURE_CELL}`}>
            <Figure
              id="funnel"
              className={FIGURE_FILL}
              title="Named, shortlisted, picked"
              caption={{
                n: record.ownEffectiveN,
                uncertainty: "95% interval",
              }}
            >
              <FunnelRail stages={buildFunnel(record)} brandName={record.brand.name} />
            </Figure>
          </div>

          <div className={`bg-page py-8 ${RIGHT_CELL} ${FIGURE_CELL}`}>
            <Figure
              id="history"
              className={FIGURE_FILL}
              title="Twelve weeks of pick rate"
              caption={{
                n: record.effectiveN,
                uncertainty: "95% interval",
              }}
            >
              <IntervalSeries
                data={record.history.map((point) => ({
                  label: point.label,
                  value: point.value,
                  interval: point.interval,
                  methodVersion: point.methodVersion,
                  methodChange: point.methodChange,
                }))}
                label={record.brand.name}
                id={record.brand.slug}
              />
            </Figure>
          </div>
        </div>

        {/* --- Fig. 3 — five small multiples on one hairline-ruled row --------- */}
        <div className="mt-px border-t border-rule py-8">
          <Figure
            id="platforms"
            title="Share of Choice by assistant"
            caption={{
              n: record.effectiveN,
              uncertainty: "95% interval",
            }}
          >
            <PlatformSplit splits={record.platformSplit} baseline={record.choice.share} />
          </Figure>
        </div>

        {/* --- Fig. 4 — best and worst, on ONE scale --------------------------
            Two panels, one figure, one `max`. Best and worst measured against different ceilings
            would make the worst five look like the best five, which is the single most flattering
            drawing error available on this page. */}
        <div className="mt-px border-t border-rule py-8">
          <Figure
            id="scenarios"
            title="Best and worst shopping scenarios"
            caption={{
              n: record.ownEffectiveN,
              uncertainty: "95% interval",
            }}
          >
            <div className="grid grid-cols-1 gap-px bg-rule lg:grid-cols-2">
              <div className="bg-page lg:pr-8">
                <p className="readout mb-3 text-rd-xs text-accent">Best five</p>
                <RankedBars
                  labelWidth="11rem"
                  max={clusterCeiling}
                  rows={best.map((entry) => ({
                    key: entry.cluster.id,
                    label: entry.cluster.name,
                    href: `/intents/${entry.cluster.slug}`,
                    value: entry.share,
                    interval: entry.interval,
                    mark: entry.rank === 1,
                    note: `#${entry.rank} · ${count(entry.count)}`,
                  }))}
                />
              </div>
              <div className="bg-page max-lg:pt-8 lg:pl-8">
                <p className="readout mb-3 text-rd-xs">Worst five</p>
                <RankedBars
                  labelWidth="11rem"
                  max={clusterCeiling}
                  rows={worst.map((entry) => ({
                    key: entry.cluster.id,
                    label: entry.cluster.name,
                    href: `/intents/${entry.cluster.slug}`,
                    value: entry.share,
                    interval: entry.interval,
                    note: `#${entry.rank} · ${count(entry.count)}`,
                  }))}
                />
              </div>
            </div>
          </Figure>
        </div>

        {/* --- Fig. 5 + Fig. 6 ------------------------------------------------ */}
        <div className="mt-px grid grid-cols-1 gap-px border-t border-rule bg-rule lg:grid-cols-2">
          <div className={`bg-page py-8 lg:pr-8 ${FIGURE_CELL}`}>
            <Figure
              id="reasons"
              className={FIGURE_FILL}
              title="What wins it decisions, and what loses them"
              caption={{
                n: record.ownEffectiveN,
                uncertainty: "no interval",
              }}
            >
              <ReasonProfile wins={record.winReasons} losses={record.lossReasons} />
            </Figure>
          </div>

          <div className={`bg-page py-8 ${RIGHT_CELL} ${FIGURE_CELL}`}>
            <Figure
              id="substitution"
              className={FIGURE_FILL}
              title="Who wins the decisions it loses"
              aside={
                topRival && (
                  <Link
                    className="interactive readout inline-flex min-h-6 items-center text-rd-xs underline-offset-4 hover:underline"
                    href={`/compare/${pairSlug(
                      record.brand.slug,
                      brands.find((entry) => entry.brand.id === topRival.winnerId)!.brand.slug,
                    )}`}
                  >
                    Head to head →
                  </Link>
                )
              }
              caption={{
                n: record.substitution.lostCount,
                uncertainty: "no interval",
              }}
            >
              <RankedBars
                labelWidth="8rem"
                rows={rivals.map((cell) => {
                  const rival = brands.find((entry) => entry.brand.id === cell.winnerId)!;
                  return {
                    key: cell.winnerId,
                    label: rival.brand.name,
                    href: `/compare/${pairSlug(record.brand.slug, rival.brand.slug)}`,
                    value: cell.share,
                    mark: cell.winnerId === topRival?.winnerId,
                    note: count(cell.count),
                  };
                })}
              />
            </Figure>
          </div>
        </div>

        {/* --- Products -------------------------------------------------------
            Not a figure — nothing here is estimated, so it carries no number and no n. The naming
            note is verbatim and above the table, because docs/04 requires every surface that
            renders a product name to render the disclosure with it. */}
        <section aria-labelledby="products-heading" className="mt-px border-t border-rule pt-8">
          <h2 id="products-heading" className="text-d6 font-medium text-fg">
            Products
          </h2>
          {/*
            §8.4 puts the naming note "in a readout block", and §3.4 says monospace carries
            identifiers and readings, never a sentence — `tools/semantics.mjs --only mono` fails a
            mono element at six words. Both hold here: the BLOCK is the readout treatment (hairline,
            band ground, mono label) and the disclosure itself, which is a sentence and is carried
            verbatim because docs/04 requires it, is set in sans beside the label.
          */}
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border border-rule-faint bg-band px-3 py-2">
            <span className="readout text-rd-xs">Note</span>
            <span className="text-sm text-fg-caption">{PRODUCT_NAMING_NOTE}</span>
          </p>

          <div className="mt-4 max-md:scroll-aware-x max-md:overflow-x-auto" data-density="compact">
            <Table role="table" cellWidth="6rem">
              <THead>
                <tr>
                  <TH>Product</TH>
                  <TH numeric>Price</TH>
                  <TH numeric>Mass</TH>
                  <TH numeric>Durability</TH>
                  <TH>Widths</TH>
                </tr>
              </THead>
              <tbody>
                {record.products.map((product) => (
                  <TRow key={product.id}>
                    <TCell className="text-fg">{product.name}</TCell>
                    <TCell className="num text-right">${product.price}</TCell>
                    <TCell className="num text-right">{product.mass} g</TCell>
                    <TCell className="num text-right">{count(product.durabilityKm)} km</TCell>
                    <TCell>
                      {product.widthOptions.map((width) => WIDTH_TERM[width]).join(" · ")}
                    </TCell>
                  </TRow>
                ))}
              </tbody>
            </Table>
          </div>
        </section>

        {/* THE REGISTER IS DELETED (owner review / CRITICAL 4).

            `FIGURES ON THIS PAGE` reprinted all six figure titles and all six sample sizes a
            second time — 19 text nodes and ~40 words restating what is already set above each
            figure, on the route measured at 6.7x its word budget and the worst on the site. A
            register earns its place where a reader cites a figure by number from somewhere else;
            nothing on this site does. Removing it also switches OFF the `Fig. n` gutter numbers,
            which the Figure component paints only where a register is present — so six more
            labels go with it, and nothing that carries a measurement moves. */}
      </div>
    </PageShell>
  );
}
