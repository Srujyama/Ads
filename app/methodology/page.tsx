import type { Metadata } from "next";
import { Figure } from "@/components/charts/Figure";
import { StabilityDist } from "@/components/charts/StabilityDist";
import { PageShell } from "@/components/chrome/PageShell";
import { GateList, type Gate } from "@/components/instrument/GateList";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";
import {
  COMMERCE_BASIS,
  COMMERCE_MODEL_VERSION,
  COMMERCE_SEED,
  getCommerceModel,
} from "@/lib/commerce";
import { count, pct } from "@/lib/format";
import { getBenchmark, getCorpus, separabilityFlags } from "@/lib/metrics";
import { isValidDecision } from "@/lib/metrics/shares";

/**
 * `/methodology` — rebuilt to §8.6 as amended by §14.
 *
 * ## A method is a specification, not an argument
 *
 * The page was 1,360 words: eleven paragraphs explaining the two-question protocol, a fourteen-row
 * field schedule with a sentence of gloss per field, five metric definitions written as three
 * sentences each, two paragraphs on clustering, seven gates as prose and seven limitation callouts.
 * §14.2 keeps real prose here — this is one of the two routes that exists to be read — but at
 * **180 words**, which buys roughly one sentence per step of the procedure and nothing else.
 *
 * So the walls of explanation became a **labelled procedure**: six numbered steps, each one line;
 * the five metrics as their own arithmetic rather than as descriptions of arithmetic (§14.4 — a
 * number is not text); the fourteen saved fields as the field names alone, because a reader who
 * needs `prompt_hash` explained needs the API page, not this one; the gates as `PASS`/`HOLD`
 * readings (§14.2: "the prose intro is deleted, PASS / HOLD rows are self-evident"); and the
 * limitations as five one-line limits.
 *
 * **What is NOT cut.** §14.2: the budget never cuts an uncertainty statement. The clustering step,
 * the figure's `n` and its uncertainty line, and the five limits all survive in full — they are
 * the reason the page exists. What went is every sentence that explained a limit a second time.
 *
 * ## Archetype D, not the §14.3 hero
 *
 * `/about` takes the `d0` hero rung because it has three words and no figure. This page is the
 * editorial archetype: `d2` heading, a lede at 38ch, and one figure the section is built around,
 * with the metadata (scenario count, assistants, wordings, repeats) in readouts rather than in the
 * lede. No bezels anywhere on the route — hairline rules and whitespace, per §8.6.
 *
 * ## This pass: the commerce methods note, and what the 180 words are FOR
 *
 * `docs/26-ai-commerce-measurement.md` (amendment) ships modelled traffic and purchase figures for
 * the demo, and asks this page to say how they are generated — *"this page is where a sceptic
 * goes"*. Measured by `node tools/type-rungs.mjs --route /methodology`, the route read **133 words
 * against a budget of 180**: 47 under, which is not slack to be defended but the allowance §14.2
 * granted this route on purpose (*"`/methodology` and `/research/[slug]` keep real prose — they
 * exist to be read"*). §09 spends 44 of it.
 *
 * | change | words |
 * |---|---|
 * | `Modelled commerce` heading | **+2** |
 * | `COMMERCE_BASIS`, rendered from `lib/commerce` — the model in one sentence | **+42** |
 * | the stamp, the seed, the series shape and the resolution rule (all readouts) | **0** |
 * | | **133 → ~177 / 180** |
 *
 * Nothing was deleted to pay for it, and that is the honest report: unlike `/about` (86/90) and
 * `/partners` (76/70), this route had the budget for the sentence. What it did not have was the
 * sentence, and a demo that ships modelled money without a methods page is the exact failure doc
 * 26's amendment is written to prevent.
 */

export const metadata: Metadata = {
  title: "How we measure—the CHOSEN standard",
  description:
    "The procedure that produces every number on this site: six steps, five metrics, the publication gates, and what the measurement cannot tell you.",
};

const WRAP = "mx-auto w-full max-w-(--container-shell) px-5";

/**
 * The procedure. One line per step, and the line states what is DONE, never why it matters.
 *
 * Step 06 is the clustering correction, which used to be two paragraphs under the heading "Why our
 * margins of error are wider than they could be". It is an uncertainty statement, so §14 protects
 * it — but a protected statement is not a licence to write it twice.
 */
const STEPS: Array<[code: string, step: string]> = [
  ["ASK", "A scenario naming no brand, two wordings."],
  ["RECORD", "Every product named, then the shortlist, in order."],
  ["FORCE", "Make it choose one. A hedge is no answer."],
  ["CHECK", "A pick that breaks a requirement is invalid."],
  ["REPEAT", "The same question again; does the winner return?"],
  ["RESAMPLE", "Intervals bootstrap whole scenarios, because repeats are not independent."],
];

