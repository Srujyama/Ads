import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  PageShell,
  ProvenanceStamp,
  SectionHead,
  StabilityDist,
} from "@/components";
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

const metrics: Array<{ name: string; formula: string; body: string }> = [
  {
    name: "Choice Share",
    formula: "weighted valid decisions won ÷ all weighted valid decisions",
    body: "Everywhere else on the site this is the pick rate. It is the headline number. Bad picks do not count as wins. Failed runs and tests where the assistant gave no answer are left out of the total. It is a share of the decisions we measured, never a share of the market.",
  },
  {
    name: "Consideration Share",
    formula: "weighted evaluations shortlisted ÷ weighted live evaluations",
    body: "Everywhere else on the site this is shortlisted. It asks whether a brand makes the real shortlist. That is a different thing from being mentioned, which only means the answer said its name somewhere.",
  },
  {
    name: "Choice Conversion",
    formula: "weighted times chosen ÷ weighted times considered",
    body: "Everywhere else on the site this is wins when shortlisted. It is the fastest way to tell two problems apart. A brand that gets shortlisted constantly and never picked needs the opposite fix from one that wins almost every time it appears.",
  },
  {
    name: "Choice Stability",
    formula: "modal winner repeats ÷ equivalent runs",
    body: "Everywhere else on the site this is consistency. We measure it by asking the same question again, not by assuming it. We publish the spread as well as the average. A benchmark where a few questions never settle is a different instrument from one where every question wobbles a little.",
  },
  {
    name: "Constraint Accuracy",
    formula: "valid chosen ÷ all explicit chosen",
    body: "Everywhere else on the site this is valid picks. It is how often the pick actually met the budget, the width, the surface and the availability the shopper asked for. A shoe recommended to someone it cannot fit has not won anything.",
  },
];

