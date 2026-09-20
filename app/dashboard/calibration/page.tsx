import { Panel } from "@/components/dashboard/Panel";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Readout } from "@/components/instrument/Readout";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { count } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

/**
 * Outcome calibration — **the honest empty state** (DESIGN-SYSTEM.md §8.5).
 *
 * The page renders as an instrument with nothing connected, and that is the design rather than a
 * gap in it. Inventing partner-side commerce figures to make a demo look complete is the exact
 * fabrication `docs/05-failure-gates.md` treats as a kill rule, and an empty schema is a stronger
 * product statement than a filled one: this is the shape, it populates when a brand connects.
 *
 * Three hairline panels at 55% opacity under the hatch, one `NO SIGNAL · 0 CONNECTED SOURCES`
 * readout, and the three connection routes as the only live elements on the page. The hatch is the
 * CSS twin (`@utility unmeasured`, §4.7) because these are HTML panels, not SVG — same 1px-on-5px
 * pitch as `url(#hatch-unmeasured)`, same meaning everywhere it appears on the site: *the
 * instrument cannot see this*.
 *
 * §14 cut the three option paragraphs (312 words) and the "what we would and would not report"
 * two-column list (186 words) down to the only part that is a limit rather than a pitch: what data
 * leaves the brand's systems on each route. That line stays because no figure carries it.
 */
const GHOSTS = [
  { id: "visits", label: "Visits from AI", unit: "SESSIONS · WEEKLY" },
  { id: "orders", label: "Orders credited to AI", unit: "ORDERS · WEEKLY" },
  { id: "revenue", label: "Revenue credited to AI", unit: "CURRENCY · WEEKLY" },
];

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

export default function DashboardCalibration() {
  const { meta, brands, platforms } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  /* The strip's ruler: the category leader's share. A track scaled to 1.0 puts a 6.5% reading in
     the first 6% of its own gauge and squeezes the 95% interval under it to a few pixels — the
     one thing on this screen that must stay legible (§4.8). */
  const leaderShare = brands[0]!.choice.share;

  return (
    <DashboardShell
      current="calibration"
      title="Do picks turn into sales"
      action={<Badge tone="flag">NO SIGNAL · 0 CONNECTED SOURCES</Badge>}
    >
      {/* The measured half, stated first, so the hatched half below reads as a boundary rather
          than as a broken page. Everything in this strip comes from this run's own decisions. */}
      <MetricStrip
        cells={[
          {
            label: "Pick rate",
            value: record.choice.share,
            interval: record.choice.interval,
            scale: leaderShare,
            lead: true,
          },
          { label: "Decisions counted", figure: count(meta.validDecisionCount) },
          { label: "Assistants", figure: count(meta.platformCount) },
          { label: "Connected sources", figure: "0" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 min-[60rem]:grid-cols-3">
        {GHOSTS.map((ghost) => (
          <section
            key={ghost.id}
            /* Recessed, and the hatch over it rather than under: the panel is a schema the
               instrument cannot fill, so the pattern has to read on top of the rows.

               §8.5 says 55%. Measured on the running page it is not a legal value: a blanket
               opacity dims the TEXT as well as the chrome, and `tools/contrast.mjs` read the
               row labels at 4.44:1 in dark and **3.35:1 in light** against the 4.5 floor this
               project treats as a hard invariant. 70% is the lowest tenth that clears it in
               both editions (5.99:1 dark, 5.18:1 light, measured, not computed from tokens).
               The "not connected" reading never depended on the dimming anyway — it is carried
               by the hatch above, the em-dash in every cell and the NO SIGNAL badge. */
            className="relative overflow-hidden rounded-lg border border-rule opacity-70"
            aria-label={`${ghost.label} — not connected`}
          >
            <span
              aria-hidden
              className="unmeasured pointer-events-none absolute inset-0 z-[4] opacity-45"
            />
            <header className="relative z-[3] border-b border-rule-faint px-[var(--pad,1rem)] py-2.5">
              <h2 className="text-d7 font-medium text-fg">{ghost.label}</h2>
              <p className="readout text-rd">{ghost.unit}</p>
            </header>
            <dl className="relative z-[3] px-[var(--pad,1rem)] py-2">
              {platforms.map((entry) => (
                <div
                  key={entry.platform.id}
                  className="flex h-(--row-h) items-center justify-between gap-3 border-b border-rule-faint last:border-b-0"
                >
                  <dt className="readout text-rd-xs">{entry.platform.name}</dt>
                  <dd className="num text-n4 text-fg-caption">—</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <Panel
        title="Three ways to connect"
        meta="START AT 01 · EACH ONE STATES WHAT LEAVES YOUR SYSTEMS"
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

      {/* The claim this page would make, and the one it never will. Neither is inferable from an
          empty table, so both survive the budget — as readouts, which is the form a limit takes
          on this site (§14.2b). */}
      <dl className="grid grid-cols-1 gap-x-8 border-t border-rule-faint sm:grid-cols-2">
        <Readout
          k="WOULD REPORT"
          v="PICK RATE, VISITS, ORDERS, REVENUE — FOUR LINES"
          className="border-b border-rule-faint py-2"
        />
        <Readout
          k="WOULD NOT"
          v="ONE ROI NUMBER · CAUSATION FROM AN UNCONTROLLED CORRELATION"
          className="border-b border-rule-faint py-2"
        />
      </dl>

    </DashboardShell>
  );
}
