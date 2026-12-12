#!/usr/bin/env node
/**
 * The audit. Counts the AI agents already in your access log. Nothing leaves your machine.
 *
 *   node tools/agent-audit.ts access.log                 nginx or Apache combined, JSON lines, CloudFront, IIS or CSV
 *   cat access.log | node tools/agent-audit.ts -          read from standard input
 *   node tools/agent-audit.ts --sample                   a made-up day for the made-up store, to see the output
 *
 *   --listing "/search,/c/,/p/"   paths that carry your sponsored listings (default: common store paths)
 *   --per-thousand 18             what your sponsored listings earn per 1,000 listing-page views by people, in dollars
 *   --toll 0.08                   a toll to price the same visits at, in dollars
 *   --json out.json               also write the full result as JSON
 *   --report out.md               also write the result as one page you can forward
 *   --store "Halden Goods"        the name to put on that page
 *   --domain halden.example       add what your robots.txt tells AI agents, if the door survey has read it
 *   --extract out.jsonl           also write one line per AI agent visit (agent, path, time, status; no IP
 *                                 addresses, cookies or referrers), which is what the shadow door needs
 *   --help
 */
import { createReadStream } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createAudit, money, LISTING_DEFAULT } from "../lib/audit/audit.ts";
import { extractLine } from "../lib/audit/extract.ts";
import { createLineReader } from "../lib/audit/parse.ts";
import { reportMarkdown } from "../lib/audit/report.ts";
import { sampleLog } from "../lib/audit/sample.ts";
import { FOR_A_PERSON } from "../lib/doors/agents.ts";
import { doorOf, type Survey } from "../lib/doors/survey.ts";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const value = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a, i) => !a.startsWith("--") && !(args[i - 1] ?? "").match(/^--(listing|per-thousand|toll|json|report|store|domain|extract)$/));

if (flag("--help") || flag("-h") || (!file && !flag("--sample"))) {
  console.log((await readFile(fileURLToPath(import.meta.url), "utf8")).split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
  process.exit(flag("--help") || flag("-h") ? 0 : 2);
}

const listing = value("--listing")?.split(",").map((s) => s.trim()).filter(Boolean) ?? LISTING_DEFAULT;
const audit = createAudit({ listing });
const extract: string[] = [];
const readForExtract = value("--extract") ? createLineReader() : null;
const take = (line: string) => {
  audit.add(line);
  const hit = readForExtract?.(line);
  const row = hit ? extractLine(hit, listing) : null;
  if (row) extract.push(JSON.stringify(row));
};
if (flag("--sample")) {
  for (const line of sampleLog().split("\n")) take(line);
} else {
  const input = file === "-" ? process.stdin : createReadStream(file!);
  for await (const line of createInterface({ input, crlfDelay: Infinity })) take(line);
}
const a = audit.result();
const n = (x: number) => x.toLocaleString("en-US");
const usd = (x: number) => `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

if (a.read === 0) {
  console.error(`Read ${n(a.lines)} lines and understood none. Expected nginx or Apache combined logs, JSON lines, a W3C log with a #Fields line, or CSV with a user-agent column.`);
  process.exit(1);
}

