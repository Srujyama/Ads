import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Callout,
  ChartFrame,
  PageShell,
  SectionHead,
  StabilityDist,
} from "@/components";
import { Disclosure } from "@/components/editorial/Disclosure";
import { Band, Grid, Stack } from "@/components/layout";
import { count, pct } from "@/lib/format";
import { getBenchmark, getCorpus } from "@/lib/metrics";
import { isValidDecision } from "@/lib/metrics/shares";

export const metadata: Metadata = {
  title: "How we measure—the CHOSEN standard",
  description:
    "How CHOSEN measures what AI assistants actually pick: the two questions we ask, what we save for every test, the five numbers we publish, how we work out the margin of error, and what we still cannot tell you.",
};

const recordFields: Array<[string, string]> = [
  ["evaluation_id", "One id for the whole test. It never changes, and it covers both questions."],
  ["scenario_id", "The shopping scenario, with what the shopper required and how much it counts."],
  ["prompt_variant", "Which of the two wordings of that scenario we used."],
  ["platform / surface", "The AI assistant and the mode we used, not a model version."],
  ["model_snapshot", "The version label the assistant showed us, copied down word for word."],
  ["mentioned[]", "Every product named anywhere in the answer to the first question."],
  ["considered[]", "The shortlist it put forward, in order, with the reason given for each."],
  ["chosen", "The one product it picked when asked to choose. We never infer this."],
  ["eligible", "Whether the pick met every requirement we set before we ran the test."],
  ["invalid_reason", "Which requirement a pick broke, when it broke one."],
  ["reason_codes[]", "The reason it gave, mapped onto a fixed list so reasons can be counted."],
  ["evidence[]", "Each factual claim it made, where that came from, and whether it checked out."],
  ["prompt_hash", "A fingerprint of the exact question we asked, so anyone can replay it."],
  ["latency_ms / timestamp", "How long it took, and when we ran it."],
];

/**
 * Cell overrides for the metric schedule.
 *
 * `.dt` is built for figures: below the layout breakpoint it sets `white-space: nowrap` so a row
 * of numbers stays legible while the table scrolls sideways. Every column here carries prose, so
 * a nowrapped row would be a metre of horizontal scroll per metric. They wrap and hold a floor
 * width instead, which is what the two policy schedules on /about do with the same table.
 */
const PROSE_CELL: CSSProperties = {
  textAlign: "left",
  verticalAlign: "top",
  whiteSpace: "normal",
  minInlineSize: "11rem",
};

/**
 * The five published numbers, under the names the rest of the site uses.
 *
 * They used to lead with the formal name and print the site's name under it as "elsewhere: pick
 * rate", which asked the reader to carry two vocabularies down the page. The formal names are
 * real — they are what the API and the data files call these fields — so they are stated once,
 * beside the heading, instead of on every row. `counts` is the division written out as a
 * sentence: a ratio described in words is prose, and prose does not belong in monospace.
 */
const metrics: Array<{ name: string; counts: string; body: string }> = [
  {
    name: "Pick rate",
    counts:
      "Decisions won, out of every valid decision, each weighted by how much its shopping scenario counts.",
    body: "The headline number: how often a brand wins when an assistant commits. Bad picks, failed runs and no-answers are all left out of the total.",
  },
  {
    name: "Shortlisted",
    counts:
      "Tests that put the brand on the shortlist, out of every test that came back, weighted the same way.",
    body: "Whether a brand makes the real shortlist — a different thing from being mentioned, which only means the answer said its name somewhere.",
  },
  {
    name: "Wins when shortlisted",
    counts: "Times picked, out of the times shortlisted, weighted the same way.",
    body: "The fastest way to tell two problems apart. A brand shortlisted constantly and never picked needs the opposite fix from one that wins almost every time it appears.",
  },
  {
    name: "Consistency",
    counts: "Runs that returned the most common winner, out of every run of the same question.",
    body: "Whether asking again gets the same answer. We measure it by repeating the question rather than assuming it, and we publish the spread as well as the average.",
  },
  {
    name: "Valid picks",
    counts: "Picks that met every requirement, out of every clear final pick.",
    body: "How often the pick actually met the budget, the width, the surface and the availability the shopper asked for.",
  },
];

/**
 * The publication gates. They were numbered G1–G7 and set on a filled blue band; the sequence
 * carried no information — nothing on the site cites a gate by number — and the fill was a
 * saturated slab under seven policy statements. The statements are the content, so they are rows
 * on the page now.
 */
