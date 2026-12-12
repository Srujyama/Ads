#!/usr/bin/env node
/**
 * The shadow door. Prices a day of AI agent visits at your own terms. Nothing on your site changes.
 *
 *   node tools/agent-audit.ts access.log --extract visits.jsonl     first: write the day's agent visits
 *   node tools/shadow-tally.ts visits.jsonl campaigns.csv           then: price them
 *   node tools/shadow-tally.ts --sample                             a made-up day at the made-up store
 *
 *   campaigns.csv needs the columns id, name, bid, keywords (advertiser is optional).
 *   A bid is what the advertiser pays, in dollars, for one listing an agent shows a person.
 *
 *   --toll 0.02    what a visit that carries nothing pays, in dollars
 *   --floor 0.25   the lowest price a sponsored listing may clear at
 *   --slots 2      how many sponsored listings one visit may be offered
 *   --json out.json
 *   --help
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { LISTING_DEFAULT } from "../lib/audit/audit.ts";
import { extractLine, type ExtractLine } from "../lib/audit/extract.ts";
import { createLineReader } from "../lib/audit/parse.ts";
import { sampleLog } from "../lib/audit/sample.ts";
import { CATALOGUE } from "../lib/eyeball/world.ts";
import { parseCampaigns, shadow, SHADOW_DEFAULT, type Campaign } from "../lib/shadow/tally.ts";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const value = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const files = args.filter((a, i) => !a.startsWith("--") && !(args[i - 1] ?? "").match(/^--(toll|floor|slots|json)$/));

if (flag("--help") || flag("-h") || (!flag("--sample") && files.length < 2)) {
  console.log((await readFile(fileURLToPath(import.meta.url), "utf8")).split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
  process.exit(flag("--help") || flag("-h") ? 0 : 2);
}

const num = (n: string, fallback: number) => { const v = value(n); const x = v === undefined ? fallback : Number(v); if (!Number.isFinite(x) || x < 0) { console.error(`${n} needs a number, got "${v}".`); process.exit(2); } return x; };
const terms = { toll: num("--toll", SHADOW_DEFAULT.toll), floor: num("--floor", SHADOW_DEFAULT.floor), slots: Math.max(1, Math.round(num("--slots", SHADOW_DEFAULT.slots))) };

let lines: ExtractLine[];
let campaigns: Campaign[];
if (flag("--sample")) {
  const read = createLineReader();
  lines = sampleLog().split("\n").map((l) => read(l)).flatMap((hit) => { const row = hit ? extractLine(hit, LISTING_DEFAULT) : null; return row ? [row] : []; });
  // The made-up store's own sponsored listings, as a campaign export would give them.
  campaigns = parseCampaigns(["id,name,advertiser,bid,keywords", ...CATALOGUE.filter((p) => p.bid !== undefined).map((p) => `${p.id},"${p.brand} ${p.name}",${p.brand},${p.bid},"${p.category} ${p.features.join(" ")}"`)].join("\n"));
} else {
  lines = (await readFile(files[0], "utf8")).split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as ExtractLine);
  try { campaigns = parseCampaigns(await readFile(files[1], "utf8")); } catch (e) { console.error((e as Error).message); process.exit(1); }
}
if (!campaigns.length) { console.error("No campaigns with a bid above zero were found in the campaign file."); process.exit(1); }

const t = shadow(lines, campaigns, terms);
const n = (x: number) => x.toLocaleString("en-US");
const usd = (x: number) => `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const cents = (x: number) => (x < 1 ? `${Math.round(x * 100)}¢` : usd(x));
const out: string[] = [];
if (flag("--sample")) out.push("A made-up day at Halden Goods, a made-up store, priced with its made-up campaigns.", "");
out.push(`${n(t.visits)} visits came from an AI agent acting for a person and were let in.${t.refused ? ` ${n(t.refused)} more had already been turned away.` : ""}`);
out.push(`On ${n(t.withOffer)} of them you had a sponsored listing to offer: ${n(t.offers)} listings from ${n(campaigns.length)} campaigns.`, "");
out.push("What those visits paid, and what they would have paid");
const row = (label: string, amount: number, note = "") => `  ${label.padEnd(50)}${usd(amount).padStart(10)}${note}`;
out.push(row("as it was", 0));
out.push(row(`if every visit had paid your ${cents(terms.toll)} toll`, t.ifTolled));
out.push(row("if every visit had carried what you could offer", t.ifCarried));
out.push(row("    of which advertisers pay for listings", t.fromListings, `   (each clears just over the next bid, never under ${cents(terms.floor)})`), "");
if (t.byCampaign.length) {
  out.push("Listings that would have been offered", `  ${"listing".padEnd(30)}${"advertiser".padEnd(16)}${"offered".padStart(8)}${"value".padStart(10)}`);
  for (const c of t.byCampaign.slice(0, 12)) out.push(`  ${c.name.slice(0, 28).padEnd(30)}${c.advertiser.slice(0, 14).padEnd(16)}${n(c.offered).padStart(8)}${usd(c.value).padStart(10)}`);
  out.push("");
}
out.push("By agent", `  ${"agent".padEnd(24)}${"let in".padStart(8)}${"with an offer".padStart(15)}${"listings worth".padStart(16)}`);
for (const a of t.byAgent) out.push(`  ${a.agent.padEnd(24)}${n(a.visits).padStart(8)}${n(a.withOffer).padStart(15)}${usd(a.value).padStart(16)}`);
out.push("");
if (t.nothingFor.length) {
  out.push("Looked for on a listing page, with nothing to offer");
  for (const x of t.nothingFor) out.push(`  ${String(x.n).padStart(5)}  ${x.words}`);
  out.push("");
}
out.push("This is a tally, not a forecast. Nobody knows yet how many agents will carry a listing, so the toll line and the carried line are the two ends.");
out.push("Listings are matched to a visit by the words in its path. Your ad server will match better.");
console.log(out.join("\n"));
if (value("--json")) await writeFile(value("--json")!, JSON.stringify({ terms, ...t }, null, 1));