/**
 * The five published numbers, as arithmetic.
 *
 * Each was three sentences: what it counts, what it tells you, and what it is called in the data
 * files. The division IS the definition, so the division is what is printed. The formal names
 * (Choice Share, Consideration Share, Choice Conversion, Choice Stability, Constraint Accuracy)
 * are in the API, which is where someone quoting a field name is already standing.
 */
const METRICS: Array<[name: string, formula: string]> = [
  ["Share of Choice", "WON ÷ VALID"],
  ["Shortlisted", "SHORTLISTED ÷ RETURNED"],
  ["Wins when shortlisted", "WON ÷ SHORTLISTED"],
  ["Consistency", "MODAL ÷ REPEATS"],
  ["Valid picks", "IN CONSTRAINTS ÷ PICKS"],
];

/**
 * The fourteen fields saved for every test, as field names.
 *
 * The gloss per field ran to 190 words and repeated the procedure above it — "chosen: the one
 * product it picked when asked to choose" under a step that already says exactly that. The names
 * are `ident`, not prose, and the shape they describe is served verbatim by the API.
 */
const FIELDS = [
  "evaluation_id",
  "scenario_id",
  "prompt_variant",
  "platform / surface",
  "model_snapshot",
  "mentioned[]",
  "considered[]",
  "chosen",
  "eligible",
  "invalid_reason",
  "reason_codes[]",
  "evidence[]",
  "prompt_hash",
  "latency_ms",
];

/** What the measurement cannot do. Each one is a limit, and §14 never cuts a limit. */
const LIMITS: string[] = [
  "A share of measured decisions, not of purchases.",
  "We force a choice; shoppers may not.",
  "One app, one mode — never a model version.",
  "Consistent is not correct.",
  "Picks and clicks stay two numbers.",
];

