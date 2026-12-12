# Research briefs, 2026-12-09

What each research file was asked to answer. Kept so a reader can judge what was and was not looked for.

## Shared rules (every researcher)

**Context.** Eyeball is a pre-customer startup idea by two Berkeley students. A store (retailer,
marketplace, forum, publisher) lets AI shopping agents in on published terms: the agent either
carries the store's labelled sponsored listings to its person, or pays a small toll. Both sides sign
Ed25519 receipts; advertisers pay only for listings an agent actually showed; Eyeball takes 12%.
The buyer is the head of retail media at a store or marketplace. Read `README.md` and
`app/standoff/record.ts` (news already collected, checked 2026-12-05) before you start.

**Today is 2026-12-09.** Your training data ends well before today. Anything from 2026 must come
from a search or a fetched page, not from memory. Search for the newest state of every item.

**Rules for every claim.**
- Each fact gets: the claim in one plain sentence, the number if there is one, the source name, the
  URL, the date of the source, and a confidence mark: `fetched` (you opened the page and read it),
  `snippet` (seen only in a search result), or `memory` (from training data, not checked; avoid).
- Never invent a number, a name, a title, a quote or a URL. If you could not find it, write
  "not found" and say what you searched. A short true file beats a long padded one.
- Quote people exactly, in quotation marks, with the URL. Do not paraphrase a quote into quotation marks.
- Name only people who hold a public role, as reported in press, a company page or a conference
  programme. No home addresses, no personal emails, no guessing email formats.
- End the file with two lists: **What this means for Eyeball** (at most 10 bullets, each tied to
  facts above) and **What cuts against Eyeball** (be hard on it; at least 5 bullets if you found them).
- Write for a founder who will act on it tomorrow: plain words, tables where the content is a table.

**Time.** You have about 15 minutes. Run `date` when you start. Write a first complete version of
your file within 9 minutes, then spend the rest improving it. A file that exists and is 80% right
at the deadline is the goal; a perfect file that arrives late is useless. Do not edit any file
other than the ones your task names.

## T1 · Demand and market facts → `docs/research/01-demand-and-market.md`

1. **The standoff since September 2026.** Every dated event where a store, marketplace, forum or
   publisher blocked, sued, charged or struck a deal with an AI agent or its maker. Check that the
   entries in `app/standoff/record.ts` still stand, and find what has happened since 2026-11-25
   (Amazon and Meta's Muse; Amazon and Perplexity's Comet; Walmart, Target, Best Buy, eBay, Etsy,
   Shopify, Instacart and their deals with OpenAI, Google, Microsoft, Perplexity; Reddit; TIME and
   Mobian; any others).
2. **How much agent traffic there is.** Any measured share of visits or requests to retail or
   publisher sites that comes from AI agents, AI crawlers or AI referrals (Adobe holiday 2026
   figures, Similarweb, Cloudflare Radar, Akamai, HUMAN, DataDome, Imperva, TollBit State of the
   Bots). Keep the definitions apart: training crawler, search crawler, user-triggered fetch,
   agentic browser, AI referral click. Conversion rate of AI-referred visits if measured.
3. **Retail media money.** Latest annual ad revenue for Amazon Ads, Walmart Connect, Target
   Roundel, Instacart, Kroger, eBay, Etsy, Best Buy, Home Depot, Uber, DoorDash, and others that
   report it. US and worldwide retail media spend for 2026 with forecasts to 2030 (eMarketer,
   WARC, GroupM, MAGNA). The share that is on-site sponsored search and product listings.
4. **Agentic commerce size.** Forecasts (McKinsey, Morgan Stanley, Bain, Gartner, Forrester, Adobe,
   Salesforce) and adoption surveys (share of shoppers who used an AI assistant to shop, holiday 2026).
5. **Do agents skip the ads, and do retailers say they fear it?** Analyst notes, earnings-call
   remarks, executive quotes on agents bypassing sponsored listings or eroding retail media.
6. **Price points.** Pay-per-crawl prices (Cloudflare, TollBit), retail media cost per click and
   per thousand, commissions agents take on a sale (ChatGPT Instant Checkout, Perplexity, Copilot),
   and the cut ad-tech middlemen take (SSPs, Criteo, Topsort, Koddi) to sanity-check a 12% fee and
   an 8-cent toll.

## T2 · Protocols and competitors → `docs/research/02-protocols-and-competitors.md`

