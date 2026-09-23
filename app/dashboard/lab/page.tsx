import { Panel } from "@/components/dashboard/Panel";
import { NumCell, Table, TCaption, TCell, TH, THead, TRow } from "@/components/ui/Table";
import { FloorGauge } from "@/components/instrument/FloorGauge";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { count, pct, pts, signedPts } from "@/lib/format";
import { getBenchmark, getBrandRecord, getExperiments } from "@/lib/metrics";

/**
 * The Choice Lab.
 *
 * Ask an assistant why it chose something and you get a justification, not a cause — so every test
 * here re-runs the same scenarios with exactly one thing changed, and what was going to be measured
 * was written down before the treated arm was run.
 *
 * **The preregistration survives §14 and the narration does not.** Estimand / treatment / control
 * are three rows of a `<DL>` above every result, because an analysis chosen after seeing the result
 * is not an experiment and no figure can say that about itself (§14.2b). What went: the 68-word
 * "why we re-run the test" lead, the per-experiment restatement of each result in prose, and the
 * closing "what we would actually do" paragraph. The effect is a `<FloorGauge>` now (§4.8) — the
 * delta drawn against the smallest change this panel could have called, with the accent EARNED by
 * clearing the floor rather than spent on a direction.
 *
 * ## The four experiments said the same twelve words four times
 *
 * This route measured 126 prose words against §14's budget of 50, and none of it was argument —
 * it was one method sentence and one estimand clause, restated once per experiment:
 *
 * | restated 4× | words each | now |
 * |---|---|---|
 * | `N_EFF 821 · 95% PAIRED INTERVAL ON THE DIFFERENCE · SAME SCENARIOS IN BOTH ARMS` | 12 | the shell's `note`, once, above all four |
 * | `Change in pick rate · against the smallest change callable here` | 10 | `sr-only`, and now names its own experiment |
 * | `What happens to each brand's pick rate when …` | 8 | the `dt` — `Pick rate when` — which is where a column header belongs |
 * | `COMPLETE` | 1 | deleted: all four are, always, so it was never a status |
 *
 * **Nothing about the measurement is gone.** The 95% paired interval is still stated in words
 * before anything it governs, every table still carries its own `95% interval` column, every table
 * still has a caption naming it for a screen reader — a better one, because it now says which
 * experiment — and the per-experiment line that says whether OUR interval excludes zero is
 * untouched. What went is four verbatim copies of one sentence (POLISH §P1: the cut is *labels
 * about the data*, never the data's own error terms).
 *
 * The estimand edit is the one string change this task was granted in `lib/`: four literals in
 * `lib/metrics/experiments.ts` lost a shared eight-word prefix. No number, seed, threshold or line
 * of logic in that file was touched.
 */