const out: string[] = [];
if (flag("--sample")) out.push("A made-up day for Halden Goods, a made-up store. Run it on your own log to see yours.", "");
out.push(`${n(a.forPerson)} visits in this log came from an AI agent acting for a person.`);
out.push(`${n(a.forPersonListing)} of them read a page that carries your sponsored listings.${a.forPersonRefused ? ` ${n(a.forPersonRefused)} were turned away.` : ""}`, "");
out.push(`Lines read: ${n(a.read)} of ${n(a.lines)}${a.from ? `, from ${a.from} to ${a.to}` : ""}`, "");
out.push("Who came", `  people                          ${n(a.people).padStart(10)}`);
out.push(`  AI agents for a person          ${n(a.forPerson).padStart(10)}`);
out.push(`  AI search crawlers              ${n(a.byKind["ai search"]).padStart(10)}`);
out.push(`  AI training crawlers            ${n(a.byKind["ai training"]).padStart(10)}`);
out.push(`  search engines                  ${n(a.byKind["search engine"]).padStart(10)}`);
out.push(`  other bots                      ${n(a.byKind["other bot"] + a.byKind.unknown).padStart(10)}`, "");
out.push("AI agents, busiest first", `  ${"agent".padEnd(22)}${"run by".padEnd(14)}${"kind".padEnd(15)}${"visits".padStart(9)}${"listing".padStart(9)}${"refused".padStart(9)}`);
for (const r of a.agents) out.push(`  ${r.name.padEnd(22)}${r.maker.padEnd(14)}${r.kind.padEnd(15)}${n(r.visits).padStart(9)}${n(r.listing).padStart(9)}${n(r.refused).padStart(9)}`);
out.push("");
const perThousand = value("--per-thousand") ? Number(value("--per-thousand")) : null;
const toll = value("--toll") ? Number(value("--toll")) : null;
if (perThousand !== null || toll !== null) {
  const m = money(a, perThousand ?? 0, toll ?? 0);
  if (perThousand !== null) out.push(`At ${usd(perThousand)} per 1,000 listing-page views, people making those ${n(a.forPersonListing)} visits would have earned you ${usd(m.skipped)}. The agents earned you $0.00.`);
  if (toll !== null) out.push(`At a ${usd(toll)} toll, the ${n(a.forPerson)} agent visits would have paid ${usd(m.atToll)}.`);
  out.push("");
} else {
  out.push("Add --per-thousand <dollars> (what your sponsored listings earn per 1,000 listing-page views) to see what these visits skipped.", "");
}
out.push("This is a floor. An agent that drives an ordinary browser looks like a person in a log, and is counted as one here.");
if (a.signed) out.push(`${n(a.signed)} requests carried a Signature-Agent header: those agents signed who they are.`);
console.log(out.join("\n"));
if (value("--json")) await writeFile(value("--json")!, JSON.stringify(a, null, 1));
if (value("--extract")) {
  await writeFile(value("--extract")!, extract.length ? `${extract.join("\n")}\n` : "");
  console.log(`\nWrote ${n(extract.length)} AI agent visits to ${value("--extract")}. It holds no IP addresses, cookies or referrers.`);
}
if (value("--report")) {
  await writeFile(value("--report")!, reportMarkdown(a, { store: value("--store"), perThousand, toll, sample: flag("--sample"), door: await doorLine(value("--domain")) }));
  console.log(`\nWrote the one-page report to ${value("--report")}.`);
}

/** What the door survey read in this domain's robots.txt, as one paragraph, or null when it has no record. */
async function doorLine(domain: string | undefined): Promise<string | null> {
  if (!domain) return null;
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "door-survey", "latest.json");
  const survey = JSON.parse(await readFile(file, "utf8").catch(() => "null")) as Survey | null;
  const r = survey?.records.find((x) => x.domain === domain.toLowerCase().replace(/^www\./, ""));
  if (!survey || !r) return `The door survey has not read ${domain} yet. Add it to data/door-survey/stores.json and run \`npm run doors\`.`;
  const on = `Read on ${survey.capturedOn}.`;
  const d = doorOf(r);
  if (d === "unread") {
    // Only a 4xx is a refusal. A redirect to no file, a web page or silence is not called one.
    const refused = r.http !== null && r.http >= 400 && r.http < 500;
    return `${on} ${refused ? `Your site refused a plain request for robots.txt (HTTP ${r.http})` : "Your site gave a plain request for robots.txt no file"}, so something in front of it already decides which agents reach your listings.`;
  }
  if (d === "shut") {
    const shut = FOR_A_PERSON.filter((t) => r.agents[t]?.verdict === "shut");
    return `${on} ${r.wildcard === "shut" ? "It tells every agent it does not name to stay out, including the ones that shop for a person." : `It tells ${shut.join(", ")} to stay out. Those are agents that come because a person asked.`}`;
  }
  if (d === "ajar") return `${on} It shuts out ${r.shutNamed.length} AI crawler${r.shutNamed.length === 1 ? "" : "s"} by name and leaves the agents that shop for a person free to read your listing pages.`;
  return `${on} It leaves every AI agent we can name free to read your listing pages.`;
}
