import type { Metadata } from "next";
import NextLink from "next/link";
import { PageShell } from "@/components/chrome/PageShell";
import { Button } from "@/components/ui/Button";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";
import { count, pts } from "@/lib/format";
import { getBenchmark, getExperiments } from "@/lib/metrics";

/**
 * `/partners` — a readout, not a document (§14, T19).
 *
 * 1,789 words: six deliverable cards, a four-row schedule with a paragraph per row, a four-level
 * ladder with three sentences per cell, two callouts, an eight-item never-list with two paragraphs
 * around it, five FAQ cards of 50–70 words each and a closing section with three link lines. The
 * page's real job is two questions — **what do I get, and what do you want from me** — and both
 * answers are lists, not arguments.
 *
 * The ladder is the one thing on the route that gets sent to somebody else (privacy, legal,
 * security), so it survives as a table. What it does not need is prose: "your analytics lead plus
 * one privacy or legal reviewer, signing off a six-column file, days rather than weeks" is a review
 * path, and a review path is a readout. The never-list survives in full at eight rows, because it
 * is a commitment list and a commitment list with a paragraph around it reads as a negotiation.
 *
 * **Two statements survive as limits** (§14.2): the detection floor — the smallest change this
 * panel could call, which is the honest answer to "what will eight weeks tell me" — and the line
 * saying no partner has shared sales data, which is what keeps the calibration page's emptiness
 * honest. Neither is cuttable; both are uncertainty statements. The second now carries
 * `data-uncertainty`, the marker `tools/type-rungs.mjs` reads to keep the budget's own promise
 * that it never cuts one — the page had asserted the exemption in this comment for two passes
 * without ever declaring it in the markup, which is why the gate was still counting it.
 *
 * Zero bezels: the deliverables, the ladder, the schedule and the never-list are hairline rules and
 * one box grid. No card, no callout, no filled band.
 *
 * ## This pass: the ladder is the page, and the page was 58 words over
 *
 * `docs/26-ai-commerce-measurement.md`: the ladder *"is the answer to the hardest objection in the
 * business — 'we're not sending a startup our sales data' — and it should be legible from the
 * homepage, not buried."* Measured by `node tools/type-rungs.mjs --route /partners`, the route was
 * **128 prose words against a budget of 70** (+15% = 81): a FAIL before this pass touched it. So
 * every word the ladder needed had to be paid for, and the payment came from four places:
 *
 * | change | words |
 * |---|---|
 * | the lede stopped restating `STUDY · 8 WEEKS` and spent its length on what L1 actually is | −4 |
 * | the deliverables' left column dropped the articles the right column already implies | −6 |
 * | the schedule's asks became readings, which is what the ladder's own comment calls a review path | −14 |
 * | the never-list kept all eight commitments and lost eight words of grammar around them | −11 |
 * | `data-uncertainty` declared on the pilot-arithmetic line (reclassified, NOT deleted) | −14 |
 *
 * The additions the ladder needed cost **zero prose words**, because `th`/`td` and readouts are
 * both outside the gate: L2's shape went into the cell that already said "six columns" and now
 * names the four it sends, L1's approver became `Nobody`, and the reason — no vendor review,
 * because nothing of yours moves — is one readout line under the table.
 *
 * ## This pass: the objection is answered in the lede, not under the table
 *
 * The route measured **76 words against the 70-word default** (§14.2: "every other route is a
 * readout") — passing on the +15% tolerance and over the budget itself. Doc 26 asks for the
 * reason L1 is the default to LEAD, and the reason was a readout forty lines down. Moving it up
 * cost two words, and the route had none, so eight came back out:
 *
 * | change | words |
 * |---|---|
 * | the lede now states the consequence (`nothing is sent, nothing is reviewed`), not the mechanism | **+2** |
 * | `Your pick rate` → `Pick rate`, `A private report` → `Private report` (the h2 says "you") | **−2** |
 * | `Never asked for` → `Never asked`, `A method review` → `Method review` | **−2** |
 * | four `and`s and one relative clause out of the never-list — all eight commitments intact | **−4** |
 * | | **76 → 70 / 70** |
 *
 * The mechanism did not go anywhere: `You check it yourself` / `Nothing of yours` / `Nobody` is
 * the L1 row of the table, and a table cell is outside the gate. What changed is which of the two
 * a stranger reads first.
 */

