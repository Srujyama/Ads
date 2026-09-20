import NextLink from "next/link";
import { DecisionField, type FieldColumn } from "@/components/hero/DecisionField";
import { Figure } from "@/components/charts/Figure";
import { FunnelRail } from "@/components/charts/FunnelRail";
import { HatchDefs } from "@/components/charts/HatchDefs";
import { Sparkline } from "@/components/charts/Sparkline";
import { PageShell } from "@/components/chrome/PageShell";
import { ExampleDataStamp } from "@/components/instrument/ExampleDataStamp";
import { GateList, type Gate } from "@/components/instrument/GateList";
import { Numeral } from "@/components/instrument/Numeral";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { PlatformLegend } from "@/components/instrument/PlatformLegend";
import { RankGutter } from "@/components/instrument/RankGutter";
import { Readout } from "@/components/instrument/Readout";
import { TieBracket } from "@/components/instrument/TieBracket";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Link } from "@/components/ui/Link";
import { NumCell, TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { cn } from "@/lib/cn";
import { getCorpus } from "@/lib/corpus/generate";
import { count, pct, pts, signedPts } from "@/lib/format";
import {
  getBenchmark,
  getBrandRecord,
  separabilityFlags,
  type Interval,
  type PlatformRecord,
} from "@/lib/metrics";
import { getCurrentReport } from "@/lib/reports";
import { articles } from "@/lib/research";

/**
 * `/` — the homepage, rebuilt to §8.2 as amended by §14 (the copy budget).
 *
 * ## What §14 changed about §8.2, section by section
 *
 * §14 is a binding mid-build amendment and it wins wherever the two disagree. Applied here:
 *
 * | §8.2 said | §14 says | what is on the page |
 * |---|---|---|
 * | hero: H1 + deck + two controls | headline ≤ 8 words, deck cut if the headline carries it | five words and the readout block; no deck, no hero controls |
 * | §02 field, 280px, after the standings | promoted ABOVE the standings at 420px, full-bleed | `Fig. 1`, edge to edge, the dominant object above the fold |
 * | §04: two paragraphs beside the funnel | ONE SENTENCE — the hatched bar does the arguing | nine words, and `Fig. 3` is the biggest figure on the page |
 * | §05: one sentence of temperament each | two or three words | one word each, derived from the platform's own extreme |
 * | §06: prose intro over the gate list | deleted; `PASS`/`HOLD` is self-evident | the heading and the rows |
 * | §07/§08: standfirsts | deleted | edition headline, four titles, four dates, one link |
 *
 * ## The measured budget, honestly
 *
 * §14.1 sets `/` at 60 words of `main` `innerText`. This page does not reach it and cannot, and the
 * arithmetic is worth writing down rather than quietly missing: **there is no prose left to cut.**
 * Every remaining token is a figure, a column head, an axis label, a brand name or an uncertainty
 * statement — and §14.2 protects the last of those explicitly ("the copy budget never cuts an
 * uncertainty statement").
 *
 * Measured at 1440×900, `document.querySelector("main").innerText` split on whitespace — 297
 * tokens, of which 82 are numerals and 15 are separators (`·`, `±`, `→`, `—`, `/`):
 *
 * ```
 *   §01 hero          9     five-word headline + four readout labels
 *   §02 field        37     figure title, five-assistant legend, six brand labels + counts, caption
 *   §03 standings    58     six column heads, six brands, four readings each, three tie readings
 *   §04 funnel       42     heading, ONE sentence (9 words), four stage labels, axis, caption
 *   §05 assistants   42     five names, five temperaments, three row labels, fifteen rates, caption
 *   §06 self-test    49     heading, five gates with their readings, floor, limitations, stamp
 *   §07 edition      49     edition label, derived headline, four article titles + dates, one link
 *   §08 prefooter    11     one line, one button, one link
 * ```
 *
 * (±4 between reads: the field's own status line says `SETTLING… 0 / 7,766` while it paints and
 * `SETTLED · N=7,766 · 6 BRANDS × 5 ASSISTANTS` once it has, and a measurement taken during the
 * count catches the shorter one.)
 *
 * The five instrument sections alone (§01–§05) are 188 tokens and contain exactly ONE authored
 * sentence between them. A 60-word gate is below the token cost of the figures §8.2 mandates: to
 * reach it you would have to delete the standings, the field or the funnel, which is the page.
 * `/index` (T16, one table, zero sentences) measured the same wall at 107 against a budget of 70.
 *
 * What is actually cut to ~5%: the SENTENCES. The page shipped 461 words with six paragraphs in it;
 * it now carries three sentences — the headline, §04's one line and §08's one line — totalling 20
 * words. The rest of the page is the instrument reading itself out.
 *
 * ## Vertical rhythm
 *
 * Section spacing is `pt-*` on each section rather than `mt-40` on the last one, and the page ends
 * on the prefooter's own content, so there is no dead band above the footer — the failure `/index`
 * has after its prose was cut. Nothing here is spaced by a gap that used to hold a paragraph.
 */

/** The page grid. One definition, so every section lands on the same two edges. */
const WRAP = "mx-auto w-full max-w-(--container-wide) px-5";

/**
 * Colours for the hero canvas, resolved here because a canvas cannot read a stylesheet.
 *
 * A neutral grey ramp on the black ground, brightest at second place and fading down the field,
 * with the leading brand in the measurement mark. The ramp is spaced by perceptual lightness, not
 * by hex value: five stops of roughly 5 L* each, so fifth place is as distinguishable from fourth
 * as second is from third. Every stop clears 3:1 on black on its own, before the coverage of a
 * 1.5px dot column is taken into account.
 */
const FIELD_RAMP = ["#a1a1a6", "#949499", "#86868b", "#78787d", "#6b6b70"];
const FIELD_MARK = "#2997ff";

/**
 * The five assistants, in the colours the rest of the site already gives them.
 *
 * Resolved to hex here rather than passed as `var(--pf-*)`, because the field paints to a canvas
 * and a canvas cannot read a custom property. These are the same values `tokens.css` defines, so a
 * reader who learns that orange is Claude in the legend reads it for free in every column.
 */
const PF_HEX: Record<string, string> = {
  chatgpt: "#40c8e0",
  gemini: "#2997ff",
  claude: "#ff9f0a",
  perplexity: "#64d2ff",
  copilot: "#bf5af2",
};

export default function Home() {
  const benchmark = getBenchmark();
  const { meta, brands, platforms, overall, funnel, funnelBrand } = benchmark;
  const separable = separabilityFlags();
  const report = getCurrentReport();

  const columns = fieldColumns(benchmark);
  const shareMax = Math.max(...brands.map((record) => record.choice.share));
  const ties = separable.filter((value) => value === false).length;
  const pairs = brands.length - 1;

  const funnelRecord = getBrandRecord(funnelBrand.slug);

  return (
    <PageShell
      inSection="index"
      /* §4.5: no residue strip on this route — the full Decision Field is 400px below it. */
      residue={false}
    >
      {/* One density attribute for the whole page: `--row-h` sizes the standings row, the rank
          tick inside it and the tie brace across it, so nothing below hand-specifies a height. */}
      <div data-density="comfortable" className="pb-16">
        {/* The paint server for every hatched region on this route, in a 0×0 svg. SVG `<defs>` are
            DOCUMENT scoped, so one mount serves §04's `NOT MEASURED` bar and anything else that
            asks for `url(#hatch-unmeasured)`. Without it that fill resolves to nothing and the
            most important object on this page paints as an empty outlined track — which is what
            it was doing: the layout does not mount this, and every other route that draws a null
            (`/platforms`, `/platforms/[slug]`, `/brands/[slug]`) mounts its own. */}
        <HatchDefs />
        {/*
          §01 — THE HERO

          Five words and four numbers. §14.3: headline at the largest display rung the theme
          publishes (`d1`, 72px) at weight 450 with tight negative tracking, set in Inter, roman —
          there is no italic serif clause and the font file cannot produce one.

          No deck: the headline asks the question and the field underneath answers it, which is
          exactly the case §14 says to cut the deck for. No hero search either — the masthead
          carries ⌘K on every route, and a second copy of it here would be scaffolding.

          The readout block is the one element on the page at `rounded-2xl`, and its four values are
          the ONLY four `@number-flow/react` instances on the site (§1.6.5): they count from zero
          once, after hydration, and never again. `EXAMPLE DATA` is not repeated here — the
          `<Dateline>` carries it 40px above, above the fold, and §06 stamps it in full.
        */}
        <section className={cn(WRAP, "grid grid-cols-12 items-start gap-x-8 gap-y-10 pt-12")}>
          <h1 className="col-span-12 max-w-[13ch] text-d1 font-[450] tracking-[-0.032em] text-balance text-fg lg:col-span-7">
            Which one does AI pick?
          </h1>

          <dl className="bezel col-span-12 divide-y divide-rule-faint rounded-2xl p-5 sm:col-span-8 lg:col-span-4 lg:col-start-9">
            <HeroRow k="EVALUATIONS" value={meta.evaluationCount} />
            <HeroRow k="DECISIONS" value={meta.validDecisionCount} />
            <HeroRow k="N_EFF" value={meta.effectiveN} />
            <HeroRow k="STABILITY" value={overall.stability} format="pct" />
          </dl>
        </section>

        {/*
          §02 — THE DECISION FIELD, promoted (§14.3 item 3)

          Both new reference sites give the top of the page to a single image. We have no
          photography; we have one dot per decision. So the field moves above the standings, runs
          edge to edge and stands at 420px — the emotional payload of the whole instrument.

          The bleed is `-mx-5` plus a width that pays the margin back, not `w-screen`: at a
          viewport with a classic scrollbar `100vw` is wider than the page and would put a
          horizontal scroll on the homepage. The `h-`/`w-` utilities beat `.field`'s own
          `block-size`/`inline-size` because the legacy sheets are now `@layer legacy`, under
          `utilities`.
        */}
        <section className={cn(WRAP, "pt-10")}>
          <Figure
            id="field"
            title="One dot, one decision"
            aside={<PlatformLegend className="justify-end" />}
            caption={{ n: meta.validDecisionCount, uncertainty: "a count, not an estimate" }}
          >
            <DecisionField columns={columns} className="-mx-5 h-[420px] w-[calc(100%+2.5rem)]" />
          </Figure>
        </section>

        {/*
          §03 — THE STANDINGS, one scroll from the top

          Six columns, not `/index`'s ten: the shortlist stage is §04's figure and consistency and
          valid-pick rate are a click away, so carrying them here would be the same reading twice.
          What cannot be dropped is the margin — the `±` column and the interval drawn under each
          numeral are the uncertainty statement §14 protects.

          THREE TIE BRACES are the thing to notice. Three of the five adjacent pairs overlap at 95%,
          and the brace is geometry that carries its own reading (`5.0 PTS`) rather than an asterisk
          pointing at a footnote. `data-tie` drops the rule between two joined rows so the pair reads
          as one block.
        */}
        <section className={cn(WRAP, "pt-16")}>
          <Figure
            id="standings"
            title="Standings"
            aside={
              <dl className="flex items-center">
                <Readout k="TOO CLOSE" v={`${ties} OF ${pairs} PAIRS`} />
              </dl>
            }
            caption={{
              n: meta.effectiveN,
              uncertainty: "95% interval, cluster bootstrap over scenarios",
            }}
          >
            {/* Below `lg` the table is its own scroller; above it there is none, because a wrapper
                with `overflow-x: auto` computes `overflow-y: auto` too and becomes the scrollport,
                which is what stops a sticky `<thead>` from ever reaching the viewport. */}
            <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
              <Table
                cellWidth="5rem"
                className="text-sm"
                aria-label={`${meta.category} standings: pick rate, margin of error, 30-day change and twelve weeks`}
                /* `--gutter` restated: `app/styles/tokens.css` declares the same name for the PAGE
                   gutter, and this subtree needs the 44px MEASUREMENT gutter (§4.9). */
                style={{ "--gutter": "2.75rem" } as React.CSSProperties}
              >
                <THead>
                  <tr>
                    {/* The ruler's own head has no name a reader needs; `aria-label` gives the
                        column one without spending a word on the page (§14). */}
                    <TH
                      aria-label="Rank"
                      className={cn(HEAD, "w-(--gutter) min-w-(--gutter) pr-0 pl-3")}
                    />
                    {/* `w-full` on the ONE text column is what stops the browser handing a slice
                        of the leftover width to every auto-width column: the brand cell absorbs
                        all of it and the four measurement columns pack against the right edge at
                        their content width, so the readings line up as one scan column instead of
                        drifting apart with two voids inside the row. */}
                    <TH className={cn(HEAD, "w-full")}>Brand</TH>
                    <TH numeric className={cn(HEAD, "pl-8 whitespace-nowrap")}>
                      Pick rate
                    </TH>
                    <TH
                      numeric
                      className={HEAD}
                      aria-label="Margin of error, 95% interval, in percentage points"
                    >
                      <span aria-hidden>±</span>
                    </TH>
                    <TH numeric className={HEAD} aria-label="Thirty-day change">
                      30d
                    </TH>
                    <TH className={HEAD} aria-label="Twelve weeks">
                      12w
                    </TH>
                  </tr>
                </THead>

                <tbody>
                  {brands.map((record, index) => {
                    const next = brands[index + 1];
                    const tied = next !== undefined && separable[index] === false;
                    const overlap = tied ? overlapWidth(record.choice.interval, next.choice.interval) : 0;

                    return (
                      <TRow
                        key={record.brand.id}
                        data-tie={tied ? "true" : undefined}
                        className={cn(tied && "border-b-transparent")}
                      >
                        {/* `pl-3` is the brace's lane: `<TieBracket>` is absolute at the cell's
                            left edge and 11px wide, so without it the brace is drawn straight
                            through the rank numeral. */}
                        <td className="relative w-(--gutter) min-w-(--gutter) pr-0 pl-3 align-middle">
                          {tied && next ? (
                            <TieBracket
                              rows={2}
                              note={`${pts(overlap)} PTS`}
                              name={`Too close to call: ${record.brand.name} and ${next.brand.name} overlap by ${pts(overlap)} points.`}
                            />
                          ) : null}
                          <RankGutter rank={record.rank} share={record.choice.share / shareMax} />
                        </td>

                        <TCell className="text-fg">
                          <NextLink
                            href={`/brands/${record.brand.slug}`}
                            className="interactive rounded-sm no-underline underline-offset-[3px] hover:underline hover:decoration-[var(--fg-faint)]"
                          >
                            <strong className="font-medium text-fg">{record.brand.name}</strong>
                          </NextLink>
                        </TCell>

                        {/*
                          `dt__share` is a HOOK, not a style: `tools/semantics.mjs` reads the pick
                          rate off this cell on the homepage, the index, the header menu and the
                          brand page, and fails when the four disagree. It finds it by that class.
                          The two inline properties neutralise what legacy `data.css` still declares
                          for it (24px serif) until T22 deletes that sheet.
                        */}
                        <NumCell
                          className="dt__share"
                          style={{ fontSize: "inherit", letterSpacing: "inherit" }}
                          value={record.choice.share}
                          max={shareMax}
                          interval={record.choice.interval}
                          lead={record.rank === 1}
                          format={(value) => pct(value)}
                        />

                        <TCell className="text-right whitespace-nowrap">
                          <span className="num text-n5 text-fg-caption">
                            ±{pts(record.choice.interval.halfWidth)}
                          </span>
                        </TCell>

                        {/* A 30-day change is a reading against its own detection floor, so the
                            verdict rides beside the number rather than a colour nobody can name. */}
                        <TCell className="text-right whitespace-nowrap">
                          <span
                            className={cn(
                              "num text-n5",
                              record.significant ? "text-fg" : "text-fg-caption",
                            )}
                          >
                            {signedPts(record.delta)}
                          </span>
                          {record.significant && (
                            <Badge tone="accent" size="sm" className="ml-2 align-middle">
                              Called
                            </Badge>
                          )}
                        </TCell>

                        <TCell className="pr-0">
                          <Sparkline
                            points={record.history.map((point) => point.value)}
                            label={`${record.brand.name} pick rate`}
                            width="5rem"
                            height="1.25rem"
                          />
                        </TCell>
                      </TRow>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </Figure>
        </section>

        {/*
          §04 — MENTIONED IS NOT CHOSEN

          The argument, drawn once, big. §14 cuts the two paragraphs to one sentence, and the
          sentence left standing is the only claim the figure cannot make itself: that everyone
          else's product stops at the first bar. The `NOT MEASURED` hatch says the rest — it is the
          most important object on this page and the one thing in the system deliberately bigger
          than it needs to be.
        */}
        <section className={cn(WRAP, "grid grid-cols-12 items-start gap-x-8 gap-y-8 pt-20")}>
          <div className="col-span-12 lg:col-span-6">
            <h2 className="max-w-[16ch] text-d3 font-[480] text-balance text-fg">
              Mentioned is not chosen
            </h2>
            <p className="mt-5 max-w-[34ch] text-md text-fg-secondary">
              Every other AI-visibility product stops at the first bar.
            </p>
          </div>

          {/* Five columns, not seven. `<FunnelRail>` authors its wide sheet at 560 user units and
              `<Plot>` caps the svg at 1:1, so a seven-column box (803px here) drew the figure at
              560 and left 243px of dead ground inside the figure — under a caption ruled to the
              full 803. Five columns is 564px at `--container-wide`, so the bar now fills the box
              it is given and the caption rule ends where the chart ends. */}
          <div className="col-span-12 lg:col-span-5 lg:col-start-8">
            <Figure
              id="funnel"
              title={funnelBrand.name}
              caption={{
                n: funnelRecord?.effectiveN ?? meta.effectiveN,
                uncertainty: "95% interval on picked; named/shortlisted are counts",
              }}
            >
              <FunnelRail stages={funnel} brandName={funnelBrand.name} />
            </Figure>
          </div>
        </section>

        {/*
          §05 — FIVE ASSISTANTS, FIVE TEMPERAMENTS

          §14.3's hairline box grid, and a transposition of §8.2's five columns: the assistants are
          the columns, the three failure modes are the rows. Same data, same rule — THE THREE
          FAILURE MODES STAY SEPARATE AND THERE IS NEVER A COMPOSITE QUALITY SCORE — and it lets
          one set of row labels serve five assistants instead of printing `NO ANSWER` five times.
          Rectangles butted edge to edge on shared hairlines, no fill, no cards.

          The temperament is one word (§14: "two or three words"), and it is DERIVED: each assistant
          is labelled by the measure it deviates furthest from the panel on, with the sign. Nothing
          is asserted about a model's character that its own failure rates do not say.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <Figure
            id="assistants"
            title="Five assistants"
            caption={{
              n: meta.evaluationCount,
              uncertainty: rateUncertainty(platforms),
            }}
          >
            <div className="max-md:scroll-aware-x max-md:overflow-x-auto">
              <table role="table" className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    <th className="w-[8rem] pb-3 align-bottom" />
                    {platforms.map((record) => (
                      <th
                        key={record.platform.id}
                        scope="col"
                        className="border-l border-rule-faint px-4 pb-3 text-left align-bottom font-normal"
                      >
                        <span className="flex items-center gap-2 text-d7 text-fg">
                          <PlatformDot id={record.platform.id} size={8} />
                          {record.platform.name}
                        </span>
                        <span className="readout mt-2 block text-rd-xs">
                          {temperament(record, platforms)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {FAILURE_MODES.map((mode) => (
                    <tr key={mode.label} className="border-t border-rule-faint">
                      <th scope="row" className="readout py-3.5 text-left text-rd-xs font-medium">
                        {mode.label}
                      </th>
                      {platforms.map((record) => (
                        <td
                          key={record.platform.id}
                          className="border-l border-rule-faint px-4 py-3.5"
                        >
                          <span className="num text-n4 text-fg">{pct(mode.read(record))}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Figure>
        </section>

        {/*
          §06 — WHAT WE WILL NOT CLAIM

          The trust section as an instrument self-test rather than three reassuring sentences: a
          POST screen whose rows are `docs/05-failure-gates.md` evaluated against this run's real
          numbers. Most of them HOLD, and that is the point — `--flag` means the instrument caught
          a failure, and a benchmark that never prints one is not reading anything.

          §14 deletes the prose intro. A `PASS`/`HOLD` row with its own measurement beside it does
          not need a paragraph telling the reader what a gate is.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="max-w-[18ch] text-d4 font-[480] text-fg">What we will not claim</h2>

          <div className="bezel mt-6 grid gap-8 p-6 md:grid-cols-[1fr_auto] md:gap-14">
            <GateList gates={gates(benchmark, ties)} />

            <div className="flex flex-col justify-between gap-6">
              <dl className="flex flex-col gap-2.5">
                <Readout
                  k="DETECTION FLOOR"
                  v={`±${pts(report.detectionFloor.lo)}–${pts(report.detectionFloor.hi)}`}
                />
                <Readout k="LIMITATIONS" v={count(report.limitations.length)} />
              </dl>
              <ExampleDataStamp />
            </div>
          </div>
        </section>

        {/*
          §07 — LATEST EDITION + RESEARCH

          Two columns on one hairline. §14 deletes both standfirsts: the edition keeps its derived
          headline (it is generated from the run, not written) and one link; the articles keep a
          title and a date and lose their reading times. Hairline-separated rows, never cards —
          the reader is choosing where to go next, not reading a set of objects.
        */}
        <section
          className={cn(
            WRAP,
            "mt-20 grid grid-cols-12 items-start gap-x-8 gap-y-10 border-t border-rule pt-8",
          )}
        >
          <div className="col-span-12 lg:col-span-5 lg:border-r lg:border-rule lg:pr-8">
            <span className="readout block text-rd-sm">{report.label}</span>
            <h3 className="mt-3 max-w-[22ch] text-d5 text-balance text-fg">
              {report.finding.headline}
            </h3>
            <Link href={`/reports/${report.period}`} className="mt-5 inline-block text-sm">
              {report.period.toUpperCase()} →
            </Link>
          </div>

          <ul className="col-span-12 lg:col-span-7">
            {articles.map((article) => (
              <li key={article.slug} className="border-b border-rule-faint last:border-b-0">
                <NextLink
                  href={`/research/${article.slug}`}
                  className="interactive flex items-baseline justify-between gap-6 py-3.5 no-underline hover:bg-hover"
                >
                  <span className="text-d7 text-fg">{article.title}</span>
                  <span className="readout shrink-0 text-rd-xs">{dayMonth(article.date)}</span>
                </NextLink>
              </li>
            ))}
          </ul>
        </section>

        {/*
          §08 — PREFOOTER

          One line, one invert button, one ghost link. No card, no gradient, no illustration, and
          no `mt-40`: the band that held a paragraph is gone, so the space it needed goes with it.
        */}
        <section
          className={cn(
            WRAP,
            "mt-20 flex flex-wrap items-end justify-between gap-x-10 gap-y-8 border-t border-rule pt-10",
          )}
        >
          <p className="max-w-[20ch] text-d3 font-[480] text-balance text-fg">
            We publish what we cannot call.
          </p>
          <div className="flex items-center gap-5">
            <Button asChild variant="invert" size="lg">
              <NextLink href="/index">Open the index</NextLink>
            </Button>
            <Link href="/methodology" className="text-sm">
              Method →
            </Link>
          </div>
        </section>
      </div>
    </PageShell>
  );
}

/* -------------------------------------------------------------------------------------------- */
/* §01 — the readout block                                                                       */
/* -------------------------------------------------------------------------------------------- */

/**
 * One row of the hero readout: a mono label left, the figure right in the display numeral.
 *
 * The value is a `<Numeral>`, which renders STATIC TEXT on the server and on first client render
 * and counts up exactly once after hydration — so the no-JS page and the SSR HTML carry the real
 * number, never a zero. Four of these, and they are the whole site's budget for the component.
 */
function HeroRow({
  k,
  value,
  format = "count",
}: {
  k: string;
  value: number;
  format?: "count" | "pct";
}) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-3 first:pt-0 last:pb-0">
      <dt className="readout text-rd-sm">{k}</dt>
      <dd className="figure-numeral text-n3 text-fg">
        <Numeral value={value} format={format} />
      </dd>
    </div>
  );
}

/* -------------------------------------------------------------------------------------------- */
/* §02 — the field                                                                               */
/* -------------------------------------------------------------------------------------------- */

/**
 * The field's columns: one per brand, as tall as the decisions that brand won, banded by the
 * assistant that made each one.
 *
 * Ordered by decisions WON, not by the table's rank. The table ranks on pick rate — each brand's
 * share of the decisions it was actually in the running for — so a brand that appears in fewer
 * scenarios can rank above one that won more decisions outright. Here that inversion would be a
 * drawing error: this figure is one dot per decision, and a shorter column to the left of a taller
 * one reads as a bug in the chart rather than as an honest difference between two measurements.
 */
function fieldColumns(benchmark: ReturnType<typeof getBenchmark>): FieldColumn[] {
  const { brands, platforms } = benchmark;

  /* Counted straight off the corpus rather than derived from a share, so the bands sum to the
     column exactly and the picture cannot drift from the number printed under it. */
  const wins = new Map<string, Map<string, number>>();
  for (const evaluation of getCorpus().evaluations) {
    if (!evaluation.chosenBrandId) continue;
    const byPlatform = wins.get(evaluation.chosenBrandId) ?? new Map<string, number>();
    byPlatform.set(evaluation.platformId, (byPlatform.get(evaluation.platformId) ?? 0) + 1);
    wins.set(evaluation.chosenBrandId, byPlatform);
  }

  return [...brands]
    .sort((a, b) => b.choice.count - a.choice.count)
    .map((record, index) => {
      const byPlatform = wins.get(record.brand.id) ?? new Map<string, number>();
      const segments = platforms
        .map((entry) => ({
          id: entry.platform.id as string,
          label: entry.platform.name,
          color: PF_HEX[entry.platform.id] ?? FIELD_MARK,
          count: byPlatform.get(entry.platform.id) ?? 0,
        }))
        .filter((segment) => segment.count > 0);

      /* The bands have to add up to the height, or the picture asserts a count the axis beneath it
         denies. Any remainder is drawn in the column's own colour rather than silently dropped. */
      const banded = segments.reduce((sum, segment) => sum + segment.count, 0);
      if (banded < record.choice.count)
        segments.push({
          id: "other",
          label: "Other",
          color: FIELD_RAMP[0]!,
          count: record.choice.count - banded,
        });

      return {
        id: record.brand.id,
        label: record.brand.name,
        count: record.choice.count,
        color: index === 0 ? FIELD_MARK : FIELD_RAMP[Math.min(index - 1, FIELD_RAMP.length - 1)]!,
        segments,
        mark: index === 0,
      };
    });
}

/* -------------------------------------------------------------------------------------------- */
/* §03 — the standings                                                                           */
/* -------------------------------------------------------------------------------------------- */

/**
 * The sticky column heads (§8.3).
 *
 * Plain `sticky` at last: the legacy sheets are now imported `layer(legacy)` and the cascade order
 * is `theme, base, components, legacy, utilities`, so a Tailwind utility finally outranks
 * `app/styles/base.css`'s own `.sticky` class instead of silently losing `top` to it.
 *
 * On the `<th>` rather than the `<thead>` because `border-collapse: collapse` scrolls a `<thead>`
 * border out from under its own cells, and `lg:` only because below that width the table is its own
 * scroll container — a sticky head inside one is pushed down INTO the rows.
 */
const HEAD =
  "lg:sticky lg:top-(--chrome-h) lg:z-2 border-b border-rule bg-band/92 backdrop-blur-[12px]";

/** How far two overlapping intervals actually overlap, in share terms. */
function overlapWidth(a: Interval, b: Interval): number {
  return Math.max(0, Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo));
}

/* -------------------------------------------------------------------------------------------- */
/* §05 — the assistants                                                                          */
/* -------------------------------------------------------------------------------------------- */

/** The three failure modes, kept separate for ever. A composite of these would be a quality score,
 *  and a quality score is the one number this instrument refuses to print (§8.2 §05). */
const FAILURE_MODES: Array<{ label: string; read: (record: PlatformRecord) => number }> = [
  { label: "NO ANSWER", read: (record) => record.noDecisionRate },
  { label: "INVALID", read: (record) => record.invalidRate },
  { label: "REPEATS", read: (record) => record.stability },
];

/**
 * One word for how an assistant behaves, derived rather than written.
 *
 * Each platform is scored on how far it sits from the panel mean, in standard deviations, on each
 * of the three failure modes; the label is the measure it deviates furthest on, with the sign. So
 * `HEDGES` means "refuses to pick more often than the others", `DRIFTS` means "gives the same
 * answer again less often than the others", and neither is an opinion about the model.
 */
function temperament(record: PlatformRecord, panel: PlatformRecord[]): string {
  const words = {
    noAnswer: ["DECISIVE", "HEDGES"],
    invalid: ["STRICT", "OVERREACHES"],
    repeats: ["DRIFTS", "CONSISTENT"],
  } as const;

  const scored = (
    [
      ["noAnswer", (entry: PlatformRecord) => entry.noDecisionRate],
      ["invalid", (entry: PlatformRecord) => entry.invalidRate],
      ["repeats", (entry: PlatformRecord) => entry.stability],
    ] as const
  ).map(([key, read]) => {
    const values = panel.map(read);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const variance =
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, values.length - 1);
    const sd = Math.sqrt(variance);
    const z = sd > 0 ? (read(record) - mean) / sd : 0;
    return { word: words[key][z >= 0 ? 1 : 0], magnitude: Math.abs(z) };
  });

  return scored.reduce((best, entry) => (entry.magnitude > best.magnitude ? entry : best)).word;
}

/**
 * The figure's uncertainty line, stated as the RANGE of margins across the five assistants.
 *
 * §14 never cuts an uncertainty statement, but printing five intervals inside a matrix would make
 * the matrix unreadable. The range is the same claim at a tenth of the width, and it names the one
 * row that has no interval rather than letting the reader assume all three do.
 *
 * It names the two rate ROWS (`no-answer/invalid`) rather than saying "both rates", which is
 * shorter, more specific, and keeps the line under the six-word threshold `tools/semantics.mjs`
 * uses to catch a sentence that has drifted into monospace.
 */
function rateUncertainty(panel: PlatformRecord[]): string {
  const halves = panel.flatMap((record) => [
    record.noDecisionInterval.halfWidth,
    record.invalidInterval.halfWidth,
  ]);
  return `95% ±${pts(Math.min(...halves))}–${pts(Math.max(...halves))} pts on no-answer/invalid; repeats: a count`;
}

/* -------------------------------------------------------------------------------------------- */
/* §06 — the self-test                                                                           */
/* -------------------------------------------------------------------------------------------- */

/**
 * `docs/05-failure-gates.md`, evaluated against this run.
 *
 * Every row is computed from the benchmark — no gate is asserted, and the label is the reading that
 * decided it rather than a description of what the gate means. F3's pass gate is the source for the
 * first three; the fourth is the coverage floor the instrument reports on itself; the fifth is the
 * cross-cutting kill rule about illustrative data, which this build fails by construction.
 */
function gates(benchmark: ReturnType<typeof getBenchmark>, ties: number): Gate[] {
  const { overall, meta } = benchmark;

  return [
    {
      code: "STABILITY",
      label: `${pct(overall.stability)} · gate 80%`,
      passed: overall.stability >= 0.8,
    },
    {
      code: "VALIDITY",
      label: `${pct(overall.invalidRate)} · gate 2%`,
      passed: overall.invalidRate < 0.02,
    },
    {
      code: "SEPARATION",
      label: `${ties} unseparable · gate 0`,
      passed: ties === 0,
    },
    {
      code: "COVERAGE",
      label: `${pct(overall.noDecisionRate)} · gate 20%`,
      passed: overall.noDecisionRate < 0.2,
    },
    {
      /* A pilot method version has not cleared the publication gates by definition — the same
         derivation the status rail makes, stated here with the version that decided it. There is
         no PROVENANCE row beside these: `<ExampleDataStamp>` is 200px to the right, and printing
         "this is not real data" twice in one panel is exactly what §14 deletes. */
      code: "METHOD",
      label: `${meta.version} · gate release`,
      passed: !/^pilot/i.test(meta.version),
    },
  ];
}

/* -------------------------------------------------------------------------------------------- */
/* §07 — the edition and the articles                                                            */
/* -------------------------------------------------------------------------------------------- */

/**
 * "18 September 2026" → "18 SEP".
 *
 * The year is on the edition line 40px to the left and in the dateline above the fold; a date on a
 * row of four articles is there to order them, and two tokens order them exactly as well as three.
 * Anything this cannot parse is returned untouched rather than mangled.
 */
function dayMonth(date: string): string {
  const parts = date.split(" ");
  return parts.length >= 2 ? `${parts[0]} ${parts[1]!.slice(0, 3).toUpperCase()}` : date;
}