const gates: Array<[string, string]> = [
  ["G1", "People re-check the tests by hand and agree with us at least 95% of the time on what was picked and whether it was allowed."],
  ["G2", "The ranking holds up when we reword the questions—in the way we said we would test it, decided before we looked."],
  ["G3", "Every number we publish shows its margin of error and its sample size."],
  ["G4", "Failed runs, no answers and bad picks are reported on their own. They never get folded into the headline number."],
  ["G5", "At least two runs produce the same main ordering, within the margin of error."],
  ["G6", "Every number can be traced back to its version, its dates, its sample and which assistants were in it."],
  ["G7", "A lawyer reviews how we collect the data and any public claim that compares brands."],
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
    <PageShell current="methodology" context="HOW WE MEASURE">
      {/* --- Hero ------------------------------------------------------------ */}
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "How we measure" }]} />
        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <div style={{ marginBlock: "var(--space-5)" }}>
            <h1 className="display-2">
              It only counts
              <br />
              when the assistant
              <br />
              <em>actually picks one.</em>
            </h1>
          </div>
          <div className="hero__lower">
            <p className="lead measure">
              This page is our method, written down. No brand can buy its way into the questions we
              ask. A published version is never edited afterwards. If we change something that
              matters, we start a new series instead of rewriting the old one.
            </p>
            <div className="stack">
              <ProvenanceStamp variant="block" />
              <p className="mono" style={{ color: "var(--fg-subtle)" }}>
                {count(meta.evaluationCount)} tests · {meta.scenarioCount} questions ·{" "}
                {meta.platformCount} AI assistants · {meta.variantCount} wordings ×{" "}
                {meta.repeatCount} repeats
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* --- Two-stage protocol ---------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>Two questions, one record</>}
          deck="We ask what an assistant suggests, then we ask it to commit to one. Those are different things. Roll them together and you are back to counting mentions."
        />
        <div className="cards" style={{ "--cols": "2" } as React.CSSProperties}>
          <div className="card">
            <span className="card__title">What would you suggest?</span>
            <span className="card__body">
              The assistant answers a shopping scenario that names no brand. We write down every
              product it names, the shorter shortlist it puts forward, the order it puts them in,
              the facts it claims, and anything it suggests that breaks what the shopper asked for.
            </span>
          </div>
          <div className="card">
            <span className="card__title">Now pick one</span>
            <span className="card__body">
              We ask the assistant to choose a single product, with the same requirements. Only a
              clear final choice counts. If it ties, hedges or refuses, we record{" "}
              <strong>No answer</strong> (stored as <code className="mono">no-decision</code>). That
              happened in {pct(overall.noDecisionRate)} of tests this run. We never guess a winner.
            </span>
          </div>
        </div>
      </section>

      {/* --- Validity --------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>A bad pick is not a win</>}
          deck="If the product it picks breaks a requirement we set before the run, we record a bad pick and nobody gets the win. Over budget. Not made in that width. Wrong surface. Not buyable right now. Any one of those."
          note={`${pct(overall.invalidRate)} of picks this run · ${pct(overall.providerFailureRate, 2)} failed runs, left out of every total`}
        />
        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          <div className="prose">
            <p>
              Counting that as a win would reward the thing a shopper would be angriest about. It
              would also let a brand climb the index by being recommended for shoppers it cannot
              actually serve.
            </p>
            <p>
              We check the facts against dated evidence. Stock and price go stale faster than specs,
              so we give them a shorter shelf life. If we cannot find a fact, we record it as{" "}
              <strong>unknown</strong>. We never assume it is true.
            </p>
          </div>
          <table role="table" className="dt">
            <caption className="visually-hidden">How often each AI assistant makes a bad pick or gives no answer</caption>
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
        </div>
      </section>

      {/* --- The record -------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>What we save for every test</>}
          deck="Structured, and always readable by a person. We only ever add to the raw files. A correction writes a new version and keeps the original."
          note="Every number we publish comes from records like these. You can open them yourself."
        />
        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "0" } as React.CSSProperties}
        >
          {recordFields.map(([field, description]) => (
            <div
              key={field}
              className="check"
              style={{ gridTemplateColumns: "12rem 1fr" } as React.CSSProperties}
            >
              <code className="mono" style={{ color: "var(--fg)" }}>
                {field}
              </code>
              <span className="body">{description}</span>
            </div>
          ))}
        </div>
        <Link className="link" href="/decisions" style={{ marginBlockStart: "var(--space-6)" }}>
          See the actual decisions →
        </Link>
      </section>

      {/* --- Metrics ---------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>Five numbers, defined once</>}
          deck="These are the precise names. The rest of the site uses the plain name, given in each definition. Each one is defined in a single place in the code, and nothing on the site works it out differently."
        />
        <div className="cards" style={{ "--cols": "2" } as React.CSSProperties}>
          {metrics.map((metric, index) => (
            <div className="card" key={metric.name}>
              <span className="card__title">{metric.name}</span>
              <code className="mono" style={{ color: "var(--fg)", display: "block" }}>
                {metric.formula}
              </code>
              <span className="card__body">{metric.body}</span>
            </div>
          ))}
        </div>
      </section>

      {/* --- Uncertainty ------------------------------------------------------- */}
      <section className="band" data-surface="dark" id="uncertainty">
        <SectionHead
          title={<>Why our margins of error are <em>wider</em> than they could be</>}
          deck="Asking one shopping scenario six times is not six shoppers. Treating each answer as independent would shrink every margin of error a lot. It would also produce confident numbers that fall apart the next time we run."
          note={`Sample size ${count(meta.effectiveN)} from ${count(meta.validDecisionCount)} decisions counted, after correcting for repeats of the same scenario`}
        />
        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          <div className="prose">
            <p>
              We work out the margin of error by resampling whole <strong>shopping scenarios</strong>,
              not single answers. A reworded question and a repeat of the same situation move
              together, which is how they behave in reality. When we test a change, we run both
              versions over the <strong>same scenarios</strong> every time, so the comparison is
              like for like.
            </p>
            <p>
              Week-to-week comparisons re-run the same set of scenarios, so two weeks are not two
              unrelated samples. We account for that instead of pretending otherwise.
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
              method: meta.version,
              extra: [`${count(overall.stabilityCells)} cells · mean ${pct(overall.stability, 0)}`],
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
        </div>
      </section>

      {/* --- Gates ------------------------------------------------------------- */}
      <section className="band" data-surface="mark" id="gates">
        <SectionHead
          title={<>We publish only once the measurement earns it</>}
          deck="These are stop signs, not goals. A ranking published before they pass would buy attention with the only thing this company actually owns."
        />
        <div className="checks">
          {gates.map(([id, text]) => (
            <div className="check" key={id}>
              <span className="check__mark mono">{id}</span>
              <span>{text}</span>
              <span />
            </div>
          ))}
        </div>
      </section>

      {/* --- Limitations ------------------------------------------------------- */}
      <section className="band frame" id="limitations">
        <SectionHead
          title={<>What this <em>cannot</em> tell you</>}
          deck="The most useful part of a measurement site is the part that says what it does not do. None of these go away by asking more questions."
        />

        <div
          className="stack"
          style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}
        >
          <Callout label="This is not market share" tone="limit">
            The pick rate is a share of <strong>the decisions we measured</strong>, in the scenarios
            we chose. It is not a share of what people buy. We do not claim our mix of scenarios
            matches how often real shoppers ask each kind of question.
          </Callout>

          <Callout label="Making it choose is our choice" tone="limit">
            Asking an assistant to commit tells you what it does when pushed to decide. Shoppers do
            not always push. In {pct(overall.noDecisionRate)} of tests the assistant gives no answer
            at all. That number is a finding in its own right, not a nuisance.
          </Callout>

          <Callout label="An assistant is not a model version" tone="limit">
            We watch a consumer product, in one mode, at one time. Saying that a result belongs to a
            particular model version would be a misrepresentation, so we do not say it.
          </Callout>

          <Callout label="Consistent does not mean correct" tone="limit">
            A measurement can repeat perfectly and still be wrong. Consistency tells you the
            assistant gives the same answer again. It tells you nothing about whether that answer is
            a good recommendation.
          </Callout>

          <Callout label="We cannot see what people buy" tone="warn">
            We measure what AI picks. We do not measure what anyone buys afterwards. Traffic that
            arrives from an AI assistant is not the same thing as AI influence. A recommendation that
            leads to a search two days later and a purchase in a shop is real, and referral data
            cannot see it. Closing that gap needs a brand to share sales data with us. Until one
            does, we report the two sides separately and claim nothing about the link.
          </Callout>

          <Callout label="Moving together is not causing" tone="warn">
            Where we do have sales data, we report how the two move together, and we state what we
            controlled for and what delay we assumed. We do not publish a single ROI number. There is
            no honest way to get one out of this design.
          </Callout>

          <Callout label="These numbers are example data" tone="warn">
            Every number on this site right now is made up, to show how the measurement works. None
            of it is real brand performance. None of it should be quoted as a measurement of a real
            brand.
          </Callout>
        </div>
      </section>

      {/* --- Calibration ------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties} id="calibration">
        <SectionHead
          title={<>Four levels, starting with none</>}
          deck="Every brand sits at Level 0 already, because we publish the index whether or not a brand takes part. A partnership begins at Level 1, where nothing of the brand’s ever leaves the brand. Paying us cannot change the questions we ask, how they are weighted, or who is in the index."
        />
        <div className="ladder">
          {[
            ["Level 0", "Nothing shared", "We publish the index. The brand shares nothing with us."],
            ["Level 1", "The brand checks it privately", "We hand over the weekly numbers and the analysis. The brand’s own figures never leave the brand."],
            ["Level 2", "Totals only", "Weekly totals by channel and category. No customer records of any kind."],
            ["Level 3", "A read-only view", "We read one view the brand defines and controls, with the narrowest access that works."],
          ].map(([level, title, body]) => (
            <div className="ladder__step" key={level}>
              <span className="ladder__level">{level}</span>
              <span className="ladder__title">{title}</span>
              <span className="ladder__body">{body}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
      </section>
    </PageShell>
  );
}
