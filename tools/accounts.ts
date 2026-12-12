#!/usr/bin/env node
/**
 * The named-accounts list. Joins the buyers found in docs/research/03-buyers-and-partners.md with
 * each one's door from the survey (data/door-survey/latest.json), and writes the first line to send.
 *
 *   node tools/accounts.ts            write docs/07-accounts.md and data/accounts.csv
 *   node tools/accounts.ts --print    print the markdown, write nothing
 *   node tools/accounts.ts --help
 *
 * Run `npm run doors` first so each line quotes a file read this week. People change seats often:
 * confirm a name on the company's own page on the day you write.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FOR_A_PERSON } from "../lib/doors/agents.ts";
import { doorOf, summariseSurvey, type DoorRecord, type Survey } from "../lib/doors/survey.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log((await readFile(fileURLToPath(import.meta.url), "utf8")).split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
  process.exit(0);
}

const survey = JSON.parse(await readFile(path.join(ROOT, "data/door-survey/latest.json"), "utf8")) as Survey;
const research = await readFile(path.join(ROOT, "docs/research/03-buyers-and-partners.md"), "utf8");
const byDomain = new Map(survey.records.map((r) => [r.domain, r]));
/** Where the research names a parent company and the survey read the storefront. */
const STOREFRONT: Record<string, string> = { "adusa.com": "stopandshop.com", "wakefern.com": "shoprite.com", "expediagroup.com": "expedia.com", "shopify.com": "shop.app", "uber.com": "ubereats.com" };
const doorFor = (domain: string) => byDomain.get(domain) ?? byDomain.get(STOREFRONT[domain] ?? "");

/** Markdown cell to plain words: links and bare URLs out, emphasis out. */
const plain = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1")
    .replace(/\s*\((?:[^()]*?)https?:\/\/[^)]*\)/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\*\*|`/g, "")
    .replace(/\s+/g, " ")
    .trim();
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(" ", n - 1))}…`);
const cell = (s: string) => s.replace(/\|/g, "/");

type Account = { company: string; domain: string; ads: string; stance: string; who: string; group: string };

