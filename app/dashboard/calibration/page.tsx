import { CalibrationPlot } from "@/components/charts/CalibrationPlot";
import { Panel } from "@/components/dashboard/Panel";
import { Button } from "@/components/ui/Button";
import { NumCell, Table, TCaption, TCell, TH, THead, TRow } from "@/components/ui/Table";
import { ExampleDataStamp } from "@/components/instrument/ExampleDataStamp";
import { Readout } from "@/components/instrument/Readout";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { count, pct, pts } from "@/lib/format";
import { getAccountCommerce, getCommerceModel, usdCompact } from "@/lib/commerce";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

/**
 * Outcome calibration — the page the whole company is pointed at
 * (`docs/26-ai-commerce-measurement.md`).
 *
 * The product is `CHOICE → TRAFFIC → PURCHASE` and **it is the arrow, not the first box**. Every
 * other route on this site measures the first box. This one is where the arrow is drawn, and the
 * question doc 26 says the business exists to answer is the page's own `h1`:
 *
 * > When CHOSEN sees a brand gain Share of Choice on a platform, does that brand subsequently
 * > gain actual sales originated on that platform?
 *
 * ## This page used to answer "we cannot tell yet". Now it answers.
 *
 * The previous build was the honest empty state: `NO SIGNAL · 0 CONNECTED SOURCES`, a hatched
 * commerce lane, three hatched columns, an empty correlation slot. Doc 26's amendment supersedes
 * it — the owner needs something to show co-founders, `lib/commerce` models traffic and purchase
 * deterministically from the measured choice corpus, and those figures ship. The condition they
 * ship under is the one the rest of the site already runs on:
 *
 * > **Fabricated data is fine. Fabricated data presented as real is not.**
 *
 * So nothing here is dressed up as observation. `EXAMPLE DATA` is stamped beside the `h1`; the
 * shell's method line says traffic and purchase are modelled from choice; the figure draws the
 * modelled lane on the `url(#hatch-unmeasured)` ground with `EXAMPLE DATA · MODELLED` over it; the
 * table's four modelled columns sit under one group head carrying the same two words; and the
 * three connection routes are still here, because a modelled number is an argument for connecting
 * a source, not a substitute for one.
 *
 * ## The correlation is arithmetic, not a decoration
 *
 * `lib/commerce` computes Pearson's r on the week-over-week LOG CHANGE in Share of Choice against
 * the log change in AI-attributed orders one week later, pooled over platform-weeks. Nothing on
 * this page hardcodes a coefficient: `r`, `R²`, `n`, the lag and the per-platform column are all
 * read off `Calibration`, and the lag profile prints all four lags the model tested so a reader
 * can see that the relationship PEAKS one week after the choice move rather than before it. That
 * ordering is the only thing in the figure that points in a causal direction, and it is still not
 * a causal claim — which is what the confounder panel is for.
 *
 * Two r's appear, and they are different numbers on purpose: this account's own series (n = 50
 * platform-weeks) and the whole panel's (n = 300). Ten paired weeks put a standard error near 0.3
 * on an r, so the brand figure is a reading and the panel figure is the estimate. Both are
 * labelled with their n.
 *
 * ## The precision rule (doc 26, "A precision rule the site must state, not blur")
 *
 * Commerce is observed at PLATFORM resolution: a merchant's order record says `ChatGPT`, never
 * which version answered. Our own evaluations are recorded at the surface we control — the app and
 * the mode we called. So the two series join at the platform and nowhere below it, and the table
 * says so where — and only where — both resolutions appear.
 *
 * It is deliberately NOT phrased as a model-version claim. Doc 26 writes it as "choice is reported
 * per model version"; `/methodology` publishes the opposite as a published limit ("One app, one
 * mode — never a model version") and `lib/corpus/platforms.ts:12` says `modelSnapshot` is an
 * observed surface label rather than a claim about which weights answered. Wording that outran the
 * corpus here would cost the benchmark exactly the standing doc 26 is worried about, so what this
 * page states is the half that is true at both ends: the join happens at the platform.
 *
 * ## The copy budget
 *
 * §14: a sentence must earn its place against a number, and anything added is paid for by
 * something deleted. What arrived: the modelled figures, the lag profile and the two-resolution
 * sentence. What paid for it: the `NO SIGNAL` badge, `0 SOURCES CONNECTED`, the `From a partner ·
 * 0 connected` group head, three hatched columns of em dashes, and the `WOULD REPORT / WOULD NOT`
 * pair at the foot — of which only the second half was a limit, and it survives as the last row of
 * the confounder panel. The confounders themselves carry `data-uncertainty`, the marker
 * `tools/type-rungs.mjs` reads to honour §14.2's promise that the budget never cuts an uncertainty
 * statement.
 */

