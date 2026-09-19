import Link from "next/link";
import { Callout, ChartFrame, ShareBar } from "@/components";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { Reveal } from "@/components/motion/Reveal";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import { pct } from "@/lib/format";
import { getBenchmark, getBrandRecord, getExperiments } from "@/lib/metrics";

/**
 * The Choice Lab.
 *
 * Preregistration is rendered in the interface, not kept in a document nobody reads. Every panel
 * states its estimand, treatment and control before it shows a number, because an experiment whose
 * analysis was chosen after seeing the result is not an experiment.
 */
export default function DashboardLab() {
  const { meta } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const experiments = getExperiments();

  return (
    <DashboardShell current="lab" title="What if we changed something">
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="Why we re-run the test instead of asking why"
          meta="same questions, one thing changed"
        />
        <p className="lead">
          Ask an AI why it chose something and you get a justification, not a cause. So each test
          below re-runs the same questions with exactly one thing changed. We decided what to
          change before we looked. Everything else stays the same: same shopping scenarios, same
          product facts.
        </p>
        <Callout label="What a result here is, and is not" tone="limit">
          These results hold <strong>inside our test</strong>, and nowhere else yet. They say what
          happens to the decisions we measure when one thing changes. They do not say what real
          shoppers would do, and they are not a promise that the same change moves sales.
        </Callout>
      </Reveal>

      {/* One Reveal per experiment rather than a group around all four: the cards are grid items
          of `.term__body`, so a wrapper would take over their placement and swallow the grid's
          gap. Each card is a whole argument anyway, and is read as one. */}
      {experiments.map((experiment) => {
        const ours = experiment.effects.find((effect) => effect.brand.id === record.brand.id);
        return (
          <Reveal as="section" className="experiment panel--wide" key={experiment.id}>
            <div className="panel__head">
              <h2 className="panel__title">{experiment.name}</h2>
              <span className="experiment__state" data-state="complete">
                ● complete
              </span>
            </div>

            <p className="body">{experiment.question}</p>

            <dl className="prereg">
              <dt>What we measured</dt>
              <dd>{experiment.estimand}</dd>
              <dt>What we changed</dt>
              <dd>{experiment.treatment}</dd>
              <dt>What we compared it against</dt>
              <dd>{experiment.control}</dd>
              <dt>How we worked out the result</dt>
              <dd>
                We compare the two runs on exactly the same shopping scenarios every time, then
                work out the margin of error on the difference between them.
              </dd>
            </dl>

            <ChartFrame
              title="What it did to each brand’s pick rate"
              caption={{
                n: meta.effectiveN,
                interval: "margin of error on the difference, same scenarios in both runs",
                method: meta.version,
              }}
            >
              <ShareBar
                labelWidth="8rem"
                rows={experiment.effects.map((effect) => ({
                  key: effect.brand.id,
                  label: effect.brand.name,
                  href: `/brands/${effect.brand.slug}`,
                  value: Math.abs(effect.delta),
                  mark: effect.brand.id === record.brand.id,
                  note: `${effect.delta > 0 ? "+" : "\u2212"}${(Math.abs(effect.delta) * 100).toFixed(1)} points${effect.significant ? "" : " \u00b7 too close to call"}`,
                }))}
              />
            </ChartFrame>

            {ours && (
              <p className="body" style={{ fontSize: "var(--step--1)" }}>
                For {record.brand.name}: {pct(ours.base)} → {pct(ours.treated)}, a change of{" "}
                <strong>
                  {ours.delta > 0 ? "+" : "\u2212"}
                  {(Math.abs(ours.delta) * 100).toFixed(1)} points
                </strong>{" "}
                with a margin of error running from {(ours.interval.lo * 100).toFixed(1)} to{" "}
                {(ours.interval.hi * 100).toFixed(1)} points.{" "}
                {ours.significant
                  ? "That range does not include zero, so we are calling this a real change inside the test."
                  : "That range includes zero, so this is too close to call."}
              </p>
            )}
          </Reveal>
        );
      })}

      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="What we would actually do" meta="read all four together" />
        <p className="body">
          Read all four together, not one at a time. The test with the biggest clear effect on{" "}
          {record.brand.name} points at where there is most room to move, and it names the team
          that owns it. Where two tests pull in opposite directions, that is a trade-off to decide
          on purpose, not a contradiction in the data.
        </p>
        <Link className="link" href="/dashboard/why">
          Back to why we lose →
        </Link>
      </Reveal>
    </DashboardShell>
  );
}
