# 04 · Go to market

Written 2026-12-09, to be used from 2026-12-10. Two founders, no industry network, a funding clock
of May 2027. Facts are sourced in `docs/research/`; names and titles are in `docs/07-accounts.md`;
the words to send are in `docs/08-outreach.md`.

## 1. The plan in six lines

1. **Lead with a true fact about the account**, read from its own robots.txt (the door survey).
2. **Offer the audit**: the store runs one command or opens one page on a day of its own logs.
   Nothing leaves its machine. Ten minutes. It gets a count nobody has given it.
3. **Turn the count into a 30-day pilot**: 14 days of shadow door, then a live door in one category.
4. **Go through the platforms that already hold the campaigns** (Kevel, Topsort) so one
   integration reaches many stores.
5. **Bring one agent to the door** that already signs its requests, so the live door has a visitor.
6. **Publish what the audits find** as the first public count of agents on store listing pages.
   That count is the asset, the press hook and the investor proof.

The first goal is not revenue. It is to find out, in six weeks, whether anyone with a budget feels
this problem now. docs/05 says what counts as yes and what makes us stop.

## 2. Who we sell to first

**The ideal first account** has all of these:

- its own sponsored listings on search and category pages (an ad business, however small);
- is not Amazon or Walmart, and has no deal of its own with an agent maker;
- listing pages an agent can read without logging in;
- at least a few hundred thousand visits a day, so a day of logs has agents in it;
- a sign that someone there is already thinking about agents: a line in robots.txt, a new title, a
  talk, a job post;
- a person who can say yes to a ten-minute audit without a procurement process.

| Tier | Who | Why them | What we ask for | Pace |
|---|---|---|---|---|
| **A. First ten design partners** | Mid-size marketplaces and specialty stores whose robots.txt shows they are already working on this. The survey quotes them: Thrive Market ("Allow AI search and agent use"), Vinted ("AI USAGE GOVERNANCE"), Houzz, Harbor Freight, Wegmans, Stop & Shop and Food Lion ("AI / Answer Engine Crawlers"), eBay ("Robots & Agent Policy"), Shop. The full list, with a first sentence for each, is generated in docs/07. Add Chewy, Back Market, Newegg, Mercari, Poshmark, StockX, Gopuff, Reverb, Sweetwater. | Someone wrote those lines. That person is findable and already cares. | The audit, then the pilot. | Weeks, not quarters. |
| **B. The names an investor recognises** | eBay, Kroger, The Home Depot, Best Buy, Instacart, Chewy, Mercado Libre (reasons and people: research/03, "Warmest targets"). | eBay bans unapproved agents and has no way to ask. Kroger's and Home Depot's retail media heads are new in the seat. Mercado Libre's ad head is the only one on record that agents change how they advertise. | One conversation and one audit. A pilot is a bonus. | Start now, expect months. |
| **C. Channels** | Kevel, Topsort, Mirakl Ads, Koddi, Instacart Carrot Ads. | They run the auction and hold the advertisers' campaigns. Kevel's blog already states the problem. Topsort's CEO speaks on it at NRF on Jan 11. | A shared pilot with one of their retailers; a slate adapter on their API. | Founder to founder. Start this week. |
| **D. The agent at the door** | Companies whose agents already sign with Web Bot Auth: Browserbase, Anchor Browser, Block's Goose (Cloudflare's first cohort, research/02 §3). Then Meta, whose Muse is 53% of agent traffic on retail sites and is blocked by Amazon and eBay. | A live door needs a visitor. These agents are refused by store walls every day; terms they can accept are worth something to them. | Send signed visits to one pilot store and return a signed report. | Start in January, after the first audits. |
| **Later** | Publishers and forums that shut the door: Yelp, Reddit, Pinterest, Nextdoor, Quora, CNET and its siblings, TIME. | The survey shows the shut doors. They sell a toll-first story, and TollBit and Cloudflare are already there. | Nothing yet. Keep the list. | After a store pilot. |

**Who we do not sell to:** Amazon and Walmart (they set their own terms), small shops (no ad
business, and not what this company is for), brands (that is the sibling venture), and agent
makers as customers (they are the other party at the door, not the buyer).

## 3. The people in the room

The research found that agent policy often does not sit with retail media. Target's and Walmart's
pages on agents name the chief digital or technology officer. So there are two owners, and we need
both.