1. **Protocols and standards as of December 2026.** For each: who is behind it, what it covers,
   who has shipped it, and whether it covers any part of Eyeball's four messages (terms, signed
   visit, signed slate with labelled sponsored listings, signed report of what was shown).
   Web Bot Auth and HTTP Message Signatures (IETF status; which agents sign today); Cloudflare
   signed agents, pay per crawl, AI Crawl Control; x402; Visa Trusted Agent Protocol; Mastercard
   Agent Pay; Google AP2 and UCP; OpenAI ACP and Instant Checkout; Shopify agentic storefronts;
   MCP and A2A where commerce uses them; AdCP (Ad Context Protocol); IAB Tech Lab's agentic work
   (ARTF, LLM content ingest, CoMP); RSL; anything Amazon, Meta or Reddit has published.
   Give the exact wire details of Web Bot Auth (headers, covered components, key directory path,
   algorithm) with the spec URL, because the door should accept it.
2. **Companies.** For each: what it sells, to whom, price, funding, traction, and where it overlaps
   Eyeball. TollBit, Cloudflare, Skyfire, Mobian, Koddi, Topsort, Criteo, Kevel, Epsilon Retail
   Media, Instacart Carrot Ads, Moloco, Rokt, PubMatic, Magnite, Microsoft, OpenAI (ads in ChatGPT),
   Perplexity, Google, Amazon (Rufus ads, Buy for Me), Meta (Muse), ScalePost, ProRata, Dappier,
   Firmly, Nekuda, Paid, Kite, Nevermined, agent-ad startups (ZeroClick, Kontext, Koah, Thrad and
   any others), bot-management vendors' agent products (HUMAN, DataDome, Akamai), Reddit's planned
   agent ad server. Search specifically for anyone already selling "sponsored listings to AI
   agents", "retail media for agents", or "signed ad receipts for agents".
3. **Verdict.** A table: competitor, threat (high, medium, low), why, and what Eyeball should do
   about it (adopt, partner, avoid, beat). Then: what is still unclaimed, with the evidence.

## T3 · Buyers, partners and funding → `docs/research/03-buyers-and-partners.md` and `docs/research/04-funding.md`

`03-buyers-and-partners.md`:
1. **Stores and marketplaces with a retail media business** (at least 40, US first). Columns:
   company, domain, the name of its ad business, who powers its sponsored listings (in-house,
   Criteo, Koddi, Topsort, Epsilon, Kevel, other, unknown), its public stance on AI agents (deal
   with OpenAI, Google, Microsoft or Perplexity; blocking; silent) with a source, and the named
   person who runs retail media or digital commerce (name, title, source URL, date).
2. **Retail media technology platforms as channel partners** (Topsort, Koddi, Criteo, Kevel,
   Epsilon Retail Media, Moloco Commerce Media, Mirakl Ads, Zitcha, Pacvue, Skai, Symbiosys and
   others): what they power, how many retailers, who runs partnerships or product, any public
   statement on AI agents.
3. **Forums, review sites and publishers with shopping intent** (Reddit, Yelp, Tripadvisor, Quora,
   Stack Overflow, Wirecutter, CNET, RTINGS, Future, Ziff Davis, People Inc and others): who runs
   monetisation, what they have said or done about agents.
4. **Agent makers' merchant programmes**: how a store registers with OpenAI, Google, Microsoft,
   Perplexity, Meta, Amazon; who leads commerce there; what the agent maker pays or charges.
5. **Where these people are between December 2026 and May 2027**: conferences with dates and
   cities (NRF, CES, Shoptalk, eTail, IAB ALM, Possible, retail media summits), newsletters,
   podcasts, communities and LinkedIn groups where retail media heads read and speak.

`04-funding.md`:
1. **Programmes two Berkeley students can apply to before May 2027**, with exact deadlines and
   links: Y Combinator (next batches), a16z speedrun, PearX, Berkeley SkyDeck, Neo, HF0, South
   Park Commons, Z Fellows, Soma, Afore, Antler, Entrepreneur First, Free Ventures, The House
   Fund, Berkeley Big Ideas, any grants.
2. **Who funded the neighbours** in 2025 and 2026: lead investors and round sizes for TollBit,
   Skyfire, Topsort, Koddi, Mobian, Profound, Kevel, ScalePost, ProRata, Nekuda, Paid, and any
   agent-commerce or agent-ads startup. Name the partner who led when reported.
3. **What proof pre-seed investors asked for** in this area: letters of intent, pilots, design
   partners, usage. Quote investors or founders where they said it.
