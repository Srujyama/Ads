import type { Metadata } from "next";
import { auditText } from "@/lib/audit/audit";
import { sampleLog } from "@/lib/audit/sample";
import { summarise, today } from "@/lib/eyeball/sim";
import { EYEBALL_FEE, STORE } from "@/lib/eyeball/world";
import { dollars } from "@/lib/eyeball/view";
import { Days, type Stage } from "./Days";
import { Request, type Start } from "./Request";
import s from "./page.module.css";

/** The offer's own terms, in days. Every day label and every length on this page is derived from these. */
const PILOT = { auditDay: 1, shadowEnds: 15, liveStarts: 16, days: 30 } as const;

const span = (from: number, to: number) => (from === to ? `Day ${from}` : `Days ${from} to ${to}`);
const count = (x: number) => x.toLocaleString("en-US");

export const metadata: Metadata = {
  title: "Pilot",
  description: `Run Eyeball beside your store for ${PILOT.days} days: you change nothing on your site until day ${PILOT.liveStarts}, and you pay nothing until an agent does.`,
};

export default function Pilot() {
  const { auditDay, shadowEnds, liveStarts, days } = PILOT;
  const shadowStarts = auditDay + 1;
  const fee = Math.round(EYEBALL_FEE * 100);

  // What each step said at the made-up store: day 1 from its made-up log, the rest from its made-up day.
  const log = auditText(sampleLog());
  const day = today();
  const sum = summarise(day);
  const sold = day.find((v) => v.state === "bought");

  const stages: Stage[] = [
    {
      id: "audit",
      from: auditDay,
      to: auditDay,
      when: span(auditDay, auditDay),
      name: "The audit",
      title: `${span(auditDay, auditDay)}: the audit`,
      give: ["One day of access logs."],
      get: ["A count of the agents already visiting.", "And what their visits skipped."],
      said: [
        { label: "Visits from an AI agent acting for a person", value: count(log.forPerson), ticket: "dropped" },
        { label: "Of them, read a page that carries sponsored listings", value: count(log.forPersonListing), ticket: "dropped" },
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
      give: ["Your terms.", "Eyeball prices each agent visit at them, beside your site. Nothing is served to an agent."],
      get: ["The tally every morning."],
      said: [
        { label: `Of one day's ${count(sum.visits)} visits, would have paid their way`, value: count(sum.paid) },
        { label: "They would have brought", value: dollars(sum.earned) },
      ],
      next: { href: "/terms", label: "Set your terms for these visits" },
    },
    {
      id: "live",
      from: liveStarts,
      to: days,
      when: span(liveStarts, days),
      name: "The live door",
      title: `${span(liveStarts, days)}: the live door`,
      give: ["One category.", "Signed agents get your labelled sponsored listings, or pay your toll."],
      get: ["Every receipt."],
      said: [
        { label: `Of one day's ${count(sum.visits)} visits, carried a sponsored listing to a person`, value: count(sum.carried), ticket: "carried" },
        { label: "Of those people, bought", value: count(sum.bought), ticket: "bought" },
        { label: "The store keeps, after Eyeball's fee", value: dollars(sum.kept), paid: true },
      ],
      next: sold ? { href: `/visits/${sold.id}`, label: "Read one of those receipts" } : null,
    },
  ];

  const starts: Start[] = [
    { id: "audit", name: "The audit", when: stages[0].when, line: `We want to start with the audit: one day of our access logs, on day ${auditDay}.` },
    { id: "shadow", name: "The shadow door", when: stages[1].when, line: "We want to start with the shadow door: each agent visit priced at our terms, and nothing served to an agent." },
    { id: "live", name: "The live door", when: stages[2].when, line: "We want to start with the live door, in one category." },
  ];

  return (
    <>
      <div className="wrap"><div className={`pagehead ${s.head}`}>
        <h1 className="display">
          Run Eyeball beside your store for <span className="num">{days}</span> days.
          <span className="beat">
            <span className={s.clause}>You change nothing on your site until day&nbsp;{liveStarts},</span>{" "}
            <span className={s.clause}>and you pay nothing until an agent does.</span>
          </span>
        </h1>
        <div className="acts">
          <a className="btn" href="#ask">Ask for a pilot</a>
        </div>
      </div></div>

      <section className={`sec ${s.daysSec}`}>
        <Days stages={stages} days={days} liveStarts={liveStarts} saidAt={`At ${STORE.name}, the made-up store, this step said:`} />
      </section>

      <section className="sec">
        <div className="wrap">
          <div className={`chapter ${s.term}`}>
            <h2 className="head">What it costs</h2>
            <dl className={`facts ${s.cost}`}>
              <div><dt>For the {days} days</dt><dd>Nothing</dd></div>
              <div><dt>After that, of every dollar agents bring you</dt><dd className="paid num">{fee}¢</dd></div>
              <div><dt>On a visit that pays nothing</dt><dd>Nothing</dd></div>
            </dl>
          </div>
          <div className={`chapter ${s.term}`}>
            <h2 className="head">When it stops</h2>
            <p className={s.stop}>Any day you say.</p>
          </div>
        </div>
      </section>

      <section className={`sec ${s.askSec}`} id="ask">
        <Request
          starts={starts}
          days={days}
          fee={fee}
          email={process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null}
          examples={{ store: STORE.name, seller: "Our own retail media team", visits: count(log.forPerson) }}
        />
      </section>
    </>
  );
}
