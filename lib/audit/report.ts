/**
 * The audit as one page a head of retail media can forward. Every number is from the reader's own
 * log and the reader's own prices. The store's door, when given, is from the door survey.
 */
import { money, type Audit } from "./audit.ts";

export type ReportOptions = {
  store?: string;
  perThousand?: number | null;
  toll?: number | null;
  /** True when the log is the made-up sample day. */
  sample?: boolean;
  /** One line about the store's robots.txt, from the door survey, with the date it was read. */
  door?: string | null;
};

const n = (x: number) => x.toLocaleString("en-US");
const usd = (x: number) => `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const share = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(part / whole < 0.1 ? 2 : 1)}%` : "0%");

export function reportMarkdown(a: Audit, o: ReportOptions = {}): string {
  const who = o.store ?? "your store";
  const visitors = a.people + a.forPerson;
  const out: string[] = [];
  out.push(`# AI agents in ${who}'s access log`, "");
  if (o.sample) out.push("This day is made up, for a made-up store. Run the audit on your own log to see yours.", "");
  out.push(`**${n(a.forPerson)} visits came from an AI agent acting for a person.** ${n(a.forPersonListing)} of them read a page that carries your sponsored listings.${a.forPersonRefused ? ` ${n(a.forPersonRefused)} were turned away by your site.` : ""}`, "");
  out.push(`That is ${share(a.forPerson, visitors)} of the visits made by people or for them (${n(a.forPerson)} of ${n(visitors)}).`, "");
  out.push(`Read ${n(a.read)} of ${n(a.lines)} log lines${a.from ? `, from ${a.from} to ${a.to}` : ""}.`, "");
  out.push("## Who came", "", "| Visitor | Visits |", "|---|---:|");
  out.push(`| People | ${n(a.people)} |`, `| AI agents acting for a person | ${n(a.forPerson)} |`, `| AI search crawlers | ${n(a.byKind["ai search"])} |`, `| AI training crawlers | ${n(a.byKind["ai training"])} |`, `| Search engines | ${n(a.byKind["search engine"])} |`, `| Other bots | ${n(a.byKind["other bot"] + a.byKind.unknown)} |`, "");
  if (a.agents.length) {
    out.push("## The AI agents, busiest first", "", "| Agent | Run by | Came | Visits | On listing pages | Turned away |", "|---|---|---|---:|---:|---:|");
    for (const r of a.agents) out.push(`| ${r.name} | ${r.maker} | ${r.kind === "for a person" ? "for a person" : r.kind === "ai search" ? "to index for search" : "to train a model"} | ${n(r.visits)} | ${n(r.listing)} | ${n(r.refused)} |`);
    out.push("");
  }
  const hasRate = o.perThousand != null && o.perThousand > 0;
  const hasToll = o.toll != null && o.toll > 0;
  if (hasRate || hasToll) {
    const m = money(a, o.perThousand ?? 0, o.toll ?? 0);
    out.push("## What those visits were worth", "");
    if (hasRate) out.push(`At your rate of ${usd(o.perThousand!)} per 1,000 listing-page views, people making those ${n(a.forPersonListing)} visits would have earned you ${usd(m.skipped)}. The agents earned you $0.00.`, "");
    if (hasToll) out.push(`At a toll of ${usd(o.toll!)}, the ${n(a.forPerson)} agent visits would have paid ${usd(m.atToll)}.`, "");
  }
  if (o.door) out.push("## What your robots.txt tells them", "", o.door, "");
  out.push("## How far to trust this", "");
  out.push("It is a floor. An agent that drives an ordinary browser looks like a person in a log and is counted as one here. Agents are recognised by the name they send, which the makers document and anyone can copy.", "");
  if (a.signed) out.push(`${n(a.signed)} requests carried a Signature-Agent header: those agents signed who they are.`, "");
  out.push("## The next step", "");
  out.push("Fourteen days of the same count, priced each morning at terms you choose: which of your sponsored listings each agent visit would have been offered, and what a toll would have brought. Nothing on your site changes.", "");
  return out.join("\n");
}