/** The three store tables in section 1 of the research file. */
function accounts(): Account[] {
  const out: Account[] = [];
  const section = research.slice(research.indexOf("## 1. Stores"), research.indexOf("## 2. Retail media technology"));
  let group = "";
  for (const line of section.split("\n")) {
    if (line.startsWith("### ")) group = line.replace(/^### \d\w\.\s*/, "");
    if (!line.startsWith("|")) continue;
    const c = line.split("|").map((x) => x.trim());
    if (c.length < 8 || c[1] === "Company" || c[1].startsWith("---")) continue;
    const domain = (c[2].match(/[a-z0-9-]+\.[a-z.]+/i) ?? [""])[0].toLowerCase();
    out.push({ company: plain(c[1]), domain, ads: clip(plain(c[3]), 90), stance: clip(plain(c[5]), 200), who: clip(plain(c[6]), 260), group });
  }
  return out;
}

/** A comment that is really about AI agents, not one that only says "user agents" or names a bot. */
const ABOUT_AI = /\bAI\b|\bLLMs?\b|llms\.txt|GPT|agentic|buy-for-me|answer engine|agent (?:use|policy)/i;
const personShut = (r: DoorRecord) => FOR_A_PERSON.filter((t) => r.agents[t]?.verdict === "shut");

/** What the account's own file says, in one line, and the opening sentence built from it. */
function door(r: DoorRecord | undefined): { state: string; says: string; opener: string } {
  if (!r) return { state: "not in the survey", says: "", opener: "No file read yet: add the domain to data/door-survey/stores.json and run `npm run doors`." };
  const d = doorOf(r);
  // The file's own line about AI, with comment marks and box drawing taken off. Too short to mean anything: left out.
  const line = (r.aiLines.find((l) => ABOUT_AI.test(l)) ?? "").replace(/[\u2500-\u257f]/g, " ").replace(/^[\s#*=\-_.]+|[\s#*=\-_.]+$/g, "").replace(/\s+/g, " ");
  const quote = line.length >= 6 ? `“${clip(line, 110)}”` : "";
  const crawlers = (n: number) => `${n} AI crawler${n === 1 ? "" : "s"}`;
  if (d === "unread") {
    // Only a 4xx is a refusal. A redirect that leads to no file, a web page, or silence is not, and is never called one.
    const refused = r.http !== null && r.http >= 400 && r.http < 500;
    const says = r.http === null ? "no answer to a plain request for robots.txt"
      : refused ? `HTTP ${r.http} to a plain request for robots.txt`
      : r.http >= 300 && r.http < 400 ? `HTTP ${r.http} to a plain request for robots.txt, and no file after it`
      : "a web page where robots.txt should be";
    return {
      state: refused ? "refused our reader" : "gave our reader no file",
      says,
      opener: refused
        ? "When we asked your site for its robots.txt with a plain reader, it refused. So a wall already decides which agents reach your listings, and it cannot tell one that would pay from one that would not."
        : "When we asked your site for its robots.txt with a plain reader, no file came back. So something in front of your site already decides which agents reach your listings, and it cannot tell one that would pay from one that would not.",
    };
  }
  if (d === "shut") {
    const who = personShut(r);
    const everyone = r.wildcard === "shut";
    return {
      state: "shut to a person's agent",
      says: everyone ? "shuts out every agent it does not name" : `names and shuts out ${who.join(", ")}`,
      opener: everyone
        ? "Your robots.txt tells every AI agent you have not named to stay out, including the ones that shop for a person. There is no line in it for an agent that would pay to come in."
        : `Your robots.txt tells ${who.slice(0, 3).join(", ")} to stay out. Those are agents that come because a person asked. There is no line in it for one that would pay to come in.`,
    };
  }
  if (d === "ajar") {
    return {
      state: "open to a person's agent",
      says: `shuts out ${crawlers(r.shutNamed.length)} by name${quote ? `; has the line ${quote}` : ""}`,
      opener: `Your robots.txt shuts out ${crawlers(r.shutNamed.length)} by name and leaves the agents that shop for a person free to read your listing pages. Nothing those agents read is a sponsored listing.`,
    };
  }
  return {
    state: "open",
    says: quote ? `has the line ${quote}` : r.signals.length ? "carries a Content-Signal line for AI use" : r.served === "missing" ? "no robots.txt" : "names no AI agent to shut out",
    opener: quote
      ? `Your robots.txt has a line about AI: ${quote}. Its rules leave the agents that shop for a person free to read your listing pages, and nothing they read there is a sponsored listing.`
      : "Your robots.txt leaves every AI agent we can name free to read your listing pages. Nothing they read there is a sponsored listing.",
  };
}

const rows = accounts().map((a) => ({ ...a, record: doorFor(a.domain), ...door(doorFor(a.domain)) }));

/** Tier A: sites in the survey whose own file already talks about AI. Somebody there wrote those lines. */
const SELLS = new Set(["store", "marketplace", "grocery", "delivery", "travel"]);
const tierA = survey.records
  .filter((r) => SELLS.has(r.kind) && r.served === "robots" && (r.aiLines.some((l) => ABOUT_AI.test(l)) || r.signals.length > 0))
  .filter((r) => !["amazon.com", "walmart.com"].includes(r.domain))
  .map((r) => ({ r, ...door(r) }))
  .sort((a, b) => b.r.aiLines.length + b.r.signals.length - (a.r.aiLines.length + a.r.signals.length));

const sum = summariseSurvey(survey.records);
const md: string[] = [];
md.push(
  "# 07 · Named accounts",
  "",
  `Written by \`node tools/accounts.ts\` from the buyer research and the door survey of ${survey.capturedOn}. Do not edit by hand; run it again after \`npm run doors\`.`,
  "",
  `Each row pairs what the research found about the company with what its own robots.txt said when we read it. The last column is a first sentence you can send as it stands, because it is a fact about their site. The survey read ${sum.read} of ${sum.stores} files; ${sum.wall} sites refused the reader.`,
  "",
  "**Before you write to anyone:** confirm the name and title on the company's own page that day. Five of the fifteen largest seats changed hands in 2026. Names here come from pages read on 2026-12-09 and are sourced in `docs/research/03-buyers-and-partners.md`, section 1.",
  "",
  "## Start here: the eleven warmest",
  "",
  "| Account | Person, as sourced | Why now | Ask |",
  "|---|---|---|---|",
  "| eBay | Alex Kazim, VP, eBay Services; Avritti Khandurie Mittal, VP, Product, eBay Services | Bans buy-for-me agents \"except with the prior express permission of eBay\", began blocking Meta's Muse in November 2026, and has published no way to ask. | A terms file is the way to ask. Offer the audit, then draft their terms with them. |",
  "| Kroger | Melanie Zimmermann, group vice president, Kroger Precision Marketing (reported 2026-11-18); Nick Hamilton, SVP, Technology | New in the seat, from Criteo. Sells ads in its own assistant; no outside-agent deal found. | The audit, framed as a number to bring to a first-quarter plan. |",
  "| The Home Depot | Christine Foster, General Manager, Orange Apron Media (since 2026-09-08) | New in the seat. Lets agents in through ChatGPT and Google; has said nothing about ads shown to them. On the IAB ALM programme, Feb 1 to 3. | Write the week before ALM, citing her session. |",
  "| Instacart | Ali Miller, General Manager of Advertising | A buyer and a channel: Carrot Ads serves more than 240 grocery partners. | One conversation about the receipt on top of Carrot Ads. |",
  "| Best Buy | Lisa Valentino, chief ads and media officer (2026-07-14) | Muse sends shoppers there by default; its Chief AI Transformation Officer speaks at NRF on Jan 10. Gravity is reported to count it as a client: check that first. | The audit. |",
  "| Chewy | Frank Mulcahy, head of ads (2026-06-04) | Its own ad platform; its chief executive says a team is \"shaping protocol or commerce protocols\" with Google and OpenAI. | The audit, then ask who is on that team. |",
  "| Mercado Libre | Jesus Moreno Sosa, Senior Vice President of Advertising (2026-10-28) | The only retail media head found on record: \"Agentic Commerce isn't only a new surface; it's a new concept for how we advertise.\" | A conversation. Ask what unit he would bill on. |",
  "| Topsort (channel) | Regina Ye, Co-founder and CEO | Speaks at NRF on Jan 11 on retailers owning monetisation \"in an agentic world\". Sponsored Prompts reaches a store's own chatbot only. | A shared pilot with one of their marketplaces. |",
  "| Kevel (channel) | James Avery, founder and CEO | Kevel's blog: \"If a customer checks out on ChatGPT, they never see ads on your retail media network.\" Its partner form takes technology providers. | The partner form this week, then a founder note. |",
  "| TIME (later) | Mark Howard, chief operating officer | The only publisher found selling ads to agents; Perplexity blocked them. He has no proof an agent used an ad. | Keep warm. Not a first-market account. |",
  "| Kiri Masters (press) | Author, Retail Media Breakfast Club | Wrote on 2026-12-08 about selling a spot in an AI-built basket \"when someone else's agent is doing the shopping\". | Send the first published count before anyone else sees it. |",
  "",
  `## Tier A: ${tierA.length} sellers whose own file already talks about AI`,
  "",
  "Somebody at each of these wrote a line about AI into robots.txt. That person exists, is findable and already cares. Find them (the file's commit, a job title with \"SEO\", \"agentic\" or \"AI\" in it, a LinkedIn post) and send the line back to them.",
  "",
  "| Site | Kind | Their door | What their file says | First sentence |",
  "|---|---|---|---|---|",
  ...tierA.map((t) => `| ${t.r.name} (${t.r.domain}) | ${t.r.kind} | ${t.state} | ${cell(t.says)} | ${cell(t.opener)} |`),
  "",
  `## Every account in the research (${rows.length})`,
  "",
);
let group = "";
for (const a of rows) {
  if (a.group !== group) {
    group = a.group;
    md.push(`### ${group}`, "", "| Company | Ad business | Their door, " + survey.capturedOn + " | On outside agents | Who, as sourced | First sentence |", "|---|---|---|---|---|---|");
  }
  md.push(`| ${cell(a.company)} | ${cell(a.ads)} | ${a.state}${a.says ? `: ${cell(a.says)}` : ""} | ${cell(a.stance)} | ${cell(a.who)} | ${cell(a.opener)} |`);
  const next = rows[rows.indexOf(a) + 1];
  if (!next || next.group !== group) md.push("");
}
md.push(
  "## Channels: the platforms that already hold the campaigns",
  "",
  "| Platform | Reach | Person, as sourced | What they have said or shipped | The ask |",
  "|---|---|---|---|---|",
  "| Kevel | \"over 100+\" commerce media networks; names Tesco, Dollar General, John Lewis, Home Depot's Orange Apron Media | James Avery, founder and CEO | Blog (updated 2026-12-02): \"If a customer checks out on ChatGPT, they never see ads on your retail media network.\" Raised $52M in October 2026. | Build the slate adapter on its API. Apply through https://www.kevel.com/lp/partners. |",
  "| Topsort | \"100+ retailers in 40+ countries\"; names Coles, DoorDash, Woolworths, Falabella | Regina Ye, Co-founder and CEO | Sponsored Prompts over its MCP server, for a marketplace's own chatbot, at \"no additional platform fee\". | A shared pilot: their slot, our door and receipt, one marketplace. |",
  "| Mirakl Ads | \"close to 50 leading retailers\"; names Lowe's, Ulta Beauty, Debenhams | not found | MCP tool \"Get Sponsored Products\", \"natively callable by any LLM-based shopping agent\". Mirakl Nexus calls itself neutral infrastructure. | Ask how a retailer bills for a listing an outside agent showed. |",
  "| Koddi | count not found; names Babylist, Gopuff | not found | Survey of 150 commerce media leaders; conversational monetisation on its roadmap. | A conversation. |",
  "| Instacart Carrot Ads | \"over 310 retailer-owned sites\"; Hy-Vee and Gopuff run on it | Ali Miller, General Manager of Advertising | Ads in its own assistant. \"Nobody has a definitive answer on how agentic commerce will land with consumers at scale yet.\" | The receipt as an add-on for Carrot Ads partners. |",
  "| Criteo | \"200+ retailers\" | not approached | Recommendation service over MCP; first ad tech partner in OpenAI's ad pilot. | Do not pitch. Watch. |",
  "| Pacvue, Skai (buy side) | 100+ and 300+ retail media networks | not approached | Reports that advertisers read. | Later: a \"shown by an agent\" line has to appear in their reports. |",
  "",
  "## The agent at the door",
  "",
  "| Who | Why | Ask |",
  "|---|---|---|",
  "| Browserbase, Anchor Browser, Block's Goose | In Cloudflare's first cohort of signed agents, so they already sign requests with Web Bot Auth. Store walls turn their traffic away daily. | Send signed visits to the demo door, read the terms file, return one signed report. Offer to write the code. |",
  "| OpenAI (ChatGPT agent) | Signs with Web Bot Auth today; its guide for stores offers nothing for the visit. | Not a first call. Cite its signing as proof the identity layer exists. |",
  "| Meta (Muse) | 53% of agent traffic on retail sites on Black Friday (DataDome); blocked by Amazon and eBay; Amazon says it does not identify itself. | After one store pilot: standard terms are worth more to Meta than to anyone. |",
  "| Perplexity | Blocked TIME's agent ads as deceptive. | Ask what a sponsored listing would need for its agent to pass it on. The answer shapes the label rule. |",
  "",
  "## People to write to before their session",
  "",
  "The NRF and IAB ALM programmes name these people and their sessions (research/03, section 5b). Write the week before, one line on the session, one fact from their own robots.txt.",
  "",
  "| When | Person, title as printed | Company | Session |",
  "|---|---|---|---|",
  "| Jan 10, NRF | Tracy Poulliot, \"EVP of eCommerce and Marketing\"; Sean Scott, \"SVP, AI Shopping Product\" | Walmart | \"Beyond the buzz: How Walmart is building the future of agentic commerce at scale\" |",
  "| Jan 10, NRF | James Lane, \"Chief AI Transformation Officer\" | Best Buy | \"The Agentic Commerce Playbook: Lessons from Early Movers\" |",
  "| Jan 10, NRF | Rafe Colburn, Chief Product and Technology Officer | Etsy | \"How Levi's & Etsy are rewiring their businesses for today's agentic AI era\" |",
  "| Jan 10, NRF | Oscar Mullin, Technology Sr Vice President | Mercado Libre | \"Agentic AI that pays off\" |",
  "| Jan 10, NRF | Scot Wingo, CEO & Co-Founder | ReFiBuy | \"The agentic commerce stack: Who owns the next transaction?\" |",
  "| Jan 11, NRF | Regina Ye, Co-founder and CEO | Topsort | \"Who owns the future of commerce? How retailers can own discovery, intelligence and monetization in an agentic world\" |",
  "| NRF | Agustina Sartori, \"Vice President, Agentic Commerce & Experience\" | Ulta Beauty | speaker list |",
  "| NRF | Joe Cano, \"SVP - Digital & Media Network\" | Lowe's | speaker list |",
  "| NRF | Vinit Tople, \"VP of AI and Developer Platforms\" | Nordstrom | speaker list |",
  "| Feb 1 to 3, IAB ALM | Christine Foster, General Manager, Orange Apron Media | The Home Depot | programme |",
  "| Feb 1 to 3, IAB ALM | Matthew Jacobs, Head of Agentic Technologies | IAB Tech Lab | programme |",
  "| Feb 1 to 3, IAB ALM | Collin Colburn, Vice President, Commerce Center | IAB | programme |",
  "",
  "## What this list does not have",
  "",
  "- Email addresses. None were collected. Find each on the day, from the company's own pages.",
  "- The person who owns agent policy at most of these companies. The research found it often sits with the chief digital or technology officer, not retail media. Ask every first contact who that is.",
  "- A second look at any title. Each was read once, on 2026-12-09.",
  "",
);

const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;
const csv = [
  ["company", "domain", "ad_business", "door", "file_says", "on_outside_agents", "who_as_sourced", "first_sentence"].join(","),
  ...rows.map((a) => [a.company, a.domain, a.ads, a.state, a.says, a.stance, a.who, a.opener].map(csvCell).join(",")),
  ...tierA.filter((t) => !rows.some((a) => a.domain === t.r.domain)).map((t) => [t.r.name, t.r.domain, "", t.state, t.says, "", "", t.opener].map(csvCell).join(",")),
].join("\n");

if (args.includes("--print")) {
  console.log(md.join("\n"));
} else {
  await writeFile(path.join(ROOT, "docs/07-accounts.md"), md.join("\n"));
  await writeFile(path.join(ROOT, "data/accounts.csv"), `${csv}\n`);
  console.log(`docs/07-accounts.md: ${rows.length} researched accounts (${rows.filter((r) => r.record).length} with a door on file), ${tierA.length} tier A sites.`);
  console.log(`data/accounts.csv: ${csv.split("\n").length - 1} rows.`);
}
