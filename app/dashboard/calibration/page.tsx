import { Callout } from "@/components";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/Reveal";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import { count, pct } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

const modes = [
  {
    level: "Option 1",
    title: "You check it yourself",
    body: "We hand you our numbers over time, plus a ready-to-run analysis. Your team compares them against your own traffic and orders, on your own systems, and tells us only whether the link holds. No raw numbers leave your side.",
    moves: "Nothing. We get back a signed answer, not data.",
  },
  {
    level: "Option 2",
    title: "Totals only, nothing personal",
    body: "A weekly file of AI-channel totals by category: visits, orders, revenue, and how many visits became orders. No customer names, no individual purchases, no emails or addresses. A spreadsheet your analyst can read through before sending it.",
    moves: "Totals by channel, category and week.",
  },
  {
    level: "Option 3",
    title: "A read-only view you control",
    body: "We read one view your team writes and controls, and nothing else. Only worth doing once the first two options have shown the link is real.",
    moves: "Only the columns in a view you wrote.",
  },
];

/**
 * Outcome calibration.
 *
 * The panel renders unpopulated on purpose. Inventing partner-side commerce figures to make a demo
 * look complete would be exactly the fabrication docs/05-failure-gates.md treats as a kill rule,
 * and the empty state is a more honest product statement than a filled one: this is the schema, and
 * it populates when a partner connects.
 */
export default function DashboardCalibration() {
  const { meta, platforms } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  return (
    <DashboardShell current="calibration" title="Do picks turn into sales">
      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="From pick to visit to order" meta="no brand connected yet" />
        <p className="lead">
          CHOSEN measures what AI picks. On its own it cannot measure what people then buy. This
          page is where the two get compared, and that needs data only the brand has.
        </p>
        {/* The group wraps the table rather than the tbody: it renders a div, and the only legal
            place for one around table rows is outside the table. */}
        <RevealGroup stagger={0.05}>
          <table role="table" className="dt">
            <caption className="visually-hidden">
              The table we would fill in, waiting on a brand’s data
            </caption>
            <thead>
              <tr>
                <th scope="col">AI assistant</th>
                <th scope="col">Pick rate</th>
                <th scope="col">Visits from AI</th>
                <th scope="col">Orders credited to AI</th>
                <th scope="col">Revenue</th>
                <th scope="col">Visits that become orders</th>
              </tr>
            </thead>
            <tbody>
              {platforms.map((platform) => {
                const split = record.platformSplit.find(
                  (item) => item.platform.id === platform.platform.id,
                )!;
                return (
                  <RevealItem as="tr" key={platform.platform.id}>
                    <td>{platform.platform.name}</td>
                    <td className="tnum">{pct(split.share)}</td>
                    <td className="mono" style={{ textAlign: "right" }}>—</td>
                    <td className="mono" style={{ textAlign: "right" }}>—</td>
                    <td className="mono" style={{ textAlign: "right" }}>—</td>
                    <td className="mono" style={{ textAlign: "right" }}>—</td>
                  </RevealItem>
                );
              })}
            </tbody>
          </table>
        </RevealGroup>
        <Callout label="Why this is empty" tone="limit">
          The left column is measured: {count(meta.validDecisionCount)} decisions counted this run.
          The right four columns are yours, and we will not make them up. Filling this table with
          plausible-looking sales numbers would make the product look finished and make it
          worthless.
        </Callout>
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="Three ways to connect" meta="start on the left, not the right" />
        <RevealGroup className="ladder" stagger={0.05} style={{ background: "var(--hairline)", borderColor: "var(--hairline)" } as React.CSSProperties}>
          {modes.map((mode) => (
            <RevealItem className="ladder__step" key={mode.level} style={{ background: "var(--bg-raised)" }}>
              <span className="ladder__level">{mode.level}</span>
              <span className="ladder__title">{mode.title}</span>
              <span className="ladder__body">{mode.body}</span>
              <span className="ladder__level" style={{ marginBlockStart: "auto" }}>
                What data moves: {mode.moves}
              </span>
            </RevealItem>
          ))}
        </RevealGroup>
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="What we would and would not claim" meta="the line that keeps this credible" />
        <RevealGroup className="grid" stagger={0.06} style={{ "--cols": "2" } as React.CSSProperties}>
          <RevealItem className="stack">
            <span className="score__label">We would report</span>
            <ul className="stack" style={{ "--stack-gap": "var(--space-2)" } as React.CSSProperties}>
              <li className="body">
                How closely pick rate tracks the orders credited to AI, saying what we accounted
                for and what delay we assumed.
              </li>
              <li className="body">
                Pick rate, visits, orders and revenue as four separate lines, never squashed into
                one score.
              </li>
              <li className="body">
                How much of the link is left once we account for the season, promotions and changes
                to the range.
              </li>
            </ul>
          </RevealItem>
          <RevealItem className="stack">
            <span className="score__label">We would not report</span>
            <ul className="stack" style={{ "--stack-gap": "var(--space-2)" } as React.CSSProperties}>
              <li className="body">
                A single ROI number. There is no honest way to get one out of this design.
              </li>
              <li className="body">
                That AI picks caused a jump in sales, when all we have is a correlation we did not
                control. However strong it looks.
              </li>
              <li className="body">
                Visits credited to AI as the whole of AI’s influence. A pick that leads to a search
                two days later and a purchase in a shop is real, and referral data never sees it.
              </li>
            </ul>
          </RevealItem>
        </RevealGroup>
      </Reveal>
    </DashboardShell>
  );
}