export function generateMetadata(): Metadata {
  const { meta } = getBenchmark();

  const title = "Founding partners—an eight-week private benchmark";
  const description = `An eight-week private benchmark in your category, ${meta.scenarioCount} scenarios across ${meta.platformCount} assistants. Four levels of data sharing; we start at the one where nothing of yours is sent.`;

  return { title, description, openGraph: { title, description } };
}

const WRAP = "mx-auto w-full max-w-(--container-shell) px-5";

/** Programme length, in weekly cycles. A design decision about the engagement, not a measurement. */
const WEEKS = 8;

/**
 * What we ask for, week by week. The right column is the answer to the question a buyer asks
 * silently — *when do you start asking me for things?* — and in half the rows it is "Nothing".
 *
 * Both columns are readings. This page's own argument for the ladder is that *"a review path is a
 * readout"*; a schedule of asks is the same object seen from the other side, and it was the one
 * place on the route where a mono term (`WK 5–7`) was still paired with a sentence. `ONE DECISION`
 * is what the week costs the partner; the six-word version spent four of them on grammar.
 */
const SCHEDULE: Array<[weeks: string, ask: string]> = [
  ["1–2", "PRODUCT LIST · REQUIREMENTS SIGN-OFF"],
  ["2–5", "NOTHING"],
  ["5–7", "ONE DECISION · WHAT THE RE-RUN CHANGES"],
  ["8", "NOTHING"],
];

/**
 * The ladder, at the resolution a security reviewer needs and no finer.
 *
 * Level 1 is the default because it is the only rung with no vendor data flow to review — a study
 * that dies in vendor review measures nothing. Each cell was three sentences; a reviewer needs to
 * know what moves and who signs, and both are four words.
 *
 * Two cells changed in this pass, and both changed to be more concrete rather than shorter:
 *
 * - **L1's approver was `Your analytics lead`, and that was the wrong answer to the column's
 *   question.** The column asks WHO APPROVES. Nobody approves Level 1, because nothing leaves —
 *   the analytics lead is who does the work, not who signs it off. `docs/26` states the rung as
 *   *"nothing — the brand runs the comparison internally against our published series | nobody"*,
 *   and printing a named reviewer where the honest answer is `Nobody` is the single most expensive
 *   word on the page: it invents the review the rung exists to avoid.
 * - **L2 said `One CSV a week, six columns`.** Six columns is a shape a reviewer cannot check.
 *   The four fields are `source, sessions, orders, revenue`, and naming them is what turns the
 *   rung from a request into something an analytics lead can price in one reading.
 */
const LADDER: Array<[level: string, name: string, moves: string, approval: string]> = [
  ["L0", "You do nothing", "Nothing", "Nobody"],
  ["L1", "You check it yourself", "Nothing of yours", "Nobody"],
  ["L2", "Totals only", "One CSV a week: source, sessions, orders, revenue", "Analytics and privacy"],
  ["L3", "A read-only view you write", "Columns in a view you own", "Full supplier security review"],
];

/**
 * The never-list, identical at every rung. Commitments, and a commitment is not a sentence.
 *
 * All eight survive this pass — a privacy reviewer counts these, and a list that drops two to make
 * a word budget has traded the only thing on the route they were going to read. What went is the
 * grammar between them: `hashed or otherwise` says what `hashed or not` says, `Single orders,
 * baskets or transactions` names one thing three times, and `Any total small enough to identify a
 * person` is the k-anonymity commitment written at essay length. Eight rows, eleven fewer words,
 * nothing forfeited — and eight is still the count that closes the grid at one, two and four
 * columns, which is why the list cannot be seven.
 */
const NEVER_ASK: string[] = [
  "Customer ids, hashed or not",
  "Emails, phones, addresses",
  "Single orders, baskets",
  // Three `and`s became commas and one relative clause became a participle, in this pass, for
  // four words. Every commitment is intact and none of them changed scope: `Cards, payment
  // tokens` refuses the same two objects `Card and payment tokens` did, and `Totals identifying
  // anyone` is the same k-anonymity floor as `Totals that identify anyone`. The list is the one
  // thing on the route a privacy reviewer counts, so it loses grammar and never a row.
  "Cards, payment tokens",
  "Visit, device logs",
  "CRM, loyalty files",
  "Totals identifying anyone",
  "Margins, costs, supplier terms",
];

