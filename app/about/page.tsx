import type { Metadata } from "next";
import Link from "next/link";
import { Callout, PageShell, SectionHead } from "@/components";
import { Band, Grid, Stack } from "@/components/layout";
import { Magnetic } from "@/components/motion/Magnetic";
import { count } from "@/lib/format";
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
 * Cell overrides for the two policy schedules on this page.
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

/** Independence written as forfeited capability. A value describes intent; a rule describes a limit. */
const RULES: Array<[string, string, string]> = [
  [
    "R1",
    "Paying us changes nothing in the public index: not the questions, not the situations we test, not how much each one counts, not who is included.",
    "not for sale",
  ],
  [
    "R2",
    "Sponsored work is labelled everywhere it appears and never counts toward a published score. You can pay us to ask a question. You cannot pay to get into the index.",
    "kept out",
  ],
  [
    "R3",
    "Taking part changes nothing about a brand’s public record. Claiming your page gives you the right to reply, not the right to edit. Walking away removes nothing we already measured.",
    "no effect",
  ],
  [
    "R4",
    "Badges never follow money. We issue one only against a live public record, carrying the category, country, dates, version, a link to check it and an expiry date.",
    "expires",
  ],
  [
    "R5",
    "Nobody outside the research team sees a week before we publish it — not the brands, not the assistants, not our own sales team. There is no early-access list.",
    "no early look",
  ],
  [
    "R6",
    "Nobody on the sales side can edit the scoring code, the situations or the weights. If you can sell a subscription, you cannot move a number. Permissions enforce that, not a promise.",
    "kept apart",
  ],
  [
    "R7",
    "What we saw and what we estimated are published as two different numbers. We never merge them, however much easier the merged number would be to quote.",
    "labelled",
  ],
];

/** The six refusals, each with what gets published in place of the refused thing. */
const REFUSALS: Array<[string, string, string]> = [
  [
    "A ranking published before our checks pass",
    "If the order flips when we reword a question, that is about our tools, not the brands.",
    "We publish the checks and hold the week until they pass.",
  ],
  [
    "Clicks from AI, sold as the whole effect of AI",
    "Referral data misses the shopper who asks, searches two days later and buys in a shop.",
    "Picks and clicks stay two numbers. We never add them together.",
  ],
  [
    "A sales lift number pulled out of a correlation",
    "",
    "The link, with what we controlled for. No single ROI number.",
  ],
  [
    "A badge you cannot check, that never expires",
    "",
    "Every badge links to a record and stops checking out when it expires.",
  ],
  [
    "Blaming a model version for what an app did",
    "We watch an app in one mode at one moment. What answers behind it is not ours to name.",
    "The app, the mode and the version we saw, word for word.",
  ],
  [
    "A number without its sample size, margin of error and version",
    "",
    "All three on every number we publish.",
  ],
];

/**
 * What a brand can dispute, what we need, and what the record shows afterwards.
 *
 * docs/02-evaluation-standard.md §4: raw artefacts are append-only and a correction creates a new
 * extraction version rather than editing the old one. The last row is deliberately a refusal — a
 * procedure that appears to accept everything accepts nothing in particular.
 */
const CHALLENGE_ROWS: Array<[string, string, string]> = [
  [
    "We read a record wrong",
    "The test id and the field, copied from Decisions. Nothing else: we already hold the saved answer.",
    "We read the saved answer again and save the new reading beside the old one. Both stay visible.",
  ],
  [
    "A product fact is wrong",
    "A dated source that contradicts what we recorded at the time: a spec sheet, a price page, a stock feed.",
    "We re-check it and re-run the requirement checks on every test that used it, including the ones your brand won. That week republishes with a correction note.",
  ],
  [
    "The requirement is wrong",
    "A case that a situation asks for something no real shopper would, or leaves out something they always would.",
    "Nothing is re-scored while we review it. If we agree, the situation changes in a new version and starts a new line rather than editing this one.",
  ],
  [
    "The number would not come out the same twice",
    "Nothing. You are asking us to measure again rather than saying the record is wrong.",
    "We run those cases again next week, more times each, and print the new spread beside the original whether or not they agree.",
  ],
  [
    "The ranking is unfair",
    "Not accepted as a challenge to a number: it argues with what we chose to measure, not with the record.",
    "Nothing is re-run. We still log what you sent, and if it arrived alongside a sales conversation, we log that too.",
  ],
];

