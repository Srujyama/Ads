import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  IntervalSeries,
  PageShell,
  ProvenanceStamp,
  SectionHead,
  ShareBar,
} from "@/components";
import { Magnetic } from "@/components/motion/Magnetic";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, pct, pts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = getBenchmark();

  return {
    title: "About CHOSEN—who we are and how we work",
    description:
      `Who publishes this index, and the independence rules money cannot buy. How version ${meta.version} gets corrected, what we refuse to print, and how to tell us a number is wrong.`,
  };
}

/**
 * Cell overrides for the three policy schedules on this page.
 *
 * `.dt` is built for figures: it right-aligns everything after the first column, and below the
 * layout breakpoint it sets `white-space: nowrap` so a numeric row stays legible while the table
 * scrolls. These tables carry prose, so they opt out of both — a nowrapped sentence would turn one
 * row into a metre of horizontal scroll — and hold a floor width instead so columns still separate.
 */
const POLICY_CELL: React.CSSProperties = {
  textAlign: "left",
  verticalAlign: "top",
  whiteSpace: "normal",
  minInlineSize: "11rem",
};

/**
 * The category comparison from docs/01-strategy.md, kept in its original three rows.
 *
 * Tool classes rather than brand names: the distinction being drawn is about the unit of analysis,
 * and an institution page that opens by attacking two vendors by name reads as a competitor.
 */
const CATEGORY_ROWS: Array<[string, string, string, string]> = [
  [
    "Search and AI visibility tools",
    "Do we show up in search and in AI answers?",
    "A question, a mention, a citation, a visit",
    "Improve search and content",
  ],
  [
    "AI brand presence tools",
    "How does AI describe our brand and where does it show it?",
    "A conversation, an answer, a source, a placement",
    "Run AI marketing work",
  ],
  [
    "CHOSEN",
    "Did AI pick our product, and what changed that?",
    "One buying decision, with the shopper's requirements attached",
    "Change the product, the price, the evidence, the sizes you stock or where you sell",
  ],
];

/** Independence written as forfeited capability. A value describes intent; a rule describes a limit. */
const RULES: Array<[string, string, string]> = [
  [
    "R1",
    "Paying us changes nothing in the public index. A customer cannot change the questions we ask, the situations we test, how much each one counts, or who is included. None of it has a price, so there is nothing to negotiate.",
    "not for sale",
  ],
  [
    "R2",
    "Sponsored work is labelled sponsored everywhere it appears, and it never counts toward the published scores. Someone can pay us to ask a question. Nobody can pay to get into the index.",
    "kept out",
  ],
  [
    "R3",
    "Taking part changes nothing about a brand's public record. Claiming your page gives you the right to reply, not the right to edit. Walking away removes nothing we already measured.",
    "no effect",
  ],
  [
    "R4",
    "Badges never follow money. We issue one only against a live public record. It carries the category, the country, the dates, the version, a link to check it and an expiry date. Once it expires, it stops checking out.",
    "expires",
  ],
  [
    "R5",
    "Nobody outside the research team sees a week before we publish it. Not the brands in it, not the AI assistants in it, not our own sales team. There is no early-access list and no advance briefing.",
    "no early look",
  ],
  [
    "R6",
    "Nobody on the sales side can edit the scoring code, the set of situations we test, or how much each one counts. If you can sell a subscription, you cannot move a number. Permissions enforce that, not a promise.",
    "kept apart",
  ],
  [
    "R7",
    "What we actually saw and what we estimated are published as two different things. We never merge them into one number, however much easier the merged number would be to quote.",
    "labelled",
  ],
];

/**
 * Correction classes.
 *
 * docs/02-evaluation-standard.md §4: raw artefacts are append-only and a correction creates a new
 * extraction version rather than editing the old one. These rows are that rule made operational —
 * what triggers each class, and what the public record shows afterwards.
 */