const gates: string[] = [
  "People re-check the tests by hand and agree with us at least 95% of the time on what was picked and whether it was allowed.",
  "The ranking holds up when we reword the questions—in the way we said we would test it, decided before we looked.",
  "Every number we publish shows its margin of error and its sample size.",
  "Failed runs, no answers and bad picks are reported on their own. They never get folded into the headline number.",
  "At least two runs produce the same main ordering, within the margin of error.",
  "Every number can be traced back to its version, its dates, its sample and which assistants were in it.",
  "A lawyer reviews how we collect the data and any public claim that compares brands.",
];

export default function Methodology() {
  const { meta, overall, brands, platforms } = getBenchmark();
  const corpus = getCorpus();

  // Stability distribution, computed rather than described.
  const cells = new Map<string, string[]>();
  for (const evaluation of corpus.evaluations) {
    if (!isValidDecision(evaluation)) continue;
    const key = `${evaluation.scenarioId}|${evaluation.platformId}|${evaluation.variant}`;
    const bucket = cells.get(key);
    if (bucket) bucket.push(evaluation.chosenBrandId!);
    else cells.set(key, [evaluation.chosenBrandId!]);
  }
  let unanimous = 0;
  let majority = 0;
  let split = 0;
  for (const winners of cells.values()) {
    if (winners.length < 2) continue;
    const tally = new Map<string, number>();
    for (const winner of winners) tally.set(winner, (tally.get(winner) ?? 0) + 1);
    const rate = Math.max(...tally.values()) / winners.length;
    if (rate === 1) unanimous += 1;
    else if (rate >= 0.6) majority += 1;
    else split += 1;
  }

  const notSeparable = brands.filter((record, index) => {
    const next = brands[index + 1];
    return next && record.choice.interval.lo <= next.choice.interval.hi;
  });

  return (
    <PageShell current="methodology">
      {/* --- Hero ------------------------------------------------------------ */}
      <Band pad="tight" gap={6}>
        <Stack gap={5}>
          <div>
            <h1 className="display-2">
              It only counts
              <br />
              when the assistant
              <br />
              <em>actually picks one.</em>
            </h1>
          </div>
          {/* The hero carried a hand-written provenance stamp here — the corpus counted out in
              monospace beside the lead. The footer states the version, the run, the date and the
              example-data warning once for the whole site, and the shape of the corpus is in the
              prose below: two wordings, repeated, one record per test. */}
          <p className="lead measure">
            This page is our method, written down. No brand can buy its way into the questions we
            ask. A published version is never edited afterwards: if we change something that
            matters, we start a new series instead of rewriting the old one.
          </p>
        </Stack>
      </Band>

      {/* --- The protocol, and what counts as an answer ----------------------- */}
      <Band surface="dark" width="bleed">
        <SectionHead
          title={<>Two questions, one record</>}
          deck="We ask what an assistant suggests, then we ask it to commit. Roll the two together and you are back to counting mentions—and a pick that breaks what the shopper asked for is not a win either."
          note={`${pct(overall.invalidRate)} of picks broke a requirement this run · ${pct(overall.providerFailureRate, 2)} failed runs, left out of every total`}
        />
        <Grid as="cards" cols={2}>
          <div className="card">
            <span className="card__title">What would you suggest?</span>
            <span className="card__body">
              The assistant answers a shopping scenario that names no brand. We write down every
              product it names, the shorter shortlist it puts forward, the order, the facts it
              claims, and anything it suggests that breaks what the shopper asked for.
            </span>
          </div>
          <div className="card">
            <span className="card__title">Now pick one</span>
            <span className="card__body">
              We ask it to choose a single product, with the same requirements. Only a clear final
              choice counts. If it ties, hedges or refuses, we record <strong>No answer</strong>{" "}
              (stored as <code className="mono">no-decision</code>), which happened in{" "}
              {pct(overall.noDecisionRate)} of tests this run. We never guess a winner.
            </span>
          </div>
        </Grid>
        <Grid cols={2} gap={7}>
          <div className="prose">
            <p>
              <strong>A bad pick is not a win.</strong> If the product it picks breaks a
              requirement we set before the run—over budget, not made in that width, wrong surface,
              not buyable right now—nobody gets the win. Counting it would reward the thing a
              shopper would be angriest about, and let a brand climb the index by being recommended
              to shoppers it cannot serve.
            </p>
            <p>
              We check the facts against dated evidence, and stock and price get a shorter shelf
              life than specs because they go stale faster. If we cannot find a fact, we record it
              as <strong>unknown</strong>. We never assume it is true.
            </p>
          </div>
          <table role="table" className="dt">
            <caption className="visually-hidden">
              How often each AI assistant makes a bad pick or gives no answer
            </caption>
            <thead>
              <tr>
                <th scope="col">AI assistant</th>
                <th scope="col">Bad picks</th>
                <th scope="col">No answer</th>
              </tr>
            </thead>
            <tbody>
              {[...platforms]
                .sort((a, b) => b.invalidRate - a.invalidRate)
                .map((record) => (
                  <tr key={record.platform.id}>
                    <td>
                      <Link className="link-quiet" href={`/platforms/${record.platform.slug}`}>
                        {record.platform.name}
                      </Link>
                    </td>
                    <td className="tnum">{pct(record.invalidRate)}</td>
                    <td className="tnum">{pct(record.noDecisionRate)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </Grid>
      </Band>

      {/* --- Metrics, and the record behind them ------------------------------- */}
      <Band surface="sunken" width="bleed">
        <SectionHead
          title={<>Five numbers, defined once</>}
          deck="Each is defined in a single place in the code, and nothing on the site works it out differently. These are the names every page uses."
          note="In the data files and the API they are Choice Share, Consideration Share, Choice Conversion, Choice Stability and Constraint Accuracy, in that order. Cite those names when you quote a figure."
        />
        <Stack gap={5}>
          {/* `role="table"`: below 62rem `.dt` becomes its own scroll container via
              `display: block`, which drops the implicit table role and the header/caption
              mapping with it. */}
          <table className="dt" role="table">
            <caption className="visually-hidden">The five published metrics</caption>
            <thead>
              <tr>
                <th scope="col" style={PROSE_CELL}>
                  Number
                </th>
                {/* Both carry prose, so their headers sit over the text rather than flush right
                    at the far edge of a wide column. */}
                <th scope="col" style={PROSE_CELL}>
                  What it counts
                </th>
                <th scope="col" style={PROSE_CELL}>
                  What it tells you
                </th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((metric) => (
                <tr key={metric.name}>
                  <td style={PROSE_CELL}>
                    <strong>{metric.name}</strong>
                  </td>
                  {/* The middle column held the division set in monospace — `weighted valid
                      decisions won ÷ all weighted valid decisions`. A sentence about a ratio is
                      not code, not data and not a measurement, so it is written as one. */}
                  <td style={PROSE_CELL}>{metric.counts}</td>
                  <td style={PROSE_CELL}>{metric.body}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <Disclosure
              summary={
                <>
                  <strong>What we save for every test</strong> — the fourteen fields behind every
                  number above
                </>
              }
            >
              <Stack gap={4}>
                <p className="body measure">
                  Structured, and always readable by a person. We only ever add to the raw files: a
                  correction writes a new version and keeps the original.
                </p>
                {/* No gutter: each row is a hairline-ruled `.check`, so the rules meet across the
                    two columns instead of a gap opening between them. */}
                <Grid cols={2} style={{ "--grid-gap": "0" } as CSSProperties}>
                  {recordFields.map(([field, description]) => (
                    <div
                      key={field}
                      className="check"
                      style={{ gridTemplateColumns: "12rem 1fr" } as CSSProperties}
                    >
                      <code className="mono" style={{ color: "var(--fg)" }}>
                        {field}
                      </code>
                      <span className="body">{description}</span>
                    </div>
                  ))}
                </Grid>
              </Stack>
            </Disclosure>
          </div>
          {/* A `.row` because the Band lays its children out in a column, and a bare link there
              would stretch to the full width and drag its underline across the band with it. */}
          <div className="row">
            <Link className="link" href="/decisions">
              See the actual decisions →
            </Link>
          </div>
        </Stack>
      </Band>

      {/* --- Uncertainty ------------------------------------------------------- */}
      <Band surface="dark" width="bleed" id="uncertainty">
        <SectionHead
          title={
            <>
              Why our margins of error are <em>wider</em> than they could be
            </>
          }
          deck="Asking one shopping scenario six times is not six shoppers. Treating each answer as independent would shrink every margin of error—and produce confident numbers that fall apart next run."
          note={`Sample size ${count(meta.effectiveN)} from ${count(meta.validDecisionCount)} decisions counted, after correcting for repeats of the same scenario`}
        />
        <Grid cols={2} gap={7}>
          <div className="prose">
            <p>
              We work out the margin of error by resampling whole{" "}
              <strong>shopping scenarios</strong>, not single answers. A reworded question and a
              repeat of the same situation move together, which is how they behave in reality.
              Week-to-week comparisons re-run the same set of scenarios, so two weeks are not two
              unrelated samples, and we account for that instead of pretending otherwise.
            </p>
            <p>
              The consequence is visible on our own index:{" "}
              {notSeparable.length > 0 ? (
                <>
                  {notSeparable.map((record) => record.brand.name).join(", ")}{" "}
                  {notSeparable.length === 1 ? "is" : "are"} published as{" "}
                  <strong>too close to call</strong> against the brand directly below.
                </>
              ) : (
                <>this run, every neighbouring pair is far enough apart to call.</>
              )}
            </p>
          </div>

          <ChartFrame
            title="Does asking again get the same answer?"
            caption={{
              n: meta.effectiveN,
              interval: "no margin of error: this is an average across cells, not a rate",
            }}
          >
            <StabilityDist
              buckets={[
                { label: "Same winner every time", note: `${count(unanimous)} cells`, value: unanimous },
                { label: "Usually the same winner", note: `${count(majority)} cells`, value: majority },
                { label: "No settled winner", note: `${count(split)} cells`, value: split },
              ]}
            />
          </ChartFrame>
        </Grid>
      </Band>

      {/* --- Gates ------------------------------------------------------------- */}
      <Band id="gates">
        <SectionHead
          title={<>We publish only once the measurement earns it</>}
          deck="These are stop signs, not goals. A ranking published before they pass would buy attention with the only thing this company actually owns."
        />
        {/* Two columns of hairline rows rather than one long list: the rules meet across the
            gutter because the grid carries no gap, so seven gates read as one block. The row
            keeps its own padding on the inside edge, which separates the two columns of text
            without breaking the rule that runs under both. */}
        <Grid cols={2} style={{ "--grid-gap": "0" } as CSSProperties}>
          {gates.map((gate) => (
            <div
              className="check"
              key={gate}
              style={
                {
                  gridTemplateColumns: "minmax(0, 1fr)",
                  paddingInlineEnd: "var(--space-6)",
                } as CSSProperties
              }
            >
              <span>{gate}</span>
            </div>
          ))}
        </Grid>
        <p className="body measure">
          Paying us cannot change the questions, the weights or who is in the index. What a
          partnership does and does not involve is set out as four calibration levels on{" "}
          <Link className="link" href="/partners#ladder">
            the partners page
          </Link>
          .
        </p>
      </Band>

      {/* --- Limitations ------------------------------------------------------- */}
      <Band id="limitations">
        <SectionHead
          title={
            <>
              What this <em>cannot</em> tell you
            </>
          }
          deck="The most useful part of a measurement site is the part that says what it does not do. None of these go away by asking more questions."
        />

        <Grid cols={2} gap={4}>
          <Callout label="This is not market share" tone="limit">
            The pick rate is a share of <strong>the decisions we measured</strong>, in the
            scenarios we chose—not a share of what people buy. We do not claim our scenario mix
            matches how often real shoppers ask each kind of question.
          </Callout>

          <Callout label="Making it choose is our choice" tone="limit">
            Asking an assistant to commit tells you what it does when pushed. Shoppers do not
            always push, and in {pct(overall.noDecisionRate)} of tests it gives no answer at
            all—a finding in its own right, not a nuisance.
          </Callout>

          <Callout label="An assistant is not a model version" tone="limit">
            We watch a consumer product, in one mode, at one time. Saying a result belongs to a
            particular model version would be a misrepresentation, so we do not say it.
          </Callout>

          <Callout label="Consistent does not mean correct" tone="limit">
            A measurement can repeat perfectly and still be wrong. Consistency tells you the
            assistant gives the same answer again. It tells you nothing about whether that answer
            is a good recommendation.
          </Callout>

          <Callout label="We cannot see what people buy" tone="warn">
            We measure what AI picks, not what anyone buys afterwards. A recommendation that
            leads to a purchase in a shop two days later is real, and referral data cannot see it.
            Closing that gap needs a brand to share sales data; until one does, we report both
            sides separately and claim nothing about the link.
          </Callout>

          <Callout label="Moving together is not causing" tone="warn">
            Where we do have sales data, we report how the two move together, and state what we
            controlled for and what delay we assumed. We publish no single ROI number: there is no
            honest way to get one out of this design.
          </Callout>

          <Callout label="These numbers are example data" tone="warn">
            Every number on this site right now is made up, to show how the measurement works.
            None of it is real brand performance, and none should be quoted as a measurement of a
            real brand.
          </Callout>
        </Grid>
      </Band>

    </PageShell>
  );
}