/** The incentives that cut against the measurement, and the specific thing that holds each one. */
const CONFLICTS: Array<{ title: string; body: string; mitigation: string }> = [
  {
    title: "We sell to the brands we score",
    body:
      "The companies that buy our private workspace are companies in the public index.",
    mitigation: "Held by R1, R3, R5, R6, and by there being one set of numbers rather than two.",
  },
  {
    title: "We sell the diagnosis of a problem we get to define",
    body:
      "We decide what counts as a decision and how much each situation counts — and we gain if the problem looks big.",
    mitigation: "Held by publishing the situations, the method, the records and the limits.",
  },
  {
    title: "Attention rewards drama",
    body:
      "A benchmark that reports big weekly swings gets quoted, so the pull is to call a change early.",
    mitigation: "Held by calling a change only when it beats the margin of error and a size that would matter, and by publishing what we decline to call.",
  },
  {
    title: "We measure companies we may need something from",
    body:
      "The assistants we test are made by companies that set the terms we work under.",
    mitigation: "Held by giving no assistant maker an early look, and by publishing any rule that limits what we can test rather than shrinking the tests to fit.",
  },
];

export default function About() {
  const { meta } = getBenchmark();

  return (
    <PageShell current="about">
      {/* --- Hero ------------------------------------------------------------ */}
      <Band pad="tight" gap={6}>
        <Stack gap={5}>
          <div>
            <h1 className="display-2">
              A number is only
              <br />
              worth publishing if
              <br />
              <em>someone can check it.</em>
            </h1>
          </div>
          {/* The hand-written provenance stamp that stood beside this lead — the corpus
              counted out in monospace — was the same line the methodology hero carried, and the
              footer already states the version, the run and the date once for the site. The
              scale of the corpus is stated where it does work: on the methodology page, beside
              the uncertainty it constrains, and in the caption under every chart. */}
          <Stack gap={4}>
            <p className="lead measure">
              CHOSEN counts which products AI assistants pick when a shopper asks what to buy. We
              are independent of the brands and of the assistants. This page is the part you
              cannot take on trust: what money cannot buy here, what we refuse to print, and how
              to tell us a number is wrong.
            </p>
            {/* A `.row` because the Stack lays its children out in a column: a bare link there
                stretches to the full frame and takes its hit area with it. */}
            <div className="row">
              <Link className="link" href="/methodology">
                How the counting works →
              </Link>
            </div>
          </Stack>
        </Stack>
      </Band>

      {/* --- Independence and refusals ----------------------------------------- */}
      <Band surface="sunken" width="bleed" id="independence">
        <SectionHead
          title={<>Rules, not values</>}
          deck="A value states an intention, and you cannot check an intention. Every line here is something we have given up the ability to do."
          note="Why a sales conversation cannot touch a published score."
        />

        <div className="checks">
          {RULES.map(([id, text, tag]) => (
            <div
              className="check check--pass"
              key={id}
              style={{ gridTemplateColumns: "2.5rem minmax(0, 1fr)" } as React.CSSProperties}
            >
              <span className="check__mark mono" aria-hidden="true">
                {id}
              </span>
              <span className="row row--between row--wrap">
                <span style={{ flex: "1 1 22rem" }}>{text}</span>
                <span className="mono micro" style={{ letterSpacing: 0 }}>
                  {tag}
                </span>
              </span>
            </div>
          ))}
        </div>

        <Callout label="What a customer does get" tone="limit">
          A breakdown by shopping situation, a split by assistant, an alert when something
          changes, tests written down before they run — all of it sitting on top of the published
          number. The private workspace reads the same numbers this site does. There is no second,
          friendlier set.
        </Callout>

        <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
          <h3 className="display-4" id="refusals">
            Six things we will not print
          </h3>
          <p className="body measure">
            Each would be easier to quote than what we publish instead, and each would hold up for
            about a week. These are hard stops, not preferences.
          </p>
        </div>

        <table role="table" className="dt">
          <caption className="visually-hidden">
            What we will not print, and what we publish in its place
          </caption>
          <thead>
            <tr>
              <th scope="col" style={POLICY_CELL}>
                What we will not print
              </th>
              <th scope="col" style={POLICY_CELL}>
                What we publish instead
              </th>
            </tr>
          </thead>
          <tbody>
            {REFUSALS.map(([title, why, instead]) => (
              <tr key={title}>
                <td style={POLICY_CELL}>
                  <strong>{title}</strong>
                  {why ? (
                    <>
                      <br />
                      {why}
                    </>
                  ) : null}
                </td>
                <td style={POLICY_CELL}>{instead}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="row row--between row--wrap">
          <p className="body measure">
            The checks that hold the first of these were fixed before we looked at any results,
            and they are public — including the ones this run has not passed.
          </p>
          <Link className="link" href="/methodology#gates">
            When we will not publish →
          </Link>
        </div>
      </Band>

      {/* --- Corrections and the right of reply --------------------------------

        This was a full-bleed filled-blue panel. Nothing in it is an announcement: it is a
        schedule of what happens when a brand says a number is wrong, and a saturated ground
        under a policy table only made the table harder to read. It is page content now.
      */}
      <Band id="challenge">
        <SectionHead
          title={<>We add to the record. <em>We never rewrite it.</em></>}
          deck="A correction saves a new reading beside the original. The original stays and both are in Decisions. Any brand can start one: no fee, no account, no need to be a customer."
          note="challenge@chosen.ai · every record in Decisions shows the test id you need to cite"
        />

        <Stack gap={7}>
          <table role="table" className="dt">
            <caption>
              We reply within three working days and sort your challenge into one of these rows.
              Research does that, not sales. It goes into the public register at that point with
              an id, and the outcome is published within fifteen working days — including the
              challenges we reject.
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
                  What we do, and what the record shows
                </th>
              </tr>
            </thead>
            <tbody>
              {CHALLENGE_ROWS.map(([dispute, evidence, outcome]) => (
                <tr key={dispute}>
                  <td style={POLICY_CELL}>
                    <strong>{dispute}</strong>
                  </td>
                  <td style={POLICY_CELL}>{evidence}</td>
                  <td style={POLICY_CELL}>{outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <Grid cols={2} gap={7}>
            <div className="prose">
              <p>
                <strong>What never changes.</strong> Once a week publishes under a version, that
                version never changes. A bug fix keeps the version number and still goes into that
                week’s log. Changing the questions, the situations, the weights or how we read
                answers starts a new version and a new line on the chart: the old line stops where
                it stopped and is never redone under the new rules. A brand or assistant joining or
                leaving starts from the next week, never backwards.
              </p>
            </div>
            <div className="prose">
              <p>
                <strong>What a challenge never buys.</strong> Not a delay: next week publishes on
                time with the disputed number flagged and linked to its id, and we pull a number
                only once the record behind it is shown to be wrong. Not a quiet fix: no number
                moves here without the move being visible, which is R1 from the other side. And not
                a press release — what we publish is our finding, not the brand’s submission. How
                far a re-run goes is fixed when we sort it and published then. If an outcome needs
                longer than fifteen days, the delay and the reason go out on the original date.
              </p>
            </div>
          </Grid>

          <div className="row row--between row--wrap">
            <Magnetic>
              <a
                className="button button--solid"
                href={`mailto:challenge@chosen.ai?subject=${encodeURIComponent(`Challenge — ${meta.runId} (${meta.version})`)}`}
              >
                Challenge a number <span aria-hidden="true">↗</span>
              </a>
            </Magnetic>
            <Link className="link" href="/decisions">
              Find the records behind a number →
            </Link>
          </div>
        </Stack>
      </Band>

      {/* --- Conflicts of interest -------------------------------------------- */}
      <Band id="conflicts" gap={5}>
        <SectionHead
          title={<>Where our incentives point</>}
          deck="Every measurement business has reasons to bend its own numbers. Naming ours gives you something specific to watch us for."
        />

        <Grid as="cards" cols={2}>
          {CONFLICTS.map((conflict) => (
            <div className="card" key={conflict.title}>
              <span className="card__title">{conflict.title}</span>
              <span className="card__body">{conflict.body}</span>
              <span className="card__foot">{conflict.mitigation}</span>
            </div>
          ))}
        </Grid>

        <Callout label="Who owns us and who pays us" tone="limit">
          CHOSEN is independently owned. No AI company, retailer or brand in the index holds shares
          or a board seat, and none of our money comes from the companies whose assistants we test.
          We earn from workspace subscriptions, licensed data, and clearly labelled sponsored
          research that under R2 never counts toward a published score. If that changes, we say so
          here before the next week publishes. We still cannot link what AI picks to what people
          then buy, so we report the two sides separately.{" "}
          <Link className="link" href="/methodology#limitations">
            What we cannot do yet →
          </Link>
        </Callout>

        <Callout label="The data on this site is made up" tone="warn">
          Every number here is example data: {count(meta.validDecisionCount)} decisions from a
          fixed seed under {meta.version} / {meta.runId}. It is not what the assistants did, no
          brand’s position here measures that brand, and no claim we make rests on it. The
          first real run will publish under a new run id and say plainly that it is the first.
        </Callout>

      </Band>
    </PageShell>
  );
}