const CORRECTION_ROWS: Array<[string, string, string]> = [
  [
    "We read a record wrong",
    "We pulled the wrong thing out of a saved answer: a place on the shortlist, a reason, a requirement check.",
    "We read the saved answer again and save the new reading beside the old one. The original stays. Every number that record touches is worked out again, and you can see both readings in Decisions.",
  ],
  [
    "A product fact was wrong",
    "Something we recorded about a product was wrong or out of date when we captured it: a price, a width, whether it was in stock.",
    "We check the fact again against a dated source. Then we re-run the requirement checks on every test that used it, and republish that week with a correction note attached.",
  ],
  [
    "A small change to how we measure",
    "A bug fix or a plumbing change that does not move the results beyond normal wobble.",
    "The version number stays the same. We still write the change into the log for that week, so you can see that something moved.",
  ],
  [
    "A real change to how we measure",
    "We change the questions, the situations we test, or how much each one counts. Changing how we read the answers or how we work out the margin of error also counts.",
    "A new version starts a new line on the chart. The old line stops where it stopped, and we never redo it under the new rules. The chart shows the break instead of hiding it.",
  ],
  [
    "Something joins or leaves",
    "A brand, a product or an AI assistant joins or leaves the set we measure.",
    "The change starts from the next week and is never applied backwards. Past weeks keep the line-up they were measured with.",
  ],
];

/** The five refusals, each with the reason and what gets published in place of the refused thing. */
const REFUSALS: Array<{ title: string; body: string; instead: string }> = [
  {
    title: "A ranking published before our checks pass",
    body:
      "Putting out a leaderboard early buys attention with the only thing we have, which is being right. If the order flips when we reword the question or run it a second week, that tells you about our tools, not about the brands.",
    instead: "Instead: we publish the checks, and hold the week until they pass.",
  },
  {
    title: "Clicks from AI, sold as the whole effect of AI",
    body:
      "Referral data only sees visits that arrive with a tag on them. Someone asks an assistant, searches two days later, then buys in a shop. That is real, and referral data cannot see it. So the referral number is a floor, and we do not know how far below the truth it sits.",
    instead: "Instead: picks and clicks stay two numbers. We never add them together.",
  },
  {
    title: "A sales lift number pulled out of a correlation",
    body:
      "A link between pick rate and revenue is worth reporting. We just have to say what we controlled for and how long a delay we assumed. Turning that link into a lift number needs a study design we do not have, and no amount of sample size supplies it.",
    instead: "Instead: the link, with what we controlled for. No single ROI number.",
  },
  {
    title: "A badge you cannot check, that never expires",
    body:
      "A badge makes a claim somewhere we do not control, where the reader cannot see the sample size, the dates or the method. With no live record behind it, it is a screenshot of a moment that may not be true any more.",
    instead: "Instead: every badge links to a record, and stops checking out when it expires.",
  },
  {
    title: "Blaming a model version for what an app did",
    body:
      "We watch an app, in one mode, at one moment. It shows a version label and we copy that down word for word. What is actually answering behind it, and what changed when the answers changed, is not ours to name.",
    instead: "Instead: the app, the mode and the version we saw, exactly as we saw them.",
  },
  {
    title: "A number without its sample size, its margin of error and its version",
    body:
      "A bare number invites every reading the data cannot support. That habit is the thing this benchmark exists to argue against, so it is the one rule we never bend on our own charts.",
    instead: "Instead: sample size, margin of error and version on every number we publish.",
  },
];

/**
 * The challenge schedule: what a brand can dispute, what we accept as evidence, what we re-run and
 * what is published at the end. The last row is deliberately a refusal — a procedure that appears to
 * accept everything accepts nothing in particular.
 */
const CHALLENGE_ROWS: Array<[string, string, string, string]> = [
  [
    "We read the record wrong",
    "The test id and the field you think is wrong, both copied from Decisions. Nothing else, because we already hold the saved answer.",
    "We read the saved answer again and save a new reading. We ask the assistant nothing new, so the check gives the same result every time and takes seconds.",
    "The fixed record, both readings side by side, and every number the fix moved.",
  ],
  [
    "A product fact is wrong",
    "A dated, trustworthy source that contradicts what we recorded at the time: a spec sheet, a price page, a stock feed.",
    "We check the fact again, then re-run the requirement checks on every test that used it. That includes the tests your brand won.",
    "The corrected fact, its source and how fresh it is, plus the new valid-pick numbers for everyone that fact touched.",
  ],
  [
    "The requirement was wrong",
    "A case that a shopping scenario asks for something no real shopper would ask for, or leaves out something they always would.",
    "Nothing is re-scored. The scenario goes to review, and the scores stand while we review it.",
    "What the review decided. If we agree with you, the scenario changes in a new version and starts a new line on the chart. We do not quietly edit this one.",
  ],
  [
    "The number would not come out the same twice",
    "Nothing at all. You are asking us to measure again rather than saying the record is wrong, so there is nothing to bring.",
    "We run those cases again next week, more times each, using the same questions and wordings and counting each situation the same as before.",
    "The new spread of results printed next to the original, whether or not the two agree.",
  ],
  [
    "The ranking is unfair",
    "We do not accept this as a challenge to a number. Market share, brand strength and what feels fair are arguments about what we chose to measure, not claims that the record is wrong.",
    "Nothing is re-run.",
    "Nothing about the brand changes. We still log what you sent, and if it arrived alongside a sales conversation, we log that too.",
  ],
];