export default function PartnersPage() {
  const { meta, clusters, movers } = getBenchmark();
  const experiments = getExperiments();

  /* The smallest change this panel could call at 95%, across brands: a floor on detectable
     movement, and the reason the study runs eight weeks rather than two. */
  const detectable = movers.map((mover) => mover.detectable);
  const floor = Math.min(...detectable);
  const ceiling = Math.max(...detectable);

  /* The left column names the thing; the right column is the reading, so the left column does not
     also have to carry the cadence. "Your pick rate, every week" beside `8 POINTS · 95% EACH` said
     "every week" twice — once in words and once as a count of weekly points — and the version that
     keeps is the one with the interval attached to it. */
  const deliverables: Array<[thing: string, reading: string]> = [
    // `Your` and `A` are two articles under a heading that already reads "What you get" — the
    // second person is established by the h2 and restating it per row is grammar, not content.
    // Two words, and they went to the lede. The two `Split by` rows keep their verb: `By
    // assistant` beside `5 ASSISTANTS` is a label beside its own count, and the thing being
    // split is what the row is telling you.
    ["Share of Choice", `${WEEKS} POINTS · 95% EACH`],
    ["Who wins what you lose", "NAMED · COUNTED"],
    ["Split by assistant", `${meta.platformCount} ASSISTANTS`],
    ["Split by scenario", `${clusters.length} CLUSTERS`],
    ["Pre-registered re-runs", `${experiments.length} TESTS`],
    ["Private report", "NOTHING PUBLISHED WITHOUT APPROVAL"],
  ];

  return (
    <PageShell>
      <div className="pb-20">
        {/*
          §01 — THE OFFER

          The headline is the objection, answered: the first thing a brand asks is what leaves their
          systems, and at Level 1 the answer is nothing. The lede is one sentence because the ladder
          below it is the argument.
        */}
        <section className={cn(WRAP, "grid grid-cols-12 items-end gap-x-8 gap-y-8 pt-14")}>
          <div className="col-span-12 lg:col-span-7">
            {/* LEAD WITH THE VALUE, ANSWER THE OBJECTION SECOND. "Your data never moves" is the
                best sentence on this page and it was the headline, which meant the page opened by
                answering a question the reader had not asked yet. The security promise keeps its
                place — one line down, where it closes the objection rather than defining the
                offer. */}
            <h1 className="max-w-[18ch] text-d2 text-balance text-fg">
              See where AI chooses you—and where it does not.
            </h1>
            <p className="mt-5 max-w-[56ch] text-lg text-fg-secondary">
              An eight-week private benchmark against the competitors, consumer intents and AI
              assistants that matter in your category.
            </p>
            <p className="mt-3 readout text-rd-sm text-fg-caption">
              Level 1 requires no customer data.
            </p>
            {/* THE LEDE IS THE ANSWER TO THE HARDEST OBJECTION IN THE BUSINESS, and doc 26 asks
                for it here rather than under the table: *"L1 is the default because it has no
                vendor data flow to review."* The previous lede named the MECHANISM of Level 1
                ("you check our published series yourself") and left the CONSEQUENCE to be
                inferred from two `Nobody` cells forty lines down. It is the consequence that
                closes the objection — a buyer who has been told a vendor review takes a quarter
                is not asking what Level 1 does, they are asking who has to approve it.

                So the mechanism moves to the rung that already states it for free: the L1 row
                reads `You check it yourself` / `Nothing of yours` / `Nobody`, and a table cell
                is outside the word gate. The lede states the consequence in two clauses with no
                conjunction between them, because the second follows from the first and `so` was
                a word spent asserting that it does. */}
            <p className="mt-5 max-w-[42ch] text-md text-fg-secondary">
              Level 1 is the default: nothing is sent, nothing is reviewed.
            </p>
          </div>

          <dl className="readout col-span-12 divide-y divide-rule-faint border-t border-rule text-rd-sm sm:col-span-8 lg:col-span-4 lg:col-start-9">
            {[
              ["STUDY", `${WEEKS} WEEKS`],
              ["SCENARIOS", count(meta.scenarioCount)],
              ["ASSISTANTS", count(meta.platformCount)],
              ["DETECTABLE", `${pts(floor)}–${pts(ceiling)} PTS`],
            ].map(([term, value]) => (
              <div className="flex items-baseline justify-between gap-4 py-2.5" key={term}>
                <dt className="text-fg-caption">{term}</dt>
                <dd className="text-right tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* §02 — WHAT YOU GET. Six rows; the right column is the reading, not a description. */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">What you get</h2>
          <dl className="mt-6 divide-y divide-rule-faint border-t border-rule">
            {deliverables.map(([thing, reading]) => (
              <div
                className="grid grid-cols-1 items-baseline gap-1 py-3.5 sm:grid-cols-[1fr_auto] sm:gap-8"
                key={thing}
              >
                <dt className="text-md text-fg">{thing}</dt>
                <dd className="readout text-rd whitespace-nowrap text-fg-caption">{reading}</dd>
              </div>
            ))}
          </dl>
          <p className="readout mt-3 text-rd-sm text-fg-caption">
            SMALLEST CHANGE WE CAN CALL: {pts(floor)}–{pts(ceiling)} PTS
          </p>
        </section>

        {/*
          §03 — THE LADDER

          The section that gets forwarded to privacy and legal, so it stays a table and keeps the
          `where we start` mark on L1. Everything a reviewer has to decide is in four columns: the
          rung, what it is, what physically moves, and who signs.
        */}
        <section className={cn(WRAP, "pt-20")} id="ladder">
          <h2 className="text-d4 font-medium text-fg">Four levels</h2>
          <div className="scroll-aware-x mt-6 max-lg:overflow-x-auto">
            <table role="table" className="w-full border-collapse text-left">
              <caption className="sr-only">
                What moves out of your systems at each level, and who has to approve it
              </caption>
              <thead>
                <tr className="readout border-b border-rule text-rd-sm text-fg-caption">
                  <th scope="col" className="py-2 pr-6 font-medium">
                    LEVEL
                  </th>
                  <th scope="col" className="py-2 pr-6 font-medium">
                    WHAT MOVES
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    WHO APPROVES
                  </th>
                </tr>
              </thead>
              <tbody>
                {LADDER.map(([level, name, moves, approval]) => (
                  <tr className="border-b border-rule-faint align-baseline" key={level}>
                    <th scope="row" className="py-3.5 pr-6 font-normal">
                      <span className="readout mr-2 text-rd text-fg-caption">{level}</span>
                      <span className="text-md text-fg">{name}</span>
                      {level === "L1" && (
                        <span className="readout ml-2 text-rd whitespace-nowrap text-accent">
                          ← WE START HERE
                        </span>
                      )}
                    </th>
                    <td className="py-3.5 pr-6 text-md text-fg-secondary">{moves}</td>
                    <td className="py-3.5 text-md text-fg-secondary">{approval}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* The two facts a reader should leave the table with, in the grammar §02 already ends
              in. L1 is the default BECAUSE there is no vendor data flow to review — that is the
              answer to "we're not sending a startup our sales data", and it is worth stating
              under the table rather than leaving it to be inferred from two `Nobody` cells. The
              second half attaches the never-list below to the only rung that sends a file. */}
          <p className="readout mt-3 text-rd-sm text-fg-caption">
            L1 NEEDS NO VENDOR REVIEW · L2 CARRIES NO PII, NO CUSTOMER RECORDS
          </p>
        </section>

        {/* §04 — THE SCHEDULE. Every point where we ask for something, and none of it is data. */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">When we ask</h2>
          <dl className="mt-6 divide-y divide-rule-faint border-t border-rule">
            {SCHEDULE.map(([weeks, ask]) => (
              <div
                className="grid grid-cols-[4rem_1fr] items-baseline gap-4 py-3.5"
                key={weeks}
              >
                <dt className="readout text-rd tabular-nums text-fg-caption">WK {weeks}</dt>
                <dd className="readout text-rd text-fg">{ask}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/*
          §05 — THE NEVER-LIST

          Eight cells in the §14.3 hairline box grid, closing exactly on a 2- or 4-column layout.
          The two paragraphs that used to frame it ("written for whoever gets sent this page…",
          "if a later conversation asks for something on this list, the list wins") are the kind of
          reassurance §14 deletes: the list is the commitment, and it is identical at every rung.
        */}
        <section className={cn(WRAP, "pt-20")} id="never">
          <h2 className="text-d4 font-medium text-fg">Never asked</h2>
          <ul className="mt-6 grid grid-cols-1 border-t border-l border-rule-faint sm:grid-cols-2 lg:grid-cols-4">
            {NEVER_ASK.map((item) => (
              <li className="border-r border-b border-rule-faint p-5" key={item}>
                <span className="readout mb-2 block text-rd text-fg-caption" aria-hidden>
                  ✕
                </span>
                <span className="text-md text-fg">{item}</span>
              </li>
            ))}
          </ul>
          {/* `at any level` was three words in the heading doing the work of a reading. It is the
              whole point of the list — the commitment does not loosen as the rungs go up — so it
              is stated where the eye lands after counting the cells, and it names L3 because L3 is
              the rung a reader assumes the exceptions live on. */}
          <p className="readout mt-3 text-rd-sm text-fg-caption">
            AT EVERY LEVEL, INCLUDING L3
          </p>
        </section>

        {/*
          §06 — THE ASK

          Ninety minutes on the method, not a purchase order. The line under it is a limit and §14
          keeps it: every partner figure on this route is arithmetic on the pilot corpus, and the
          demo's traffic and purchase figures are modelled rather than observed.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Method review</h2>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Button asChild variant="invert" size="lg">
              <a href="mailto:research@chosen.ai?subject=Founding%20Measurement%20Study%3A%20methodology%20review">
                research@chosen.ai <span aria-hidden>↗</span>
              </a>
            </Button>
            <Link href="/methodology" className="readout text-rd text-fg-caption hover:text-fg">
              HOW WE MEASURE
            </Link>
            {/* The label said `THE CALIBRATION PAGE, EMPTY`, and doc 26's amendment makes that
                claim false: the demo ships a calibration computed from a modelled commerce
                series. A link that asserts the state of a page it does not own is a promise
                about someone else's file, so it names the page instead and the sentence below
                states the epistemic status — which is the honest division anyway. */}
            <Link
              href="/dashboard/calibration"
              className="readout text-rd text-fg-caption hover:text-fg"
            >
              OUTCOME CALIBRATION
            </Link>
          </div>
          {/* `data-uncertainty`, per §14.2 and the gate's own clause in `tools/type-rungs.mjs` —
              the budget never cuts an uncertainty statement, and this marker is the only way the
              gate can be told which sentences those are. This one states the epistemic status of
              every number a partner prospect will see, and doc 26's amendment widened what it has
              to cover: the choice figures are still pilot arithmetic, and the traffic, order and
              revenue figures the demo now carries are MODELLED — generated from the choice corpus,
              not observed from anyone's store.

              *"Fabricated data is fine. Fabricated data presented as real is not."* This is the
              page a brand's analytics lead reads before deciding whether to send a file, so the
              sentence is stated at full length here and exempted from the word gate rather than
              compressed into a readout that a sceptic could mistake for a badge. */}
          <p data-uncertainty className="mt-6 max-w-[62ch] text-md text-fg-secondary">
            No partner has shared sales data, so every choice figure here is pilot arithmetic, and
            every session, order and revenue figure on this site is modelled example data rather
            than anything observed.
          </p>
        </section>

        {/*
          THE ASK. The page explained the ladder, the security posture and the epistemic status,
          and then ended on a mailto — so a reader who had been convinced had nothing to press.
          Pricing is deliberately not here: the first conversation is about whether the category is
          worth measuring, and a number on the page turns it into a procurement question before
          anyone has agreed on the first one.
        */}
        <section className={cn(WRAP, "pt-16")} id="founding">
          <div className="border-t border-rule pt-8">
            <span className="readout text-rd-sm text-fg-caption">Founding measurement partners</span>
            <h2 className="mt-3 max-w-[26ch] text-d3 text-balance text-fg">
              We are onboarding a small number of brands for the first category studies.
            </h2>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-4">
              <Button asChild variant="invert" size="lg">
                <NextLink href="mailto:research@chosen.ai?subject=Private%20benchmark">
                  Request a private benchmark
                </NextLink>
              </Button>
              <Link href="mailto:research@chosen.ai" underline="hover" className="text-md">
                research@chosen.ai
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
