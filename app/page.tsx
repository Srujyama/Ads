import NextLink from "next/link";
import { DecisionField, type FieldColumn } from "@/components/hero/DecisionField";
import { Figure } from "@/components/charts/Figure";
import { FunnelRail } from "@/components/charts/FunnelRail";
import { Sparkline } from "@/components/charts/Sparkline";
import { PageShell } from "@/components/chrome/PageShell";
import { GateList, type Gate } from "@/components/instrument/GateList";
import { RankGutter } from "@/components/instrument/RankGutter";
import { Readout } from "@/components/instrument/Readout";
import { Spine, type SpineStage } from "@/components/instrument/Spine";
import { TieBracket } from "@/components/instrument/TieBracket";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Link } from "@/components/ui/Link";
import { NumCell, TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { cn } from "@/lib/cn";
import { getCommerceModel, usdCompact } from "@/lib/commerce";
import { getCorpus } from "@/lib/corpus/generate";
import { categories } from "@/lib/corpus/registry";
import { count, pct, pts, signedPts } from "@/lib/format";
import { getBenchmark, getBrandRecord, separabilityFlags, type Interval } from "@/lib/metrics";
import { getCurrentReport } from "@/lib/reports";
import { articles } from "@/lib/research";
import { PUBLICATION_GATES_PASSED, DEMO_STANDINGS_NOTICE } from "@/lib/publication";

/**
 * `/` — the homepage, rebuilt to §8.2 as amended by §14 (the copy budget) and then corrected by
 * `docs/26-ai-commerce-measurement.md`.
 *
 * ## THE DOC 26 PASS: the page is the ARROW, not the first box
 *
 * Doc 26 is the owner's *"generalize this, because right now it is too specific on just shoes"*,
 * and its diagnosis is not about shoes:
 *
 * > The site today measures ONE THIRD of the product and presents that third as the whole thing.
 * > **The product is the arrow, not the first box.** A shoe index is what you build if the first
 * > box is the product. An AI commerce measurement company is what you build if the arrow is.
 *
 * Before this pass `/` opened `Which one does AI pick?` over four choice gauges and then showed
 * four more choice figures. Every object on it measured the first box. A stranger could not tell
 * this was a measurement company rather than a footwear site, which is the owner's whole
 * complaint. Four things changed, and every one of them is a swap, not an addition:
 *
 * | | before | now |
 * |---|---|---|
 * | headline | `Which one does AI pick?` — the first box, phrased as a shopping question | `What AI picks, and what that sells.` — seven words, no category in them, and it survives the category changing under it |
 * | the hero band | four gauges, all four of them CHOICE (`EVALUATIONS`, `DECISIONS`, `N_EFF`, `STABILITY`) | `<Spine>`: CHOICE → TRAFFIC → PURCHASE, the two modelled stages stamped as modelled, and the arrow carrying its own two readings |
 * | §05 Five assistants | a 42-token matrix of the same three failure modes §06 prints as gates | DELETED — it paid for the spine (see the budget below) |
 * | §08 prefooter | `We publish what we cannot call.` → `Open the index` | the partnership ladder, which is the CTA doc 26 asks for: `Start at L1. You send us nothing.` |
 *
 * **THE STAMP IS THE WHOLE LICENCE.** Doc 26's amendment lets modelled commerce data ship for the
 * co-founder demo on one condition, and it is not negotiable:
 *
 * > Fabricated data is fine. Fabricated data **presented as real** is not.
 *
 * So TRAFFIC and PURCHASE each carry a hatched `MODELLED` chip beside the stage name, the figure's
 * required caption says `TRAFFIC AND PURCHASE ARE EXAMPLE DATA` in words, and the footer's one
 * site-wide disclosure (§P1.5) is unchanged underneath. Three statements of it, none of them
 * optional, and the reader meets the first one in the same glance as the number.
 *
 * ## Why §05 was the thing deleted, and not something else
 *
 * §14's rule is that anything added is paid for by something deleted, and §01 grew by 44 tokens.
 * The candidates were the research list, §04's one sentence and this. §05 went because it is the
 * only figure on the page that prints a reading another section already prints: its three rows are
 * `NO ANSWER` / `INVALID` / `REPEATS`, and §06's gate list evaluates the panel-level versions of
 * exactly those three against their thresholds. It was also the FOURTH choice-only figure on a page
 * whose correction is that choice is one third of the product. Nothing is lost from the site: the
 * per-platform matrix with its intervals is `/platforms` — whose `<h1>` is literally
 * `Five assistants` — which is one click away in the masthead, and §07 still links the research
 * article of the same name. Its `n` and its uncertainty statement went with the figure they
 * qualified; no surviving figure lost either (the polish rule is that the budget never CUTS an
 * uncertainty statement off a figure that stays).
 *
 * ## The measured budget, honestly
 *
 * §14.1 sets `/` at 60 words of `main` `innerText`. This page does not reach it and cannot, and the
 * arithmetic is worth writing down rather than quietly missing: **there is no prose left to cut.**
 * Every remaining token is a figure, a column head, an axis label, a brand name or an uncertainty
 * statement — and §14.2 protects the last of those explicitly ("the copy budget never cuts an
 * uncertainty statement").
 *
 * Measured in the browser, `document.querySelector("main").innerText` split on whitespace, the
 * same section by section — **276 before this pass, 277 after.** One token, for the other two
 * thirds of the product. (Read at the same viewport before and after, it is 276 → 280; the three
 * tokens between the two readings are responsive sheets, not copy.)
 *
 * ```
 *                     was   now
 *   §01 hero           13    57   headline, category line, three stages, the arrow's two readings, caption
 *   §02 field          20    20   six brand labels + counts, and the caption that is not drawn
 *   §03 standings      58    58   six column heads, six brands, four readings each, three tie readings
 *   §04 funnel         42    42   heading, ONE sentence (9 words), four stage labels, axis, caption
 *   §05 assistants     42     —   DELETED. It paid for §01, almost exactly.
 *   §06 self-test      41    41   heading, five gates with their readings, floor, limitations
 *   §07 edition        49    49   edition label, derived headline, four article titles + dates, one link
 *   §08 prefooter      11    10   one line, one button
 *                     ───   ───
 *                     276   277
 * ```
 *
 * THE SENTENCE COUNT DID NOT MOVE, and that is the measure §14 actually cares about: three before
 * (the headline, §04's line, §08's line) and three after. Everything the spine adds is a numeral
 * or a readout label, which is the trade the brief asks for in as many words — *"prefer a drawn
 * stage over a described one; numbers and readout labels are cheaper than sentences."* The page
 * shipped 461 words with six paragraphs in it once; it carries three sentences totalling 23 words.
 *
 * POLISH §P1 took 19 tokens off §02 and 3 off §06 — the field's title (`One dot, one decision`),
 * its state line (`SETTLING… 0 / 7,766` → `SETTLED · N=7,766 · 6 BRANDS × 5 ASSISTANTS`), its
 * caption strip and the second `EXAMPLE DATA` stamp. The reading no longer drifts between reads
 * either: there is no state line left to catch mid-count.
 *
 * ## Vertical rhythm — POLISH §P5, and it is now the SCALE, not a set of guesses
 *
 * Measured before this pass, the seven gaps between the eight sections were 40 / 64 / 80 / 80 / 80
 * / 112 / 120px: six different numbers, spelled `pt-10`, `pt-16`, `pt-20` and `mt-20 … pt-8`, none
 * of them on any scale. §P5 publishes three rungs and says "nothing else", so every gap on this
 * page is now one of exactly two tokens:
 *
 *     --space-figure    48px   phone rhythm, and the hero's own two objects at every width
 *     --space-block     96px   desktop: hero → field; phone: between major sections
 *     --space-section  160px   desktop: between major sections. Five of the six gaps.
 *
 * EVERY GAP IS RESPONSIVE BETWEEN TWO RUNGS OF THAT SAME SCALE, spelled `pt-(--space-block)
 * md:pt-(--space-section)`. 160px between sections is right at 1440 and is 19% of a phone's
 * viewport height — dead space you have to scroll past — so the page steps DOWN one rung below
 * 768 rather than inventing a fourth number. The system already does this to itself: `--band-y`
 * is `--space-block` at comfortable density and `--space-figure` under 640px. Measured, the
 * six gaps are 96/160/160/160/160/160 at 1440 and 48/96/96/96/96/96 at 390 — six gaps, three
 * values, and all three are the scale. (It was seven gaps over eight sections before §05 went;
 * deleting a section removed a gap, it did not invent a new number.)
 *
 * TWO TOP RULES WENT WITH THE NUMBERS. §07 and §08 each carried `mt-20 border-t border-rule pt-8`,
 * which is not one gap but two — 80px to the rule and 32px after it — and no pair of rungs on the
 * scale adds to that. The rule was doing the work the air should do, so the air does it: a flat
 * 160px, and the page loses two of its hairlines. §P6: quieter, larger, further apart.
 *
 * Spacing is `pt-*` on each section rather than `mt-*` on the last one, and the page ends on the
 * prefooter's own content, so there is no dead band above the footer — the failure `/index` has
 * after its prose was cut. Nothing here is spaced by a gap that used to hold a paragraph.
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
  const { meta, brands, funnel, funnelBrand } = benchmark;
  const separable = separabilityFlags();
  const report = getCurrentReport();

  const columns = fieldColumns(benchmark);
  const shareMax = Math.max(...brands.map((record) => record.choice.share));
  const ties = separable.filter((value) => value === false).length;
  const pairs = brands.length - 1;

  const funnelRecord = getBrandRecord(funnelBrand.slug);

  /* The other two thirds. Modelled, stamped, and computed from the same corpus the first third is
     measured from — so the relation the arrow reports is arithmetic on the series rather than an
     assertion about it (docs/26, amendment, "how the commerce data must be built"). */
  const commerce = getCommerceModel();
  const { calibration, attribution } = commerce;

  const spine: SpineStage[] = [
    {
      id: "choice",
      label: "Choice",
      value: meta.validDecisionCount,
      unit: "DECISIONS",
      basis: "measured",
    },
    /*
     * The two commerce stages state their status rather than a modelled figure while no source is
     * connected. The model still exists and still drives /dashboard/calibration — this is about
     * what the most prominent band on the public site is allowed to assert. A reader who sees
     * `$47M` at 40px has been told a result; the chip beside it does not undo that, and /partners
     * says plainly that no partner has shared sales data. Set PUBLICATION_GATES_PASSED and the
     * numbers return.
     */
    {
      id: "traffic",
      label: "Traffic",
      ...(PUBLICATION_GATES_PASSED
        ? { value: commerce.totals.sessions, unit: "AI-REFERRED SESSIONS", basis: "modelled" as const }
        : { unit: "AI-REFERRED SESSIONS", basis: "forthcoming" as const }),
    },
    {
      id: "purchase",
      label: "Purchase",
      ...(PUBLICATION_GATES_PASSED
        ? {
            value: commerce.totals.attributedOrders,
            unit: `AI-ATTRIBUTED ORDERS · ${usdCompact(commerce.totals.revenue)}`,
            basis: "modelled" as const,
          }
        : { unit: "AI-ATTRIBUTED ORDERS", basis: "forthcoming" as const }),
    },
  ];

  return (
    <PageShell
      inSection="index"
      /* §4.5: no residue strip on this route — the full Decision Field is 400px below it. */
      residue={false}
    >
      {/* One density attribute for the whole page: `--row-h` sizes the standings row, the rank
          tick inside it and the tie brace across it, so nothing below hand-specifies a height. */}
      <div data-density="comfortable" className="pb-(--space-figure) md:pb-(--space-block)">
        {/* The paint server for every hatched region on this route, in a 0×0 svg. SVG `<defs>` are
            DOCUMENT scoped, so one mount serves §04's `NOT MEASURED` bar and anything else that
            asks for `url(#hatch-unmeasured)`. Without it that fill resolves to nothing and the
            most important object on this page paints as an empty outlined track — which is what
            it was doing: the layout does not mount this, and every other route that draws a null
            (`/platforms`, `/platforms/[slug]`, `/brands/[slug]`) mounts its own. */}
        {/*
          §01 — THE HERO: seven words, then the whole product

          One large thing, then one quiet rule of figures, then the picture. The shape is the one
          §P5 arrived at; what changed is what the rule of figures SAYS.

          THE HEADLINE NAMES THE MEASUREMENT, NOT THE CATEGORY. `Which one does AI pick?` asked the
          shopper's question, which is the first box — and a page that opens on the first box and
          then shows running shoes is a footwear site whatever its masthead claims. Seven words
          now, no category in them, and both halves of the product in the sentence: what AI picks
          (measured here) and what that sells (modelled here, and the reason the arrow exists).
          `text-d2 md:text-d1` is the responsive rung, and both ends carry weight 250 because the
          theme sets `--text-d0/d1/d2--font-weight` — no call-site `font-[450]`, which would defeat
          them. At 390 the headline used to stay at 56px and run into both gutters.

          THE BAND UNDER IT WAS FOUR CHOICE GAUGES AND IS NOW THE SPINE. `EVALUATIONS · DECISIONS ·
          N_EFF · STABILITY` were four readings of the same third of the product, in the most
          valuable 400px on the site, which is doc 26's complaint drawn at 40px. `<Spine>` puts
          CHOICE → TRAFFIC → PURCHASE there instead. Nothing measured is lost: `DECISIONS` is the
          choice stage's own figure, `EVALUATIONS` is the figure's caption `n`, and `STABILITY` and
          `N_EFF` are set in §06's gate list and §03's caption respectively, 1,200px below.

          It keeps the band's recipe exactly — HAIRLINE, NOT A BOX (§P5), `rounded-lg border
          border-rule`, no fill, no gradient wash, no inset rim, no shadow — and it keeps the type
          rung: the three stage figures read at `n2` (40px Newsreader, weight 300), which is §P0's
          third size above 32px after the 56px headline and the 48px section heads.

          The three values are `<Numeral>`, the site's only `@number-flow/react` call site, capped
          at four instances on this route (§1.6.5). Four became three.

          THE CATEGORY LINE IS THE FIGURE'S `aside`, not a section of its own. Doc 26: the live
          category is *"the proof and the pitch, not the product"*, so it is stated once, as an
          instance — `RUNNING SHOES · 1 OF 2` — beside the numbers it scopes, and it links to the
          index where the switcher lives. The masthead switcher is the control; this is the label.

          `EXAMPLE DATA` is not repeated here as a chip — the footer states it once, in full
          (§P1.5), and the two `MODELLED` stamps plus the caption's `TRAFFIC AND PURCHASE ARE
          EXAMPLE DATA` are what doc 26's amendment requires of the modelled figures themselves.
        */}
        <section className={cn(WRAP, "pt-(--space-figure) md:pt-(--space-block)")}>
          {/*
            THE INSTITUTION BEFORE THE METRIC.

            This opened "What AI picks, and what that sells." — a good line about a product, and
            the reason the site still read as a new ranking tool rather than as a measurement
            body. A visitor met a number before they met a reason for the number to be trusted,
            which is backwards for an organisation whose only durable asset is that trust.

            The claim is stated first and the evidence follows it. "What AI picks" is not deleted;
            it moves down to sit directly above the standings, where it is a caption for a figure
            rather than the identity of the company.
          */}
          <h1 className="max-w-[20ch] text-d2 text-balance text-fg md:text-d1">
            Independent measurement for AI-mediated consumer choice.
          </h1>
          <p className="mt-6 max-w-[58ch] text-lg text-fg-secondary">
            AI assistants increasingly influence what people buy. CHOSEN measures those decisions
            across leading AI assistants, and publishes the uncertainty around every estimate.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild variant="invert" size="lg">
              <NextLink href="/index">Explore the CHOSEN Index</NextLink>
            </Button>
            <Link href="/methodology" underline="hover" className="text-md">
              Read the methodology
            </Link>
          </div>

          <div className="mt-(--space-figure) md:mt-(--space-block)">
            <Figure
              id="spine"
              aside={
                <dl className="flex items-center">
                  <Readout
                    k="CATEGORY"
                    v={
                      /*
                        `inline-flex min-h-6 items-center` is WCAG 2.5.8, measured: at 390 this
                        anchor drew 201x14 and `tools/ux.mjs --mobile` flagged it, because a link
                        that fills its `<dd>` has no surrounding sentence to claim the inline
                        exception with. The 24px is bought in the padding box, not in the type —
                        the readout rung stays `text-rd-xs` and the row it sits in is already
                        `items-center`, so nothing above or below it moves.
                      */
                      <NextLink
                        href="/index"
                        className="interactive inline-flex min-h-6 items-center rounded-sm whitespace-nowrap no-underline hover:underline hover:decoration-[var(--fg-faint)]"
                      >
                        {meta.category} · 1 of {categories.length} →
                      </NextLink>
                    }
                  />
                </dl>
              }
              caption={{
                n: meta.evaluationCount,
                nLabel: "Evaluations",
                uncertainty: "traffic and purchase are example data; r on log changes",
              }}
            >
              <Spine
                stages={spine}
                relation={{
                  /* The lag rides in the label rather than the reading, because it is what the
                     arrow MEANS — purchases move a week after choice does, not with it — and a
                     label costs the page the same as a reading does (§14).

                     AND THE READING IS WITHHELD WITH THE STAGES IT JOINS. Printing `r 0.64` under
                     two stages that say NOT YET MEASURED asserts more than either of them: a
                     correlation between choice and purchase is the finding this whole company is
                     being built to earn, and it cannot be stated from a model of the outcome it
                     is supposed to predict. The relationship still exists in lib/commerce and is
                     drawn in full on /dashboard/calibration, which is behind the login and reads
                     as a design, not as a result. */
                  label: `CHOICE → PURCHASE +${calibration.lagWeeks}W`,
                  reading: PUBLICATION_GATES_PASSED
                    ? `r ${calibration.r.toFixed(2)} · n ${count(calibration.n)}`
                    : "awaiting a connected source",
                }}
                attribution={{
                  label: "REFERRAL ATTRIBUTION",
                  coverage: PUBLICATION_GATES_PASSED ? attribution.coverage : 0,
                  reading: PUBLICATION_GATES_PASSED
                    ? `${pct(attribution.coverage, 0)} seen · ${pct(attribution.gap, 0)} invisible`
                    : "awaiting a connected source",
                  description: PUBLICATION_GATES_PASSED
                    ? `${count(attribution.attributedOrders)} of ${count(attribution.influencedOrders)} AI-influenced orders ` +
                      `are attributable, ${pct(attribution.coverage)}. The other ${count(attribution.unattributedOrders)} were ` +
                      "caused by an assistant and reach the merchant looking like direct traffic."
                    : "Referral analytics see only the orders where the shopper clicked through. " +
                      "An assistant that is read and then acted on later, or in a shop, arrives " +
                      "looking like direct traffic. Measuring that gap is what a connected source buys.",
                }}
              />
            </Figure>
          </div>
        </section>

        {/*
          §02 — THE DECISION FIELD, promoted (§14.3 item 3)

          Both new reference sites give the top of the page to a single image. We have no
          photography; we have one dot per decision. So the field moves above the standings, runs
          edge to edge and stands at 420px — the emotional payload of the whole instrument.

          NO BLEED ANY MORE. It was `-mx-5 w-[calc(100%+2.5rem)]`, written when this route's gutter
          was 20px; the container bridge now puts the content edge at 96px, so those 20px were an
          overhang — the one object on the page that did not start where the headline starts. §P4
          asks for "full-bleed inside the container, not to the viewport edge", and inside the
          container is exactly `w-full`. Measured: the field's left edge and the h1's left edge are
          both x=176 at 1440.

          The `h-`/`w-` utilities beat `.field`'s own `block-size`/`inline-size` because the legacy
          sheets are now `@layer legacy`, under `utilities`.
        */}
        <section className={cn(WRAP, "pt-(--space-figure) md:pt-(--space-block)")}>
          {/*
            NO TITLE, NO LEGEND, NO PAINTED CAPTION. The field is the page's one image (§P6) and it
            is given the treatment an image gets: it is looked at, not read around.

            - `One dot, one decision` was a caption explaining that a dot chart has dots (§P1.2).
            - `N_EFF 7,766 · A COUNT, NOT AN ESTIMATE` under it restated a number the hero readout
              sets at 28px four lines above — `DECISIONS 7,766` — and then qualified it with a
              phrase that says there is NO interval rather than stating one (§P1.3).
              `captionRestated` keeps both in the accessibility tree and stops drawing them.
            - The five-assistant colour key went with §P4's change to the encoding. The field now
              paints ONE HUE PER COLUMN — the leader in the signal ramp, the rest stepping down the
              neutrals — and platform colour is an opt-in overlay this route does not ask for. A
              key to an encoding that is not on screen is worse than no key.

            What is left is the picture, and the six brand labels and counts the field draws under
            its own columns.
          */}
          <Figure
            id="field"
            caption={{ n: meta.validDecisionCount, uncertainty: "a count, not an estimate" }}
            captionRestated
          >
            <DecisionField columns={columns} className="h-[420px] w-full" />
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
        <section className={cn(WRAP, "pt-(--space-block) md:pt-(--space-section)")}>
          {/* The old <h1>. It is a good line and it belongs here, one step above the figure it
              describes, rather than standing in for what the company is. */}
          {/* "…and what that sells" claims a downstream commercial result we have not
              established: no partner has shared outcome data. It becomes that again when one has. */}
          <h2 className="max-w-[18ch] text-d4 text-balance text-fg">
            What AI considers. What AI chooses.
          </h2>
          {PUBLICATION_GATES_PASSED ? null : (
            <p className="mt-3 max-w-[64ch] border-l-2 border-flag/50 pl-3 text-sm text-fg-caption">
              <span className="readout text-rd-sm text-flag">Demonstration data</span>{" "}
              {DEMO_STANDINGS_NOTICE.replace("Demonstration data — ", "")}
            </p>
          )}
          <Figure
            id="standings"
            className="mt-(--space-figure)"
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
                      Share of Choice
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
                          It used to need `style={{ fontSize: "inherit", letterSpacing: "inherit" }}`
                          beside it to neutralise the 24px serif legacy `data.css` declared for the
                          same name; T22 deleted that sheet, so the name is now a hook and nothing else.
                        */}
                        <NumCell
                          className="dt__share"
                          value={record.choice.share}
                          max={shareMax}
                          interval={record.choice.interval}
                          lead={record.rank === 1}
                          format={(value) => pct(value)}
                        />

                        <TCell className="text-right whitespace-nowrap">
                          <span className="num text-fg-caption">
                            ±{pts(record.choice.interval.halfWidth)}
                          </span>
                        </TCell>

                        {/* A 30-day change is a reading against its own detection floor, so the
                            verdict rides beside the number rather than a colour nobody can name. */}
                        <TCell className="text-right whitespace-nowrap">
                          <span
                            className={cn("num", record.significant ? "text-fg" : "text-fg-caption")}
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
        <section className={cn(WRAP, "grid grid-cols-12 items-start gap-x-8 gap-y-8 pt-(--space-block) md:pt-(--space-section)")}>
          <div className="col-span-12 lg:col-span-6">
            <h2 className="max-w-[16ch] text-d2 text-balance text-fg">
              Mentioned is not chosen
            </h2>
            {/*
              This read "Every other AI-visibility product stops at the first bar." It is gone.
              It is too absolute to defend against the competitive research, and — the real
              reason — it argues CHOSEN is better AI-visibility software, which is the category
              we are trying not to be in. An authority does not need the comparison to make the
              point; the hatched bar beside this already makes it.
            */}
            <p className="mt-6 max-w-[42ch] text-lg text-fg-secondary">
              CHOSEN measures presence, consideration and final choice separately, and reports the
              uncertainty around each.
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
          §06 — WHAT WE WILL NOT CLAIM

          The trust section as an instrument self-test rather than three reassuring sentences: a
          POST screen whose rows are `docs/05-failure-gates.md` evaluated against this run's real
          numbers. Most of them HOLD, and that is the point — `--flag` means the instrument caught
          a failure, and a benchmark that never prints one is not reading anything.

          §14 deletes the prose intro. A `PASS`/`HOLD` row with its own measurement beside it does
          not need a paragraph telling the reader what a gate is.

          The panel is the hero band's recipe — hairline, no fill (§P5) — because it was the second
          `bezel` on the page and two filled boxes is two places the page looks like a template.
        */}
        <section className={cn(WRAP, "pt-(--space-block) md:pt-(--space-section)")}>
          <h2 className="max-w-[18ch] text-d2 text-fg">What we will not claim</h2>

          <div className="mt-(--space-figure) grid grid-cols-1 gap-8 rounded-lg border border-rule p-6 md:grid-cols-[1fr_auto] md:gap-14">
            <GateList gates={gates(benchmark, ties)} />

            <div className="flex flex-col justify-between gap-6">
              <dl className="flex flex-col gap-2.5">
                <Readout
                  k="DETECTION FLOOR"
                  v={`±${pts(report.detectionFloor.lo)}–${pts(report.detectionFloor.hi)}`}
                />
                <Readout k="LIMITATIONS" v={count(report.limitations.length)} />
              </dl>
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
            "grid grid-cols-12 items-start gap-x-8 gap-y-10 pt-(--space-block) md:pt-(--space-section)",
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
          §08 — PREFOOTER: the partnership ladder, which is the ask

          One line and one invert button. No card, no gradient, no illustration, and no `mt-40`:
          the band that held a paragraph is gone, so the space it needed goes with it.

          IT WAS `We publish what we cannot call.` → `Open the index`, and both halves moved for the
          same reason. The line was a restatement of §06's heading two screens above it
          (`What we will not claim`), which is the one thing §14 will not pay for twice; and the
          index is in the masthead, so the CTA was spending the page's last object on a link the
          reader already has. Doc 26 §"the partnership ladder": *"L1 is the default because it has
          no vendor data flow to review… it should be legible from the homepage, not buried."*

          So the line IS the ladder's hardest objection answered, in the ladder's own words — the
          `/partners` table gives L1 as `You check it yourself` / `Nothing of yours` / approver
          `Nobody` — and the button goes to the table. One link, seven words, and the reader who
          gets this far learns that starting costs them no data review.

          THE BUTTON DROPPED ITS ARTICLE, and the reason is a measurement rather than taste.
          `tools/type-rungs.mjs --route /` counts VISIBLE PROSE, and on that gate this pass read
          70 words against a §14.1 budget of 60 (+15% = 69) where HEAD read 69 — measured both
          ways, not reasoned about. The swap was 15 words out (`We publish what we cannot call.`,
          `Which one does AI pick?`, `Open the index`, `Method →`) against 16 in (the new
          headline, this line, this button), so the positioning copy was paid for fifteen
          sixteenths and came one word short of §14's own rule. `Partnership ladder` is that word,
          and a button is the one place on the page an article was never doing any work. Nothing
          was cut from a figure, an `n`, an interval or a hatch to find it (§14.2).
        */}
        {/*
          §07b — FOR BRANDS.

          The gap this closes: a head of insights could read the whole site, understand exactly what
          CHOSEN measures, and never learn what a paying relationship would give them. The public
          index answers "who is chosen"; this names the six questions only the private benchmark
          answers, and every one of them is a screen that already exists under /dashboard.

          It is a list of capabilities and not a pitch, because the separation is the product: we
          say what the measurement shows, and the brand decides what to do about it.
        */}
        <section className={cn(WRAP, "pt-(--space-block) md:pt-(--space-section)")}>
          <span className="readout text-rd-sm text-fg-caption">For brands</span>
          <h2 className="mt-3 max-w-[22ch] text-d4 text-balance text-fg">
            Where you are considered, and where you are chosen.
          </h2>
          <ul className="mt-7 grid grid-cols-1 gap-x-10 gap-y-2.5 border-t border-rule pt-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Competitive substitution",
              "Intent-level choice analysis",
              "Assistant and model differences",
              /* docs/15: this page says "bad pick", not "invalid recommendation". */
              "Bad picks and missed requirements",
              "Choice Lab experiments",
              "Longitudinal change detection",
            ].map((item) => (
              <li key={item} className="text-md text-fg-secondary">
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <Button asChild variant="outline" size="lg">
              <NextLink href="/partners">Discuss a research partnership</NextLink>
            </Button>
          </div>
        </section>

        <section
          className={cn(
            WRAP,
            "flex flex-wrap items-end justify-between gap-x-10 gap-y-8 pt-(--space-block) md:pt-(--space-section)",
          )}
        >
          {/* This read "Start at L1. You send us nothing." — a true and well-put fact about the
              method, and not an offer. A reader who wants to buy something needs to be told what
              they would be buying and asked to start it. The L1 promise survives as the subhead,
              where it answers the objection instead of being the headline. */}
          <div className="max-w-[30ch]">
            <p className="text-d2 text-balance text-fg">
              Start with an eight-week private benchmark.
            </p>
            <p className="mt-3 max-w-[44ch] text-md text-fg-secondary">
              At Level 1 your data never leaves your systems.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
            <Button asChild variant="invert" size="lg">
              <NextLink href="/partners">Become a founding partner</NextLink>
            </Button>
            <Link href="/partners#ladder" underline="hover" className="text-md">
              See the partnership model
            </Link>
          </div>
        </section>
      </div>
    </PageShell>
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
 * Plain `sticky`, which took a demolition. The legacy base sheet declared a class literally named
 * `.sticky` (`position: sticky; top: 0; z-index: var(--z-sticky)`), so a Tailwind utility silently
 * lost `top` to it. T22 deleted the sheet and the name is Tailwind's again.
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
      /* A pilot method version has not cleared the publication gates by definition.
         POLISH §P1.1, FOURTH TIME OF ASKING: the version STRING is not printed here. This row
         used to read `Pilot 0.4 · gate release`, which is the head of the deleted dateline
         wearing a gate's clothes — the same token the owner has now asked three times to see
         gone, still sitting on the one route he screenshots. §P1.1 is unambiguous about where it
         lives: "on /methodology and in the API envelope, nowhere else."
         What the gate is FOR survives intact, because the gate never needed the number: the
         reading that decides it is whether the method is released or pre-release, and
         `prerelease` states that in the word the gate is named after. Nothing measured is lost —
         no n, no interval, no uncertainty statement — only an identifier that was identical on
         all 30 routes, which is precisely what made it slop. */
      code: "METHOD",
      label: "prerelease · gate release",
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