/** The three routes in, cheapest first. The ladder itself lives on `/partners`. */
const ROUTES = [
  {
    level: "01",
    title: "You run it, we never see it",
    moves: "Nothing · a signed answer, not data",
  },
  {
    level: "02",
    title: "Totals only",
    moves: "Channel, category, week · no customer, no order line",
  },
  {
    level: "03",
    title: "A read-only view you control",
    moves: "Columns in a view your team wrote",
  },
];

/**
 * Why the correlation above is still not a causal claim.
 *
 * Every one of these moves both series at once, which is what a confounder IS — and naming them is
 * the difference between a calibration model and a chart with two lines on it. The right-hand
 * readout says what each one does to the reading, so no two rows say the same thing.
 */
const CONFOUNDERS = [
  { title: "A new product launch", effect: "LIFTS CHOICE AND SALES TOGETHER" },
  { title: "Advertising", effect: "LIFTS SALES WITHOUT A PICK" },
  { title: "Seasonality", effect: "LIFTS BOTH, EVERY YEAR" },
  { title: "A price change", effect: "MOVES PICKS AND ORDERS AT ONCE" },
  { title: "Assistant traffic growth", effect: "LIFTS SALES AT EVERY BRAND" },
];

/** `+0.64` / `−0.11`. Two digits: an r estimated on fifty points has no third one. */
const rFormat = (value: number) =>
  `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}`;

/**
 * `SAME WEEK`, `+1 WEEK`. The lag profile's row label, and it is a readout rather than a sentence:
 * this is an axis, the same machine voice the tick labels beside it are set in, and §14 does not
 * spend four of a fifty-word budget saying "week" four times.
 */
const lagLabel = (lag: number) => (lag === 0 ? "SAME WEEK" : `+${lag} WEEK${lag === 1 ? "" : "S"}`);