const PROCEDURE: Array<[string, string, string]> = [
  [
    "Step 1",
    "Write to us",
    "Email challenge@chosen.ai with the number, the week, and the test ids behind it. Every record in Decisions shows its id. No fee, no account, no need to be a customer. A brand that has never spoken to us writes in the same way a paying one does.",
  ],
  [
    "Step 2",
    "We sort it",
    "We reply within three working days and put your challenge in one of the rows below. Research does that, not sales. It goes into the public register at that point, with an id and the number it disputes.",
  ],
  [
    "Step 3",
    "We re-run it",
    "We read saved answers again, check facts against dated sources, and re-run the questions in dispute. We fix how far the re-run goes when we sort it, and publish that, so it cannot quietly shrink later.",
  ],
  [
    "Step 4",
    "We publish the outcome",
    "Within fifteen working days we publish the outcome and the evidence behind it: you were right, we changed part of it, or nothing changed. If it needs longer, we publish the delay and the reason on the original date.",
  ],
];

/** The incentives that cut against the measurement, and the specific thing that holds each one. */
const CONFLICTS: Array<{ title: string; body: string; mitigation: string }> = [
  {
    title: "We sell to the brands we score",
    body:
      "The companies that buy our private workspace are companies in the public index. The person selling to them and the brand being measured sit in the same organisation. Pretending otherwise would be the first dishonest thing on this page.",
    mitigation: "Held by R1, R3, R5 and R6, and by there being one set of numbers rather than a public one and a friendlier private one.",
  },
  {
    title: "We sell the diagnosis of a problem we get to define",
    body:
      "We decide what counts as a decision, which situations we test, and how much each one counts. Those choices set how big the problem looks, and we are the ones who gain if it looks big.",
    mitigation: "Held by publishing the situations, the method and the records. The limits page lists what we cannot do.",
  },
  {
    title: "Attention rewards drama",
    body:
      "A benchmark that reports big weekly swings gets quoted. One that reports nothing you can tell apart does not. The pull is to call a change early, which is exactly how measuring turns into guessing.",
    mitigation: "Held by calling a change only when it beats the margin of error and a size that would matter. And by publishing everything we decline to call.",
  },
  {
    title: "We measure companies we may need something from",
    body:
      "The assistants we test are made by companies that set the terms we work under, and that could give us data we would like. Any of that could make quietly dropping one feel reasonable.",
    mitigation: "Held by giving no assistant maker an early look. And by publishing any rule that limits what we can test, rather than shrinking the tests to fit it.",
  },
];