export default function Methodology() {
  const { meta, overall } = getBenchmark();
  const corpus = getCorpus();
  const commerce = getCommerceModel();

  /* The stability distribution, computed rather than described: how often a repeated question
     comes back with the same winner, bucketed by cell rather than averaged into one rate. */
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

  const ties = separabilityFlags().filter((value) => value === false).length;

  /* Every gate is COMPUTED against this run and labelled with the reading that decided it —
     `docs/05-failure-gates.md` evaluated, not asserted. A pilot method version fails the release
     gate by construction, which is why the status rail reads HOLD. */
  const gates: Gate[] = [
    {
      code: "STABILITY",
      label: `${pct(overall.stability)} / 80%`,
      passed: overall.stability >= 0.8,
    },
    {
      code: "VALIDITY",
      label: `${pct(overall.invalidRate)} / 2%`,
      passed: overall.invalidRate < 0.02,
    },
    { code: "SEPARATION", label: `${ties} tied / 0`, passed: ties === 0 },
    {
      code: "COVERAGE",
      label: `${pct(overall.noDecisionRate)} / 20%`,
      passed: overall.noDecisionRate < 0.2,
    },
    {
      code: "METHOD",
      label: `${meta.version} / release`,
      passed: !/^pilot/i.test(meta.version),
    },
  ];

  return (
    <PageShell current="methodology">
      <div className="pb-20">
        {/*
          §01 — THE LEDE

          §8.6: H1 at `d2`, lede at 38ch, metadata in the rail. The four readouts are the shape of
          the corpus — the sentence "two wordings of each scenario, repeated, across five
          assistants" as four values that also happen to be checkable against the API.
        */}
        <section className={cn(WRAP, "grid grid-cols-12 items-end gap-x-8 gap-y-8 pt-14")}>
          <div className="col-span-12 lg:col-span-7">
            <h1 className="max-w-[16ch] text-d2 text-balance text-fg">
              Two questions, one record.
            </h1>
          </div>

          <dl className="readout col-span-12 divide-y divide-rule-faint border-t border-rule text-rd-sm sm:col-span-8 lg:col-span-4 lg:col-start-9">
            {[
              ["SCENARIOS", count(meta.scenarioCount)],
              ["ASSISTANTS", count(meta.platformCount)],
              ["N_EFF", count(meta.effectiveN)],
            ].map(([term, value]) => (
              <div className="flex items-baseline justify-between gap-4 py-2.5" key={term}>
                <dt className="text-fg-caption">{term}</dt>
                <dd className="tabular-nums text-fg">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/*
          §02 — THE PROCEDURE

          Numbered steps in the measurement gutter, one line each. The number is a CSS-free
          `ident` rather than an `<ol>` marker because the gutter has to hold a mono figure at the
          readout rung, and a list marker cannot be typeset.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">The procedure</h2>
          <ol className="mt-6 border-t border-rule">
            {STEPS.map(([code, step], index) => (
              <li
                className="grid grid-cols-[2.5rem_1fr] items-baseline gap-x-4 border-b border-rule-faint py-3.5 sm:grid-cols-[2.5rem_9rem_1fr]"
                key={code}
              >
                <span className="ident text-rd text-fg-caption tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="ident text-rd text-accent">{code}</span>
                <span className="col-start-2 max-w-[62ch] text-md text-fg sm:col-start-3">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/*
          §03 — THE FIVE NUMBERS

          §14.4 applied literally: the definition IS the division. Nothing here is a sentence, and
          the one fact the divisions do not carry — that every term is weighted by how much its
          scenario counts — is a readout under them rather than a paragraph beside them.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Five numbers</h2>
          <dl className="mt-6 border-t border-rule">
            {METRICS.map(([name, formula]) => (
              <div
                className="grid grid-cols-1 items-baseline gap-1 border-b border-rule-faint py-3.5 sm:grid-cols-[1fr_auto] sm:gap-8"
                key={name}
              >
                <dt className="text-md text-fg">{name}</dt>
                <dd className="readout text-rd whitespace-nowrap text-fg-caption">{formula}</dd>
              </div>
            ))}
          </dl>
          <p className="readout mt-3 text-rd-sm text-fg-caption">
            WEIGHTED BY SCENARIO
          </p>
        </section>

        {/*
          §04 — WHAT IS SAVED

          Fourteen field names, in the hairline box grid. A reader checking whether we keep enough
          to be audited counts the fields; a reader who needs one explained is on `/developers`,
          where the same object is served verbatim.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Saved per test</h2>
          {/* Two columns or seven, never three: fourteen cells close the rectangle at 2 and at 7,
              and a three-column step would leave a notch out of the last row. */}
          <ul className="mt-6 grid grid-cols-2 border-t border-l border-rule-faint lg:grid-cols-7">
            {FIELDS.map((field) => (
              <li
                className="ident border-r border-b border-rule-faint px-3 py-3 text-rd-sm text-fg-caption"
                key={field}
              >
                {field}
              </li>
            ))}
          </ul>
          <p className="readout mt-3 text-rd-sm text-fg-caption">
            APPEND-ONLY
          </p>
        </section>

        {/*
          §05 — THE FIGURE

          One figure carries the uncertainty argument, and its caption carries `n` and the method.
          §14 protects both. The figure is `Fig. 1` by CSS counter, so it is citable.
        */}
        <section className={cn(WRAP, "pt-20")}>
          {/* The field width the figure actually needs: the plot is a 560px sheet, and a caption
              rule run out to the full 1,216px container reads as a stranded hairline under it. */}
          <div className="max-w-[46rem]">
            <Figure
              id="stability"
              title="Repeat rate, by cell"
              caption={{
                n: meta.effectiveN,
                uncertainty: "no interval",
              }}
            >
              <StabilityDist
                overall={overall.stability}
                buckets={[
                  { label: "Same every time", note: `${count(unanimous)} cells`, value: unanimous },
                  { label: "Usually the same", note: `${count(majority)} cells`, value: majority },
                  { label: "No settled winner", note: `${count(split)} cells`, value: split },
                ]}
              />
            </Figure>
          </div>
        </section>

        {/*
          §06 — THE GATES

          §14.2: the prose intro is deleted; `PASS` / `HOLD` rows are self-evident. Each label is
          the reading that decided the gate, so the panel argues with numbers or not at all.
        */}
        <section className={cn(WRAP, "pt-20")} id="gates">
          <h2 className="text-d4 font-medium text-fg">Gates</h2>
          <GateList gates={gates} className="mt-6 border-t border-rule pt-3" />
        </section>

        {/*
          §07 — THE LIMITS

          The seven callouts this replaces said five things. Every one of these is a limit the
          reader cannot infer from a figure, which is the only category of prose §14.2 keeps.
        */}
        <section className={cn(WRAP, "pt-20")} id="limitations">
          <h2 className="text-d4 font-medium text-fg">Limits</h2>
          <ul className="mt-6 border-t border-rule">
            {LIMITS.map((limit) => (
              <li className="border-b border-rule-faint py-3.5" key={limit}>
                {/* The cap goes on the text, not on the row: a hairline that stops at the measure
                    reads as a broken rule beside the four sections above, whose rules run the
                    full column. */}
                <span className="block max-w-[62ch] text-md text-fg-secondary">{limit}</span>
              </li>
            ))}
          </ul>
        </section>

        {/*
          §08 — WHERE THE NUMBERS JOIN

          The precision rule `docs/26-ai-commerce-measurement.md` asks the site to state rather
          than blur, in the form the corpus actually supports.

          Doc 26 writes it as *"choice is reported per model version, traffic and purchase per
          platform"*. The first half of that is a claim this pilot cannot make and the site has
          already published the opposite as a limit, four rows above: **"One app, one mode — never
          a model version."** `lib/corpus/platforms.ts:12` says the same thing about the data —
          `modelSnapshot` is an OBSERVED SURFACE LABEL, not a claim about which weights answered.
          We test consumer apps, not pinned API versions, so we do not know the version either.

          What survives is the part that matters and is true at both ends: a merchant's order
          record names an app, never a version, so the join happens at the platform. Stating it
          here is what stops a later chart from silently joining a weekly sales figure to a
          model-version series that was never measured.
        */}
        <section className={cn(WRAP, "pt-20")} id="resolution">
          <h2 className="text-d4 font-medium text-fg">Where the numbers join</h2>
          <p className="mt-6 max-w-[62ch] text-md text-fg-secondary">
            An order record says ChatGPT, never which version answered. So picks, clicks and sales
            are joined at the platform, never below it.
          </p>
        </section>

        {/*
          §09 — HOW THE MODELLED COMMERCE FIGURES ARE MADE

          `docs/26-ai-commerce-measurement.md` (amendment) ships modelled traffic and purchase
          data for the demo on one condition — *"fabricated data is fine; fabricated data presented
          as real is not"* — and this is the page a sceptic opens to find out which it is. So the
          note states three things and stops: that the figures are modelled, exactly how, and the
          two constants that make the claim checkable.

          THE SENTENCE IS `COMMERCE_BASIS`, RENDERED, NOT RETYPED. A methods note copied out of
          the module it describes is a second source of truth that drifts on the first change to
          the model, and a drifted methods note is worse than none: a reader who checks
          `lib/commerce/generate.ts` and finds a different elasticity has caught the site being
          wrong about itself. The same argument holds for the seed and the model version, which
          are printed from the exported constants rather than transcribed — `COMMERCE_SEED` is
          derived (`CORPUS_SEED ^ hash("commerce|<version>")`), so it moves whenever the model is
          re-identified and nobody has to remember to update this page.

          The seed is the DETERMINISM claim, and it is the one a co-founder demo actually rests
          on (doc 26's amendment, rule 1: a figure that flickers between refreshes is worse than
          no figure). It is also what makes the whole series reproducible by someone who has the
          code and does not trust us.

          THE RESOLUTION READOUT IS NOT A REPEAT OF §08. §08 says where the two series join;
          this says what resolution the modelled series was generated AT, which is the thing that
          would let it be joined wrongly later. Doc 26 rule 4 states it as a property of the data,
          and `lib/commerce/types.ts` enforces it structurally — the only platform handle in that
          module is `PlatformId` and nothing in it reaches `modelSnapshot`.
        */}
        <section className={cn(WRAP, "pt-20")} id="commerce">
          <h2 className="text-d4 font-medium text-fg">Modelled commerce</h2>
          {/* The stamp, in the grammar every other modelled figure on the site carries. A readout,
              so it is the same object as the badge over the figures rather than a paragraph
              apologising for them. */}
          <p className="readout mt-6 text-rd text-accent">
            EXAMPLE DATA · MODELLED, NOT OBSERVED · NO COMMERCE SOURCE CONNECTED
          </p>
          <p className="mt-4 max-w-[62ch] text-md text-fg-secondary">{COMMERCE_BASIS}</p>
          <dl className="readout mt-6 divide-y divide-rule-faint border-t border-rule text-rd-sm">
            {[
              ["MODEL", COMMERCE_MODEL_VERSION],
              ["SEED", `0x${COMMERCE_SEED.toString(16).toUpperCase().padStart(8, "0")}`],
              [
                "SERIES",
                `${count(commerce.window.weeks)} WEEKS × ${count(commerce.byPlatform.length)} PLATFORMS`,
              ],
              ["RESOLUTION", "PER PLATFORM, NEVER PER MODEL VERSION"],
            ].map(([term, value]) => (
              <div className="flex items-baseline justify-between gap-4 py-2.5" key={term}>
                <dt className="text-fg-caption">{term}</dt>
                <dd className="text-right tabular-nums text-fg">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* One onward row, in the site's own readout grammar. */}
        <section className={cn(WRAP, "mt-20 border-t border-rule pt-4")}>
          <Link
            href="/decisions"
            className="readout flex items-baseline justify-between gap-4 text-rd text-fg-caption hover:text-fg"
          >
            <span>THE RECORDS</span>
            <span className="tabular-nums">{count(meta.evaluationCount)}</span>
          </Link>
        </section>
      </div>
    </PageShell>
  );
}