export default function DashboardCalibration() {
  const { brands } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const commerce = getAccountCommerce();
  const panel = getCommerceModel();

  /* The strip's ruler: the category leader's share. A track scaled to 1.0 puts a 6.5% reading in
     the first 6% of its own gauge and squeezes the 95% interval under it to a few pixels — the
     one thing on this screen that must stay legible (§4.8). */
  const leaderShare = brands[0]!.choice.share;

  /* The two lanes, zipped ONCE, from one object. `commerce.series[i].choiceShare` IS
     `record.history[i].value` — the model reads the published series rather than reproducing it —
     so the interval comes from the measured record and everything else from the model. */
  const joined = commerce.series.map((point, index) => ({
    label: point.label,
    choice: point.choiceShare,
    interval: record.history[index]?.interval ?? { lo: point.choiceShare, hi: point.choiceShare },
    attributed: point.attributedOrders,
    influenced: point.influencedOrders,
  }));

  const calibration = commerce.calibration;
  const lagPeak = Math.max(...calibration.byLag.map((entry) => Math.abs(entry.r))) || 1;

  /* Ordered by the column the reader is asking about: who picks us most. */
  const platforms = [...commerce.platforms].sort((a, b) => b.choiceShare - a.choiceShare);
  const max = (pick: (platform: (typeof platforms)[number]) => number) =>
    Math.max(...platforms.map(pick));
  const choiceMax = max((platform) => platform.choiceShare);
  const trafficMax = max((platform) => platform.sessionShare);
  const purchaseMax = max((platform) => platform.orderShare);
  const conversionMax = max((platform) => platform.conversion);
  const rMax = max((platform) => Math.abs(platform.correlation));
  const strongest = platforms[0]!.platformId;

  return (
    <DashboardShell
      current="calibration"
      title="Do picks turn into sales"
      action={<ExampleDataStamp size="xs" />}
      note={`CHOICE MEASURED · TRAFFIC AND PURCHASE MODELLED · ${commerce.window.weeks} WEEKS TO SEP 18 · JOINED PER ASSISTANT, NEVER PER VERSION`}
    >
      {/* The spine in five readings: what we win, what it sends, what it earns, how tightly the
          first predicts the third, and how much of it a merchant's own analytics can see. The
          accent is on the one cell that is a measurement (§2.6 rule 2). */}
      <MetricStrip
        cells={[
          {
            label: "Share of Choice",
            value: record.choice.share,
            interval: record.choice.interval,
            scale: leaderShare,
            lead: true,
          },
          { label: "Sessions · modelled", figure: count(commerce.totals.sessions) },
          { label: "Revenue · modelled", figure: usdCompact(commerce.totals.revenue) },
          { label: "Choice → purchase", figure: rFormat(calibration.r) },
          { label: "Seen by referral", figure: pct(commerce.attribution.coverage, 0) },
        ]}
      />

      {/* --- The join, drawn ------------------------------------------------- */}
      <Panel
        title="The join"
        meta={`N_EFF ${count(record.effectiveN)} · ±${pts(record.choice.interval.halfWidth)} PTS 95% ON CHOICE · ORDERS MODELLED FROM IT`}
      >
        <CalibrationPlot
          series={joined}
          subject={commerce.brandName}
          choice={{
            label: `SHARE OF CHOICE · ${commerce.brandName.toUpperCase()} · WEEKLY`,
            compact: "SHARE OF CHOICE",
            mark: "MEASURED",
          }}
          purchase={{
            label: "AI-ATTRIBUTED ORDERS · DASHED: CAUSED, INCLUDING UNATTRIBUTED",
            compact: "ORDERS · MODELLED",
            mark: "EXAMPLE DATA · MODELLED",
            markCompact: "EXAMPLE DATA",
          }}
        />

        {/* THE NUMBER THIS PAGE EXISTS TO PRINT, and every figure in it is read off
            `Calibration` rather than written here. */}
        <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-md border border-rule-faint sm:grid-cols-4">
          {[
            /* Each r carries its own n in its own cell — this account's reading beside the panel
               estimate, which is the figure with enough behind it to print as a claim. Four cells,
               not five: `Assistant-weeks 50` as its own column wrapped its label onto two lines and
               took the row out of alignment with the three beside it. */
            /* No `· N 50` here: at a quarter of the row the label plus the n wrapped onto a
               second line, and this account's n is printed 30px below on the lag row that IS this
               reading (`+1 WEEK · +0.67 · N 50`). The panel cell keeps its n because it has no
               such row under it. */
            { k: "Correlation", v: rFormat(calibration.r) },
            { k: "R²", v: calibration.rSquared.toFixed(2) },
            { k: "Lag", v: `${calibration.lagWeeks} WEEK` },
            { k: "Panel", v: `${rFormat(panel.calibration.r)} · N ${count(panel.calibration.n)}` },
          ].map((cell) => (
            <Readout
              key={cell.k}
              k={cell.k}
              v={cell.v}
              className="border-r border-b border-rule-faint px-3 py-2 last:border-r-0 sm:border-b-0"
            />
          ))}
        </dl>

        {/* THE DIRECTION, and the only evidence on this page that has one: the relationship is
            strongest one week AFTER the choice moves, not in the same week and not before it. The
            lag is found by the model, not asserted — so if the shape ever changes, this panel
            moves rather than quietly lying. */}
        <p className="readout mt-5 text-rd">
          WHERE IT PEAKS · CHOICE MOVES FIRST · N IS PAIRED ASSISTANT-WEEKS
        </p>
        <ul className="mt-2">
          {calibration.byLag.map((entry) => {
            const lead = entry.lagWeeks === calibration.lagWeeks;
            return (
              <li
                key={entry.lagWeeks}
                className="flex items-center gap-3 border-b border-rule-faint py-1.5 last:border-b-0"
              >
                <span className="readout w-24 shrink-0 text-rd">{lagLabel(entry.lagWeeks)}</span>
                <span aria-hidden className="relative h-[2px] w-40 shrink-0 bg-rule">
                  <span
                    data-lead={lead}
                    className="absolute inset-y-0 left-0 bg-graphic-faint data-[lead=true]:bg-accent"
                    style={{ width: `${(Math.abs(entry.r) / lagPeak) * 100}%` }}
                  />
                </span>
                <span
                  className={`num text-n4 ${lead ? "text-accent" : "text-fg-caption"}`}
                >
                  {rFormat(entry.r)}
                </span>
                <span className="readout ml-auto text-rd-xs">N {count(entry.n)}</span>
              </li>
            );
          })}
        </ul>
      </Panel>

      {/* --- Where the two resolutions meet ----------------------------------

          THE BRAND COUNT IS READ, NOT WRITTEN. It said `SIX BRANDS` in words, which was wrong
          twice. `tools/semantics.mjs --only mono` failed it: the run carried no figure anywhere,
          so its nine-word first clause read as prose wearing the readout's clothes — and the rule
          it broke is the one that says a readout label states a number and then states that
          number's limit. And `six` is a fact about the shelf this page happens to be pointed at,
          hard-coded into a caption on a site whose whole argument this pass is that the shelf is a
          variable. `{brands.length}` is both fixes: the clause carries a figure, and the figure is
          the panel's own. */}
      <Panel
        title="Assistant by assistant"
        meta={`ALL THREE ARE WITHIN THAT ASSISTANT, ACROSS ${brands.length} BRANDS · CORRELATION POOLED OVER ALL OF THEM`}
        flush
      >
        <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
          <Table cellWidth="3.5rem" nameWidth="min(10rem, 28vw)">
            <TCaption className="sr-only">
              This account&apos;s measured pick rate on each assistant, beside the modelled traffic,
              purchase, conversion and correlation figures for the same assistant. All three shares
              are within that assistant, across the {brands.length} brands measured. The correlation is
              estimated across every brand on that assistant. Every column but the first is modelled
              from the measured choice data: it is example data, and no commerce source is
              connected.
            </TCaption>

            <THead>
              <tr>
                <TH scope="col" aria-label="Assistant" />
                <TH scope="colgroup" numeric>
                  Measured here
                </TH>
                <TH scope="colgroup" colSpan={4} numeric className="unmeasured">
                  Modelled · example data
                </TH>
              </tr>
              <tr>
                <TH col="name">Assistant</TH>
                <TH numeric>Share of Choice</TH>
                {/* The four modelled heads stay hatched, so the generated region is ONE unbroken
                    block from the group head to the last row (§4.7). */}
                <TH numeric className="unmeasured">
                  Traffic share
                </TH>
                <TH numeric className="unmeasured">
                  Purchase share
                </TH>
                <TH numeric className="unmeasured">
                  Conversion
                </TH>
                <TH numeric className="unmeasured">
                  Correlation
                </TH>
              </tr>
            </THead>

            <tbody>
              {platforms.map((platform) => (
                <TRow key={platform.platformId}>
                  <TCell col="name" className="whitespace-nowrap text-fg">
                    {platform.platform.name}
                  </TCell>
                  <NumCell
                    value={platform.choiceShare}
                    max={choiceMax}
                    format={(value) => pct(value)}
                    lead={platform.platformId === strongest}
                  />
                  <NumCell
                    value={platform.sessionShare}
                    max={trafficMax}
                    format={(value) => pct(value)}
                    className="unmeasured"
                  />
                  <NumCell
                    value={platform.orderShare}
                    max={purchaseMax}
                    format={(value) => pct(value)}
                    className="unmeasured"
                  />
                  <NumCell
                    value={platform.conversion}
                    max={conversionMax}
                    format={(value) => pct(value)}
                    className="unmeasured"
                  />
                  <NumCell
                    value={Math.abs(platform.correlation)}
                    max={rMax}
                    format={() => rFormat(platform.correlation)}
                    className="unmeasured"
                  />
                </TRow>
              ))}
            </tbody>
          </Table>
        </div>

        {/* THE PRECISION RULE, stated where — and only where — both resolutions appear. */}
        <p className="max-w-[62ch] border-t border-rule-faint px-[var(--pad,1rem)] py-3 text-sm text-fg-secondary">
          We record which app and mode answered. An order record names only the assistant —
          ChatGPT, never which version — so the series join there and nowhere below it.
        </p>
      </Panel>

      {/* --- Why a correlation is still not a claim ---------------------------
          `data-uncertainty`: these are the limits on the number the panel above prints, and no
          figure can state them about itself. §14.2 exempts an uncertainty statement from the copy
          budget and `tools/type-rungs.mjs` reads this attribute to honour that. */}
      <Panel
        data-uncertainty
        title="Why this is not a causal claim"
        meta="EACH ONE MOVES BOTH SERIES · NONE OF THEM IS THE PICK"
        flush
      >
        <ul>
          {CONFOUNDERS.map((confounder) => (
            <li
              key={confounder.title}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-rule-faint px-[var(--pad,1rem)] py-3 last:border-b-0"
            >
              <span className="min-w-0 truncate text-sm text-fg">{confounder.title}</span>
              <span className="readout text-rd-xs">{confounder.effect}</span>
            </li>
          ))}
        </ul>
        <dl className="border-t border-rule-faint px-[var(--pad,1rem)] py-2.5">
          <Readout
            k="NEVER REPORTED"
            v="ONE ROI NUMBER · CAUSATION FROM AN UNCONTROLLED CORRELATION"
          />
        </dl>
      </Panel>

      <Panel
        title="Three ways to connect"
        meta="MODELLED UNTIL A SOURCE CONNECTS · EACH ONE STATES WHAT LEAVES YOUR SYSTEMS"
        flush
      >
        <ul>
          {ROUTES.map((route) => (
            <li
              key={route.level}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-rule-faint px-[var(--pad,1rem)] py-3 last:border-b-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="ident text-rd text-fg-faint">{route.level}</span>
                <span className="truncate text-sm text-fg">{route.title}</span>
              </div>
              <span className="readout text-rd-xs">{route.moves}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-rule-faint px-[var(--pad,1rem)] py-3">
          <Button asChild variant="outline" size="sm">
            <a href="mailto:hello@chosen.ai?subject=Outcome%20calibration">
              Start at 01 <span aria-hidden>→</span>
            </a>
          </Button>
        </div>
      </Panel>
    </DashboardShell>
  );
}