export default function About() {
  const { meta, brands, overall, funnel, funnelBrand } = getBenchmark();

  const leader = brands[0]!;

  // The mention-to-choice gap, computed rather than asserted: it is the whole argument for the unit
  // of analysis. A visibility instrument scores the left number; this one scores the right.
  const gaps = brands
    .map((record) => ({ record, gap: record.mention.share - record.choice.share }))
    .sort((a, b) => b.gap - a.gap);

  // The method break in the published series. Read from the history rather than written down, so the
  // sentence about versioning cannot drift away from the chart beside it.
  const series = leader.history;
  const versionBreak = series.find((point) => point.methodChange);
  const priorVersion = versionBreak ? series[versionBreak.week - 1]?.methodVersion : undefined;

  return (
    <PageShell current="about" context="WHO WE ARE">
      {/* --- Hero ------------------------------------------------------------ */}
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "About" }]} />
        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <div style={{ marginBlock: "var(--space-5)" }}>
            <h1 className="display-2">
              A number is only
              <br />
              worth publishing if
              <br />
              <em>someone can check it.</em>
            </h1>
          </div>
          <div className="hero__lower">
            <p className="lead measure">
              CHOSEN measures which products AI assistants pick when a shopper asks what to buy. We
              are independent of the brands and of the assistants. This page covers what we count
              and what money cannot buy here. It also covers what we refuse to print, and what to
              do if you think a number is wrong.
            </p>
            <div className="stack">
              <ProvenanceStamp variant="block" />
              <p className="mono" style={{ color: "var(--fg-subtle)" }}>
                {count(meta.evaluationCount)} tests · {meta.scenarioCount} questions ·{" "}
                {meta.platformCount} AI assistants · sample size{" "}
                {count(meta.effectiveN)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* --- Unit of analysis ------------------------------------------------- */}
      <section className="band" data-surface="dark" id="unit">
        <SectionHead
          title={<>We measure a decision. <em>Not a mention.</em></>}
          deck="The tools we get mistaken for count appearances: how often a brand gets named, cited or shown. That answers a different question, and the answer lands on a different desk. This is not positioning. It is a different thing being counted."
          note={`Every number on this site traces back to one shopping decision, with the answer saved · version ${meta.version}`}
        />

        <table role="table" className="dt">
        <caption className="visually-hidden">
          What three kinds of tool ask, what they count, and what you do with the answer
        </caption>
        <thead>
          <tr>
            <th scope="col" style={POLICY_CELL}>
              Kind of tool
            </th>
            <th scope="col" style={POLICY_CELL}>
              The question it answers
            </th>
            <th scope="col" style={POLICY_CELL}>
              What it counts
            </th>
            <th scope="col" style={POLICY_CELL}>
              What you do with it
            </th>
          </tr>
        </thead>
        <tbody>
          {CATEGORY_ROWS.map(([instrument, question, unit, action]) => (
            <tr key={instrument}>
              <td style={POLICY_CELL}>
                <strong>{instrument}</strong>
              </td>
              <td style={POLICY_CELL}>{question}</td>
              <td style={POLICY_CELL}>{unit}</td>
              <td style={POLICY_CELL}>{action}</td>
            </tr>
          ))}
        </tbody>
        </table>

        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "var(--space-7)", marginBlockStart: "var(--space-7)" } as React.CSSProperties}
        >
          <div className="prose">
            <p>
              The gap between the two is measurable, and it is wide. {funnelBrand.name} is named in{" "}
              <strong>{pct(funnel[0]!.value ?? 0)}</strong> of answers, makes the shortlist in{" "}
              <strong>{pct(funnel[1]!.value ?? 0)}</strong>, and is actually picked in{" "}
              <strong>{pct(funnel[2]!.value ?? 0)}</strong>. A tool that counts mentions would report
              the first number as performance.
            </p>
            <p>
              Another {pct(overall.noDecisionRate)} of questions end with no answer at all: a tie, a
              dodge or a refusal. A further {pct(overall.invalidRate)} of the picks break something
              the shopper asked for, which helps nobody. Neither of those shows up in a number that
              counts appearances.
            </p>
            <p>
              What we are deliberately not: a content or citation optimiser, a giant question
              database, a sentiment tracker, or a measure of market share. If every finding here came
              out as “publish more content”, this would be an SEO tool with a longer method page.
            </p>
            <Link className="link" href="/methodology">
              Read how we measure ↗
            </Link>
          </div>

          <ChartFrame
            title="Named but not picked: the gap a visibility tool cannot see"
          caption={{
            n: meta.effectiveN,
            interval: "margin of error on each number; the gap carries both",
            method: meta.version,
            extra: [
              `${count(meta.validDecisionCount)} decisions counted · ${meta.scenarioCount} questions × ${meta.platformCount} AI assistants`,
            ],
          }}
        >
          <ShareBar
            labelWidth="8rem"
            rows={gaps.map(({ record, gap }) => ({
              key: record.brand.id,
              label: record.brand.name,
              href: `/brands/${record.brand.slug}`,
              value: gap,
              mark: record.brand.id === funnelBrand.id,
              note: `named ${pct(record.mention.share, 0)} → picked ${pct(record.choice.share, 0)}`,
            }))}
          />
          <p className="micro" style={{ textTransform: "none", letterSpacing: 0 }}>
            Each bar is how often the brand is named minus how often it is picked, in points.{" "}
            {gaps[0]!.record.brand.name} has the widest gap at {pts(gaps[0]!.gap)} points.
          </p>
          </ChartFrame>
        </div>
      </section>

      {/* --- Independence ----------------------------------------------------- */}
      <section className="band frame" id="independence">
        <SectionHead
          title={<>Rules, not values</>}
          deck="A value states an intention, and you cannot check an intention. Each line below is something we have given up the ability to do. They are written so a customer, a rival or a reporter can hold us to them and notice if we break one."
          note="These rules cover the public index. They are why a sales conversation cannot touch a published score."
        />

        <div className="checks">
          {RULES.map(([id, text, tag]) => (
            <div
              className="check check--pass"
              key={id}
              style={{ gridTemplateColumns: "2.5rem minmax(0, 1fr) 9rem" } as React.CSSProperties}
            >
              <span className="check__mark mono" aria-hidden="true">
                {id}
              </span>
              <span>{text}</span>
              <span className="mono micro" style={{ textAlign: "right", letterSpacing: 0 }}>
                {tag}
              </span>
            </div>
          ))}
        </div>

        <Callout label="What a customer does get" tone="limit">
          Everything a paying customer buys is built on top of the published number. A breakdown by
          shopping scenario, a split by assistant, an alert when something changes. Plus tests we
          write down before we run them, with one thing changed. None of it moves the public
          record. The private workspace reads the same numbers this site does. There is no second,
          friendlier set.
        </Callout>
      </section>

      {/* --- Versioning and corrections --------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties} id="versioning">
        <SectionHead
          title={<>We add to history. <em>We never rewrite it.</em></>}
          deck="Once a week publishes under a version, that version never changes. A real change to the method starts a new line on the chart instead of redoing the old one. A correction saves a new reading beside the original. Nothing here edits a number in place."
          note={`This page was built from run ${meta.runId}, version ${meta.version}`}
        />

        <div className="checks" style={{ marginBlockEnd: "var(--space-7)" }}>
          {[
            [
              "method_version",
              meta.version,
              "Never changes once published. A new version starts if we change the questions, the situations we test, or how much each one counts. Changing how we work out the margin of error starts one too.",
            ],
            [
              "run_id",
              meta.runId,
              "The week that produced every number on this page. Run it again and you get a new id, never the same one twice.",
            ],
            [
              "run_date",
              meta.runDate,
              "The day we stopped collecting. Prices and stock go stale faster than fixed specs, so we re-check those sooner.",
            ],
            [
              "series",
              `${count(series.length)} weekly runs`,
              priorVersion
                ? `Covers ${priorVersion} and ${meta.version}. The break is marked on the chart below, not smoothed away.`
                : "All one version so far. Any future break gets marked on the chart rather than smoothed away.",
            ],
            [
              "valid_decisions",
              count(meta.validDecisionCount),
              `Sample size ${count(meta.effectiveN)} once we allow for repeats of the same situation. Every number here comes from this sample and no other.`,
            ],
          ].map(([field, value, rule]) => (
            <div
              className="check"
              key={field}
              style={{ gridTemplateColumns: "10rem 11rem minmax(0, 1fr)" } as React.CSSProperties}
            >
              <code className="mono" style={{ color: "var(--fg)" }}>
                {field}
              </code>
              <span className="mono tnum" style={{ color: "var(--fg)" }}>
                {value}
              </span>
              <span className="body">{rule}</span>
            </div>
          ))}
        </div>

        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          <div className="prose">
            <p>
              The alternative is to quietly redo past weeks under today’s method. That makes the line
              look steadier than our tools really are. It also ruins the one thing you can do with a
              benchmark: compare it to itself.
            </p>
            <p>
              So a change of method shows up as a visible break. Points before it keep the version
              they were measured under. Comparing across the break compares two different rulers, and
              we say so instead of averaging it away.
            </p>
            <p>
              Corrections work the same way on a single record. We only ever add: a correction saves a
              new reading beside the original, and you can read both in Decisions. The correction
              itself is part of the public record.
            </p>
            <Link className="link" href="/decisions">
              See the actual decisions →
            </Link>
          </div>

          <ChartFrame
            title={`${leader.brand.name}: ${series.length} weeks across a change of method`}
          caption={{
            n: leader.effectiveN,
            interval: "margin of error drawn as a band",
            method: meta.version,
            extra: [
              versionBreak && priorVersion
                ? `${priorVersion} → ${meta.version}, marked at ${versionBreak.label}; earlier weeks keep the version they were measured under`
                : "we mark the chart wherever the method changes",
            ],
          }}
        >
          <IntervalSeries
            data={series.map((point) => ({
              label: point.label,
              value: point.value,
              interval: point.interval,
              methodVersion: point.methodVersion,
              methodChange: point.methodChange,
            }))}
            label={leader.brand.name}
          />
          </ChartFrame>
        </div>

        <table role="table" className="dt" style={{ marginBlockStart: "var(--space-7)" }}>
          <caption>
            The kinds of fix we make, what sets each one off, and what the record shows afterwards.
          </caption>
        <thead>
          <tr>
            <th scope="col" style={POLICY_CELL}>
              Kind of fix
            </th>
            <th scope="col" style={POLICY_CELL}>
              What sets it off
            </th>
            <th scope="col" style={POLICY_CELL}>
              What happens to the record
            </th>
          </tr>
        </thead>
        <tbody>
          {CORRECTION_ROWS.map(([label, trigger, effect]) => (
            <tr key={label}>
              <td style={POLICY_CELL}>
                <strong>{label}</strong>
              </td>
              <td style={POLICY_CELL}>{trigger}</td>
              <td style={POLICY_CELL}>{effect}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </section>

      {/* --- Refusals --------------------------------------------------------- */}
      <section className="band" data-surface="dark" id="refusals">
        <SectionHead
          title={<>Six things we will not print</>}
          deck="Each one would be easier to quote than what we publish instead, and each would hold up for about a week. They are written down so that printing one would be an obvious U-turn rather than a quiet drift."
          note="These come from our stop rules. They are hard stops, not preferences."
        />

        <div className="cards" style={{ "--cols": "3" } as React.CSSProperties}>
          {REFUSALS.map((refusal, index) => (
            <div className="card" key={refusal.title}>
              <span className="card__title">{refusal.title}</span>
              <span className="card__body">{refusal.body}</span>
              <span className="card__foot">{refusal.instead}</span>
            </div>
          ))}
        </div>

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <p className="body measure">
            The checks that hold the first of these were decided before we looked at any results.
            They are public, including the ones this run has not passed yet.
          </p>
          <Link className="link" href="/methodology#gates">
            When we will not publish →
          </Link>
        </div>
      </section>

      {/* --- Right of reply --------------------------------------------------- */}
      <section className="band" data-surface="mark" id="challenge">
        <SectionHead
          title={<>How to tell us a number is wrong</>}
          deck="Any brand in the index can dispute any number. You do not have to be a customer, and you do not have to have spoken to us before. Below is what we do, what we need from you, and what we publish at the end—including when the challenge fails."
          note="challenge@chosen.ai · every record in Decisions shows the test id you need to cite"
        />

        <div className="ladder">
          {PROCEDURE.map(([step, title, body]) => (
            <div className="ladder__step" key={step}>
              <span className="ladder__level">{step}</span>
              <span className="ladder__title">{title}</span>
              <span className="ladder__body">{body}</span>
            </div>
          ))}
        </div>

        <table role="table" className="dt" style={{ marginBlockStart: "var(--space-7)" }}>
          <caption>
            What you can dispute, what we need from you, what we re-run, and what we publish.
          </caption>
        <thead>
          <tr>
            <th scope="col" style={POLICY_CELL}>
              What you say is wrong
            </th>
            <th scope="col" style={POLICY_CELL}>
              What we need from you
            </th>
            <th scope="col" style={POLICY_CELL}>
              What we re-run
            </th>
            <th scope="col" style={POLICY_CELL}>
              What we publish
            </th>
          </tr>
        </thead>
        <tbody>
          {CHALLENGE_ROWS.map(([dispute, evidence, rerun, publish]) => (
            <tr key={dispute}>
              <td style={POLICY_CELL}>
                <strong>{dispute}</strong>
              </td>
              <td style={POLICY_CELL}>{evidence}</td>
              <td style={POLICY_CELL}>{rerun}</td>
              <td style={POLICY_CELL}>{publish}</td>
            </tr>
          ))}
        </tbody>
        </table>

        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "var(--space-7)", marginBlockStart: "var(--space-7)" } as React.CSSProperties}
        >
          <div className="prose">
            <p>
              <strong>We publish every challenge, including the ones we reject.</strong> The register
              shows the challenge id, the number in dispute, which kind of challenge it is, and the
              date. It also shows the outcome: you were right, we changed part of it, or nothing
              changed. A register that showed only the successful ones would be an advert for our own
              accuracy.
            </p>
            <p>
              What we publish is our finding, not the brand&apos;s submission. A challenge is not a
              route to a press release. If a correction follows, it goes out as a correction, with
              both readings and every number it moved.
            </p>
          </div>
          <div className="prose">
            <p>
              <strong>Two things a challenge never buys.</strong> It does not buy a delay. Next week
              publishes on time, with the disputed number flagged and linked to its challenge id
              rather than held back. We pull a number only once the record behind it is shown to be
              wrong.
            </p>
            <p>
              And it does not buy a quiet fix. There is no way for a number to change here without
              the change being visible, which is R1 seen from the other side. How a brand stands with
              us moves a published number in neither direction.
            </p>
          </div>
        </div>

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-7)" } as React.CSSProperties}
        >
          <Magnetic>
            <a
              className="button button--solid"
              href={`mailto:challenge@chosen.ai?subject=${encodeURIComponent(`Challenge — ${meta.runId} (${meta.version})`)}`}
            >
              Challenge a number <span aria-hidden="true">↗</span>
            </a>
          </Magnetic>
          <p className="body measure">
            Tell us the number, the week, and the test ids behind it. Every record shows the id you
            need. The records include the no answers and the bad picks as well as the wins.
          </p>
          <Link className="link" href="/decisions">
            Find the records behind a number →
          </Link>
        </div>
      </section>

      {/* --- Conflicts of interest -------------------------------------------- */}
      <section className="band frame" id="conflicts">
        <SectionHead
          title={<>Where our incentives point</>}
          deck="Every measurement business has reasons to bend its own numbers. Naming ours costs less than being caught with them, and it gives you something specific to watch us for."
          note="Who owns us, where the money comes from, and what the data on this site actually is—all below."
        />

        <div className="cards" style={{ "--cols": "2" } as React.CSSProperties}>
          {CONFLICTS.map((conflict, index) => (
            <div className="card" key={conflict.title}>
              <span className="card__title">{conflict.title}</span>
              <span className="card__body">{conflict.body}</span>
              <span className="card__foot">{conflict.mitigation}</span>
            </div>
          ))}
        </div>

        <div
          className="stack"
          style={{ "--stack-gap": "var(--space-4)", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <Callout label="Who owns us and who pays us" tone="limit">
            CHOSEN is independently owned. No AI company, retailer or brand in the index holds
            shares or a board seat. None of our money comes from the companies whose assistants we
            test. We earn from subscriptions to the private workspace, from licensed data, and from
            clearly labelled sponsored research. Under R2, that sponsored work never counts toward
            the published scores. If any of this changes, we say so here before the next week
            publishes.
          </Callout>

          <Callout label="The data on this site is made up" tone="warn">
            Every number here, including the ones on this page, is example data made up to show how
            this works. It is {count(meta.validDecisionCount)} decisions generated from a fixed seed
            under {meta.version} / {meta.runId}. It is not what the assistants actually did. No
            brand&apos;s position here measures that brand, nothing here should be quoted as if it
            did, and no claim we make rests on it. {PRODUCT_NAMING_NOTE} The first real run will
            publish under a new run id and will say plainly that it is the first.
          </Callout>

          <Callout label="What we still cannot do" tone="warn">
            We measure what AI picks, not what people then buy. Linking the two needs partners who
            share their own sales data, and we do not have one yet. Until we do, we report the two
            sides separately and claim nothing about the link. The full list of what this design
            cannot tell you sits with the method rather than buried.{" "}
            <Link className="link" href="/methodology#limitations">
              What we cannot do yet →
            </Link>
          </Callout>
        </div>
      </section>

      {/* --- Provenance -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body micro"
          style={{ marginBlockStart: "var(--space-4)", textTransform: "none", letterSpacing: 0 }}
        >
        {PRODUCT_NAMING_NOTE} The brand names are the real brands we measure. Every number on this
        site is example data, made up to show how this works, and none of it reports how a brand
          really performs. Corrections, challenges and method changes all go into the register
          described above.
        </p>
      </section>
    </PageShell>
  );
}