| Person | What they own | What they fear | What they need from us |
|---|---|---|---|
| **Head of retail media, or of ads** (the budget) | Ad revenue, advertisers staying | Agents reading listing pages and no advertiser reached; 7 in 10 of their peers say they cannot show ad value through an agent | A number they can take upstairs, then a billable unit |
| **Head of agentic commerce, AI product or digital** (the policy). The title now exists: Ulta has a "Vice President, Agentic Commerce & Experience", Walmart an "SVP, AI Shopping Product", Best Buy a "Chief AI Transformation Officer" (NRF programme, research/03 §5b). | Which agents get in, and on what terms | Shutting out a sale; being the one who let a scraper in | Terms they can publish, built on standards they already heard of |
| **The engineer or analyst who runs the audit** | Access to logs | Sending customer data to strangers | A tool that runs locally and prints a result in ten minutes |
| **Bot and security team** | The wall (Akamai, DataDome, HUMAN, Cloudflare) | Any new way in | To hear we read their classification and never ask them to open a hole |
| **Legal and privacy** | What leaves the building | IP addresses and paths in logs | "Nothing leaves. You send us five numbers, if you choose to." |
| **At a platform**: founder, head of product, head of partnerships | The ad server | A bigger rival shipping agent reporting first | A working receipt on top of their slot, and a pilot customer |

Enter through whoever answers. Ask every first contact: "Who decides which agents are allowed on
the site?" and "Who would lose sleep if sponsored listings stopped being seen?" Those two names are
the deal.

## 4. What we offer, step by step

| Step | What the store does | What it gets | What we learn | Price |
|---|---|---|---|---|
| **0. Their door** | Nothing. We send it. | Where its robots.txt stands next to 174 others, with its own lines quoted. | Whether anyone opens the email. | Free |
| **1. The audit** | Runs `/audit` in a browser or `npm run audit-log` on one day of access logs. | Agent visits by agent, how many read listing pages, how many were refused, and what people's visits to those pages would have earned at its own rate. | Agents' real share. The first real number in this company. | Free |
| **2. The shadow door** (days 2 to 15) | Sends a daily log extract and an export of its sponsored campaigns. No change to the site. | Each morning: every agent visit priced at its own terms. Which listings would have been offered, what they would have cleared at, what a toll would have brought. | Whether the tally is big enough to act on. | Free in the pilot |
| **3. The live door** (days 16 to 30) | Turns the door on for one category, for agents that sign. | Labelled sponsored listings offered to real agents, a signed report for each, one settlement file its ad system can bill from. | Whether agents carry, and whether advertisers pay. | Free in the pilot; then 12% of what agents bring |
| **4. Published terms** | Publishes its terms file. | A public answer to "how does an agent ask?" | Whether agents come to it. | Included |

The full pilot package, with the letter a store signs, is docs/06.

**The rule for every step:** never ask for something before the store has seen its own number
from the step before.

## 5. What we say

**The line:** *AI agents already read your listing pages. Count them, price them, and let in the
ones that pay their way.*

| To | The pitch, in two sentences |
|---|---|
| A store or marketplace | "Your robots.txt lets AI agents in, and none of what they read is a sponsored listing. Run one command on yesterday's logs and see how many came and what those page views were worth to you." |
| A store that blocks or bans (eBay) | "You said agents need your permission and did not say how to ask. A terms file is how they ask: carry your sponsored listings, or pay your toll, signed both ways." |
| A platform (Kevel, Topsort) | "Your sponsored slot reaches the store's own assistant. We make it reach outside agents and return a signed report of what each one showed, so the store can bill for it on your ad server." |
| An agent builder | "Stores turn your agent away because they cannot tell it from a scraper and it earns them nothing. Sign your request the way you already do, and you get a clean result list instead of a wall." |
| An investor | "The click was the unit that made search ads billable. Agents do not click. We are building the unit that replaces it: a report, signed by the agent, of what it showed its person." |

**What we may claim, and what we may not**

| Say | Never say |
|---|---|
| "Of 51 stores whose robots.txt we could read on 9 December, none tells a person's agent to stay out. 21 of 32 publishers do." | Any number from the made-up day at Halden Goods as if it were measured |
| "Akamai reports agents are 0.13% of bot traffic, and 69% of it is aimed at retailers." | "Agents are costing you $X", unless the X came out of their own audit |
| "Fortune reports the Amazon and Meta talks are stuck on search results and advertising." | "Amazon blocked Muse over ads" as Amazon's own statement |
| "Seven in ten retail media owners told Cognizant they cannot show ad value when an agent buys." | "Reddit is building an ad server for agents" |
| "We found nobody recording what an agent showed. We looked for fifteen minutes." | "Nobody does this" |
| "The count is a floor. An agent that drives a normal browser looks like a person." | That the audit sees every agent |

## 6. How the buyers hear about us