export default function DashboardLab() {
  const { meta } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const experiments = getExperiments();

  const ourEffects = experiments
    .map((experiment) => experiment.effects.find((effect) => effect.brand.id === record.brand.id))
    .filter((effect): effect is NonNullable<typeof effect> => Boolean(effect));

  const called = ourEffects.filter((effect) => effect.significant);
  const biggest = [...called].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];

  return (
    <DashboardShell
      current="lab"
      title="What if we changed something"
      note={`N_EFF ${count(meta.effectiveN)} · 95% PAIRED INTERVAL ON THE DIFFERENCE · SAME SCENARIOS IN BOTH ARMS · EFFECTS DRAWN AGAINST THE SMALLEST CHANGE CALLABLE HERE`}
    >
      <MetricStrip
        cells={[
          { label: "Tests", figure: count(experiments.length) },
          { label: "Called at 95%", figure: count(called.length), lead: true },
          { label: "Too close to call", figure: count(ourEffects.length - called.length) },
          {
            label: "Biggest effect on us",
            figure: biggest ? `${signedPts(biggest.delta)} pts` : "—",
          },
        ]}
      />

      {experiments.map((experiment) => {
        const ours = experiment.effects.find((effect) => effect.brand.id === record.brand.id);
        /* One ruler per experiment, so the six gauges in a table are read against each other and
           not each against itself. The half-width stands in for the detection floor: an effect
           whose interval excludes zero is exactly one whose magnitude clears it. */
        const scale = Math.max(
          ...experiment.effects.map((effect) =>
            Math.max(Math.abs(effect.delta), (effect.interval.hi - effect.interval.lo) / 2),
          ),
        );

        return (
          <Panel key={experiment.id} title={experiment.name}>
            {/* The preregistration, and NOT a `<DL>`: that primitive right-aligns its `dd` and
                sets it `num`, which is right for a spec block of figures and wrong for three
                sentences — a 20-word estimand set flush right wraps into a ragged left edge
                nobody can read. Same hairline rhythm, same `readout` key, prose set left to a
                measure. */}
            {/* No `border-t`: the panel head already draws one 10px above this, and two hairlines
                that close together read as a mistake rather than as a rhythm. */}
            <dl>
              {[
                { k: "Share of Choice when", v: experiment.estimand },
                { k: "Changed", v: experiment.treatment },
                { k: "Against", v: experiment.control },
              ].map((row) => (
                <div
                  key={row.k}
                  className="flex flex-col gap-0.5 border-b border-rule-faint py-2 sm:flex-row sm:items-baseline sm:gap-6"
                >
                  <dt className="readout shrink-0 text-rd sm:w-32">{row.k}</dt>
                  <dd className="max-w-[52ch] text-sm text-fg-secondary">{row.v}</dd>
                </div>
              ))}
            </dl>

            <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
              <Table cellWidth="4.5rem" className="mt-3">
                {/* `sr-only`, not deleted: a `<caption>` is the table's accessible name and four
                    tables on one route need four of them. It was printing a tenth restatement of
                    the panel head it sits under, so it keeps the job assistive tech needs and
                    loses the visible line — and it now names its own experiment, which the shared
                    wording never did. */}
                <TCaption className="sr-only">
                  {experiment.name} — change in each brand&rsquo;s pick rate, against the smallest
                  change this test could have called
                </TCaption>
                <THead>
                  <TRow>
                    <TH>Brand</TH>
                    <TH numeric>Before</TH>
                    <TH numeric>After</TH>
                    <TH numeric>Change against the floor</TH>
                    <TH numeric>95% interval</TH>
                  </TRow>
                </THead>
                <tbody>
                  {experiment.effects.map((effect) => {
                    const isUs = effect.brand.id === record.brand.id;
                    return (
                      <TRow key={effect.brand.id} data-selected={isUs || undefined}>
                        <TCell className={isUs ? "text-fg" : undefined}>{effect.brand.name}</TCell>
                        <NumCell value={effect.base} max={1} format={(n) => pct(n, 0)} />
                        <NumCell value={effect.treated} max={1} format={(n) => pct(n, 0)} lead={isUs} />
                        <TCell className="text-right">
                          <FloorGauge
                            delta={effect.delta}
                            floor={(effect.interval.hi - effect.interval.lo) / 2}
                            label={`${effect.brand.name} change against the detection floor`}
                            scale={scale}
                          />
                        </TCell>
                        <TCell className="num text-right tabular-nums text-fg-caption">
                          {pts(effect.interval.lo)} to {pts(effect.interval.hi)}
                        </TCell>
                      </TRow>
                    );
                  })}
                </tbody>
              </Table>
            </div>

            {ours && (
              /* The one line a figure cannot carry: whether the interval on OUR effect crosses
                 zero, and therefore whether this result is a finding or a shrug. */
              <p className="readout mt-2.5 text-rd-xs">
                {record.brand.name.toUpperCase()} {pct(ours.base)} → {pct(ours.treated)} ·{" "}
                {signedPts(ours.delta)} PTS ·{" "}
                <span className={ours.significant ? "text-accent" : undefined}>
                  {ours.significant ? "CALLED: INTERVAL EXCLUDES ZERO" : "TOO CLOSE TO CALL"}
                </span>{" "}
                · INSIDE THIS TEST ONLY
              </p>
            )}
          </Panel>
        );
      })}
    </DashboardShell>
  );
}
