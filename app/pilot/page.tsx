import { auditText, LISTING_DEFAULT } from "@/lib/audit/audit";
import { extractLine } from "@/lib/audit/extract";
import { createLineReader } from "@/lib/audit/parse";
import { sampleLog } from "@/lib/audit/sample";
import { summarise, today } from "@/lib/eyeball/sim";
import { dollars } from "@/lib/eyeball/view";
import { CATALOGUE, EYEBALL_FEE, STORE, TERMS_DEFAULT } from "@/lib/eyeball/world";
import { parseCampaigns, shadow } from "@/lib/shadow/tally";
import { pageMeta } from "@/site/meta";
import { Sec } from "@/site/Page";
import { Rows } from "@/site/parts/Rows";
import { Days, type Stage } from "./Days";
import { Request, type Start, type Who } from "./Request";

/** The offer's own terms, in days (docs/06). Every day label and every length on this page comes from these. */
const PILOT = { auditDay: 1, shadowEnds: 15, liveStarts: 16, days: 30 } as const;

export const metadata = pageMeta(
  "Start a pilot — Eyeball",
  `Run Eyeball beside your store for ${PILOT.days} days: count the AI agents already reading your listing pages, price their visits at your terms, then let in the ones that pay. Nothing on your site changes until day ${PILOT.liveStarts}.`,
);

/** What ?interest= may say, and who it means. Every "Start a pilot" button on the site uses these words. */
const INTERESTS: Record<string, Who> = {
  retail: "retail",
  retailer: "retail",
  retailers: "retail",
  store: "retail",
  stores: "retail",
  marketplace: "retail",
  marketplaces: "retail",
  brand: "brand",
  brands: "brand",
  "agent-commerce": "brand",
  agent: "agent",
  agents: "agent",
  publisher: "publisher",
  publishers: "publisher",
  other: "other",
};

/**
 * Every number the page shows, from the made-up store's two made-up records: its day of access
 * logs (lib/audit/sample.ts), read by the audit and then priced by the shadow tally exactly as
 * `npm run shadow -- --sample --toll 0.08` prices it; and its day with the door on
 * (lib/eyeball/sim.ts). Worked out once, on the server.
 */
function measure() {
  const text = sampleLog();
  const log = auditText(text);
  const read = createLineReader();
  const visits = text.split("\n").flatMap((line) => {
    const hit = read(line);
    const row = hit ? extractLine(hit, LISTING_DEFAULT) : null;
    return row ? [row] : [];
  });
  // The store's own sponsored listings, as a campaign export would give them (tools/shadow-tally.ts).
  const campaigns = parseCampaigns(
    [
      "id,name,advertiser,bid,keywords",
      ...CATALOGUE.filter((p) => p.bid !== undefined).map(
        (p) => `${p.id},"${p.brand} ${p.name}",${p.brand},${p.bid},"${p.category} ${p.features.join(" ")}"`,
      ),
    ].join("\n"),
  );
  const tally = shadow(visits, campaigns, { toll: TERMS_DEFAULT.toll, floor: TERMS_DEFAULT.floor, slots: TERMS_DEFAULT.maxSponsored });
  return { log, tally, day: summarise(today()) };
}
let measured: ReturnType<typeof measure> | null = null;