**6.1 Outbound that starts with their own file.** Every first email quotes one line from the
account's robots.txt or one fact from the survey row, then offers the audit. The survey is
regenerated with `npm run doors` before each batch so the fact is at most a week old. Forty first
emails a week across tiers A, B and C. The sequences are in docs/08.

**6.2 The count, published.** `/doors` is live with 175 sites. After ten audits, publish the first
anonymous count of agents on store listing pages (the median share, the spread, the top agents).
Nobody else has this number (research/01 §2: "Nobody publishes agents' share of all requests to a
retail site"). Send it first to Kiri Masters, who wrote on 2026-12-08 about selling a slot "when
someone else's agent is doing the shopping", then to the newsletters in research/03 §5c.

**6.3 Channels.** One shared pilot with Kevel or Topsort is worth twenty cold stores. What we bring
them: a working receipt, the audit as a free tool for their customers, and no ask on price. What we
ask: one introduction to one retailer who wants to try it.

**6.4 The agent side.** After the first audits, write to the companies whose agents already sign.
The ask is small: keep signing, read the store's terms file, send one extra message after showing
results. Offer to write the code.

**6.5 The rooms.** January 9 to 12 in New York has Commerce Media Saturday, NRF and Adweek's Retail
Media Summit in one city. February 1 to 3 in San Antonio is IAB ALM (a non-member pass is $4,495;
do not buy one). Go to New York only with five meetings booked. Either way, write to every named
speaker the week before, citing their session (research/03 §5b lists them with titles).

**6.6 Standards.** Do not write to AdCP or the IETF until a pilot has produced a real signed
report. Then propose the report as an extension where they already are.

## 7. The funnel, with numbers to hit

| Stage | Weekly target | By Jan 31 | What counts |
|---|---|---|---|
| First emails sent | 40 | 240 | A named person, a true fact about their site |
| Replies | 6 | 36 | Any reply from a person |
| Conversations | 4 | 24 | 20 minutes, notes written the same day in `docs/customer/` |
| Audits run | 2 | 10 | They ran it on their own logs and told us at least the counts |
| Pilots agreed | | 3 | A signed letter (docs/06) or an email that says yes with a start date |
| Channel pilots | | 1 | Kevel, Topsort, Mirakl, Koddi or Carrot Ads names a retailer |
| Agents at the door | | 1 | One agent builder sends a signed visit to the demo door |

Stores are in a change freeze until early January. In December write to platforms, agent builders,
press and the people speaking in January. Start store outreach on Monday, January 4.

**Every Friday, one page:** the row above filled in, the three things buyers said in their own
words, and one decision.

## 8. Calendar to May 2027

| When | What |
|---|---|
| Dec 10 to 18 | Fix the site's four wrong claims (done 2026-12-09). Send the first 40 emails to platforms, agent builders and January speakers. Run the audit on any log you can get, including a friend's small shop, to shake out formats. Open the Gravity source. Read AdCP's delivery reporting. |
| Dec 19 to Jan 3 | Build: Web Bot Auth at the door, the audit report as one printable page, the shadow tally from a log extract and a campaign export. Apply late to YC Winter 2027 (open now). |
| Jan 4 to 8 | Store outreach begins: 40 emails, tier A first. Book New York meetings. |
| Jan 9 to 12 | New York if five meetings are booked: Commerce Media Saturday (Jan 9), NRF (Jan 10 to 12; Topsort's CEO on Jan 11), Adweek Retail Media Summit (Jan 12). |
| Jan 17 | UC LAUNCH application due. |
| Jan 31 | **Gate G1** (docs/05): ten audits, 24 conversations. Decide: go on, change the buyer, or stop. |
| Feb 1 to 3 | IAB ALM, San Antonio: write to the speakers, do not attend. Feb 2: Berkeley StEP due. |
| Feb 15 | **YC Spring 2027 due.** Apply with: the count from ten audits, the survey, signed pilot letters. |
| Feb 22 to 25 | eTail Palm Springs. |
| Feb 28 | **Gate G2**: three pilots running in shadow, one channel partner, one agent builder. |
| Mar 22 to 24 | Shoptalk Spring, Las Vegas. |
| Mar 31 | **Gate G3**: one live door with a real agent and a real signed report. |
| Apr 5 to 7 | POSSIBLE, Miami. |
| Apr 20 | IAB Connected Commerce Summit, New York. |
| Apr 26 | **YC Summer 2027 due.** |
| May | The round, with whatever is true by then (docs/09). |

## 9. What buyers will say, and what we answer

| They say | We answer |
|---|---|
| "Agents are a rounding error for us." | "Probably. That is what the audit checks, on your logs, in ten minutes. If it finds nothing, you have lost ten minutes and we have learned something." |
| "Our bot vendor already shows us agent traffic." | "It shows your security team who got in. It does not show your ads team which listing pages they read or what those views were worth. Bring the vendor's labels; the audit reads them." |
| "We want AI traffic. It converts better." | "Then do not block it and do not toll it. Offer the listings instead: the agent gets in free and your advertiser is seen. The toll is only for the agent that carries nothing." |
| "Topsort or Criteo will do this for us." | "They serve the listing. They do not record what an outside agent showed. Ask them how they would bill for it. We would rather sit on top of them than replace them." |
| "Why would an agent carry our ads?" | "Because the other choices are your toll or your wall. Nobody has proven they will. That is what days 16 to 30 of the pilot test, in one category." |
| "How do we know the agent really showed it?" | "You do not, beyond its signature, and we say so. That is why you can choose to charge only on the click-through or the purchase, which you see yourself." |
| "We will make our own deal with Meta or OpenAI." | "Target and Walmart did. If you can, do. The terms file costs you nothing and covers every agent that is not in your deal." |
| "You are two students." | "Yes. The tool runs on your machine and the protocol is four signed messages you can read in an afternoon. You are not depending on us for anything in the first two steps." |
| "Come back when it matters." | "When would it matter? Give us the number and we will tell you when your logs cross it." Then send the audit anyway. |

## 10. What to build next, in the order the plan needs it

1. **Web Bot Auth at the door.** The check itself exists (`lib/botauth/verify.ts`): it reads
   `Signature`, `Signature-Input` and `Signature-Agent`, applies the draft's rules, and passes the
   RFC's Ed25519 example and the draft's three. Still to do: wire it into the door's routes, fetch
   and cache keys from the agent's `/.well-known/http-message-signatures-directory`, remember
   nonces, and read RSA signatures. Then read one live agent's request, because the draft's own
   example is signed a different way from the text it prints (see the file's opening note);
   `npm run botauth -- request.json https://<the agent's site>` does that check on a captured
   request. One caution for the wiring: fetching keys means the door requests an address that an
   unknown caller chose. Allow https only, refuse private and local addresses, cap the size and
   the time, and cache what comes back. Who a door could recognise today: `npm run keys` found
   published keys on chatgpt.com and browserbase.com on 2026-12-10, all Ed25519, out of fourteen
   makers' sites tried (`data/key-directories/`). Browserbase is on the tier D list above.
   Two more cautions: check the signature against the store's own configured name, never against
   the Host header the caller sent, or a signature made for another site can be replayed here;
   and keep each nonce until its signature expires, so the same one is not taken twice.
   Without this, the door turns away agents that already identify themselves.
2. **The audit report as one page** a head of retail media can forward. A first version exists
   (`npm run audit-log -- <file> --report audit.md --domain <theirs>`): the count, the money at
   their rate, their door. Still to add: their door next to their peers, and the terms we would suggest.
3. **The audit reads bot vendors' labels** (Cloudflare, Akamai, DataDome, HUMAN fields where a log
   has them) and counts visits, not just requests.
4. **The shadow tally**: a day of agent visits plus a campaign export in, a priced tally out. A
   first version exists (`npm run shadow`), matching by the words in the path. Still to do: run it
   daily, send the morning page, and take the store's own ad server's match instead of ours.
5. **A slate adapter for one ad server** (Kevel first; it is API-first and has a partner programme).
6. **The toll over HTTP 402 and x402.**
7. **The slate as an MCP tool**, with product fields shaped after UCP and ACP.
8. **An agent kit** in JavaScript and Python: sign, read terms, choose, report.
9. **The carry test** (docs/05, A3; `docs/experiments/carry-test.md`): 70 trials and a scorer are
   built (`npm run carry`). Still to do: send the trials to each maker's model and score the answers.

## 11. Decisions that are the founders' to make

| Decision | Recommendation | Why |
|---|---|---|
| A monthly minimum after the pilot | $2,500 or $7,500 by size, credited against the 12% | 12% of today's volume is too small to notice (docs/02) |
| Open the audit tool and the protocol | Yes, under a permissive licence | Trust, distribution, and a store can check that nothing leaves |
| New York, January 9 to 12 | Only with five meetings booked by January 4 | Cost against a single dense week |
| A contact address and a domain | Set `NEXT_PUBLIC_CONTACT_EMAIL`; the Pilot page falls back to "copy this request" until then | The site has no way to reach you yet |
| The name | Check the trademark before any public launch | An unrelated Eyeball exists (decision log, 2026-12-05) |
| Publishers in parallel | No, until one store pilot runs | Two markets with two founders is none |
| Deploy the site publicly | Yes, before the first email | Every email links to `/doors` and `/audit` |
