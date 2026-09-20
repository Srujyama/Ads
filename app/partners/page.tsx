import type { Metadata } from "next";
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
 * honest. Neither is cuttable; both are uncertainty statements.
 *
 * Zero bezels: the deliverables, the ladder, the schedule and the never-list are hairline rules and
 * one box grid. No card, no callout, no filled band.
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
 */
const SCHEDULE: Array<[weeks: string, ask: string]> = [
  ["1–2", "Product list, and sign-off on requirements"],
  ["2–5", "Nothing"],
  ["5–7", "One decision: what the re-run changes"],
  ["8", "Nothing"],
];

/**
 * The ladder, at the resolution a security reviewer needs and no finer.
 *
 * Level 1 is the default because it is the only rung with no vendor data flow to review — a study
 * that dies in vendor review measures nothing. Each cell was three sentences; a reviewer needs to
 * know what moves and who signs, and both are four words.
 */
const LADDER: Array<[level: string, name: string, moves: string, approval: string]> = [
  ["L0", "You do nothing", "Nothing", "Nobody"],
  ["L1", "You check it yourself", "Nothing of yours", "Your analytics lead"],
  ["L2", "Totals only", "One CSV a week, six columns", "Analytics and privacy"],
  ["L3", "A read-only view you write", "Columns in a view you own", "Full supplier security review"],
];

/** The never-list, identical at every rung. Commitments, and a commitment is not a sentence. */
const NEVER_ASK: string[] = [
  "Customer ids, hashed or otherwise",
  "Emails, phone numbers, addresses",
  "Single orders, baskets or transactions",
  "Payment data and card tokens",
  "Visit, device or browsing logs",
  "CRM, loyalty and subscriber files",
  "Any total small enough to identify a person",
  "Margins, unit costs, supplier terms",
];

export default function PartnersPage() {
  const { meta, clusters, movers } = getBenchmark();
  const experiments = getExperiments();

  /* The smallest change this panel could call at 95%, across brands: a floor on detectable
     movement, and the reason the study runs eight weeks rather than two. */
  const detectable = movers.map((mover) => mover.detectable);
  const floor = Math.min(...detectable);
  const ceiling = Math.max(...detectable);

  const deliverables: Array<[thing: string, reading: string]> = [
    ["Your pick rate, every week", `${WEEKS} POINTS · 95% EACH`],
    ["Who takes the decisions you lose", "NAMED · COUNTED"],
    ["A split by assistant", `${meta.platformCount} ASSISTANTS`],
    ["A breakdown by shopping scenario", `${clusters.length} CLUSTERS`],
    ["Pre-registered re-runs", `${experiments.length} TESTS`],
    ["A private report", "NOTHING PUBLISHED WITHOUT APPROVAL"],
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
            <h1 className="max-w-[14ch] text-d2 font-medium tracking-[-0.026em] text-balance text-fg">
              Your data never moves.
            </h1>
            <p className="mt-5 max-w-[42ch] text-md text-fg-secondary">
              Eight weeks in your category. At Level 1, nothing of yours is sent.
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
            <table className="w-full border-collapse text-left">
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
                <dd className="text-md text-fg">{ask}</dd>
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
          <h2 className="text-d4 font-medium text-fg">Never asked for, at any level</h2>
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
        </section>

        {/*
          §06 — THE ASK

          Ninety minutes on the method, not a purchase order. The placeholder line under it is a
          limit and §14 keeps it: every partner figure on this route is arithmetic on the pilot
          corpus, and the calibration page ships empty until a partner connects.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">A method review</h2>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Button asChild variant="invert" size="lg">
              <a href="mailto:research@chosen.ai?subject=Founding%20Measurement%20Study%3A%20methodology%20review">
                research@chosen.ai <span aria-hidden>↗</span>
              </a>
            </Button>
            <Link href="/methodology" className="readout text-rd text-fg-caption hover:text-fg">
              HOW WE MEASURE
            </Link>
            <Link
              href="/dashboard/calibration"
              className="readout text-rd text-fg-caption hover:text-fg"
            >
              THE CALIBRATION PAGE, EMPTY
            </Link>
          </div>
          <p className="mt-6 max-w-[62ch] text-md text-fg-secondary">
            No partner has shared sales data yet, so every figure here is pilot arithmetic.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