const span = (from: number, to: number) => (from === to ? `Day ${from}` : `Days ${from} to ${to}`);
const count = (x: number) => x.toLocaleString("en-US");

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = (await searchParams).interest;
  const who = INTERESTS[(Array.isArray(asked) ? asked[0] : asked)?.trim().toLowerCase() ?? ""] ?? "retail";

  const { log, tally, day } = (measured ??= measure());
  const { auditDay, shadowEnds, liveStarts, days } = PILOT;
  const shadowStarts = auditDay + 1;
  const fee = Math.round(EYEBALL_FEE * 100);
  const toll = dollars(TERMS_DEFAULT.toll);

  const stages: Stage[] = [
    {
      id: "audit",
      from: auditDay,
      to: auditDay,
      when: span(auditDay, auditDay),
      name: "The audit",
      title: `${span(auditDay, auditDay)}: the audit`,
      give: "One day of your access logs.",
      get: "A count of the shopping agents already visiting, and the listing pages they read.",
      note: "The file never leaves your machine. The count is a floor: an agent driving an ordinary browser looks like a person.",
      saidAt: "In one day of your logs:",
      said: [
        { value: count(log.forPerson), label: "visits came from shopping agents" },
        { value: count(log.forPersonListing), label: "of them read a page with sponsored listings" },
        { value: count(log.forPersonRefused), label: "were already refused by your site" },
      ],
      next: { href: "/audit", label: "Count the agents in your own logs" },
    },
    {
      id: "shadow",
      from: shadowStarts,
      to: shadowEnds,
      when: span(shadowStarts, shadowEnds),
      name: "The shadow door",
      title: `${span(shadowStarts, shadowEnds)}: the shadow door`,
      give: "A daily list of agent visits, and one export of your sponsored campaigns.",
      get: "Each morning, yesterday’s agent visits priced at your terms.",
      note: "Nothing on your site changes, and no agent is served anything. The list holds agent, page, time and status: no IP addresses, cookies or referrers.",
      saidAt: "The same day, priced at your terms:",
      said: [
        { value: "$0", label: "is what those visits paid you" },
        { value: dollars(tally.ifTolled), label: `if every one had paid your ${toll} toll` },
        { value: dollars(tally.ifCarried), label: "if every one had carried your sponsored listings, or paid your toll where none fit" },
      ],
      after: "Agents will land somewhere between the two. The live door shows where.",
    },
    {
      id: "live",
      from: liveStarts,
      to: days,
      when: span(liveStarts, days),
      name: "The live door",
      title: `${span(liveStarts, days)}: the live door`,
      give: "One category, through one route on your site.",
      get: "A receipt for every agent visit, signed by the agent and by your store, and a file your ad system can bill from.",
      note: "Only agents that sign their requests come in. Everyone else meets your site as it is today. We bring the first agent that signs; until one is ready, the shadow door runs on.",
      saidAt: `On a day with your door on, agents visited ${count(day.visits)} times:`,
      said: [
        { value: count(day.paid), label: `paid their way: ${count(day.carried)} carried a sponsored listing to a person, ${count(day.toll)} paid your toll` },
        { value: count(day.turnedUnsigned), label: "came unsigned and were turned away" },
        { value: dollars(day.kept), label: `is what you keep, after Eyeball’s ${fee}%` },
      ],
      after: `The other ${count(day.dropped)} found nothing sponsored that fit their person, so they showed plain results and paid nothing.`,
      next: { href: "/developers", label: "Send the door a signed visit and check its receipt" },
    },
  ];

  const starts: Start[] = [
    { id: "audit", name: "The audit", when: stages[0].when, line: `We want to start with the audit: one day of our access logs, on day ${auditDay}.` },
    { id: "shadow", name: "The shadow door", when: stages[1].when, line: "We want to start with the shadow door: each agent visit priced at our terms, with nothing served to an agent." },
    { id: "live", name: "The live door", when: stages[2].when, line: "We want to start with the live door, in one category." },
  ];

  return (
    <div className="pl">
      <header className="wrap pilot-top pl-top">
        <h1 className="e-display pilot-h1">
          Shopping agents read your listing pages <b>{count(log.forPersonListing)}</b> times in one day.{" "}
          <span className="e-quiet page-beat">Find out what they’d pay you.</span>
        </h1>
        <div className="pilot-side">
          <p className="e-lead">
            {`A pilot runs beside your store for ${days} days. You change nothing on your site until day ${liveStarts}, and you pay nothing until an agent does. In this made-up example, you’re ${STORE.name}, ${STORE.what}.`}
          </p>
          <div className="page-acts">
            <a className="e-btn is-large" href="#ask">
              Write your request
            </a>
          </div>
        </div>
      </header>

      <Days stages={stages} days={days} liveStarts={liveStarts} />

      <Sec id="cost" title="What it costs, and how it stops.">
        <Rows
          major
          rows={[
            [`The ${days} days`, "Nothing."],
            [
              "After that",
              `${fee}¢ of every dollar agents bring you, and nothing on a visit that pays nothing.`,
              "If there is ever a monthly minimum, it is in the letter you sign before day 1, never added after.",
            ],
            ["To stop", "Tell us, on any day. The door comes off its one route, and we delete what you sent us within 7 days."],
          ]}
        />
      </Sec>

      <Request
        key={who}
        who={who}
        starts={starts}
        days={days}
        fee={fee}
        email={process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null}
      />
    </div>
  );
}
