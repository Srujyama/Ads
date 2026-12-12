# 01 · Thesis

Written 2026-12-09. Every fact below is sourced in `docs/research/`; the section is given in
brackets. Where something is a belief and not a fact, it says so.

## In one sentence

Eyeball is the door a store puts in front of outside AI shopping agents: the agent proves who it is,
then either carries the store's own labelled sponsored listings to its person or pays a toll, and
the agent signs a report of what it showed, so the store can bill for it and the advertiser can
trust it.

## What changed, and when

| Date | What happened | Source |
|---|---|---|
| 2026-08-04 | The Ninth Circuit overturned Amazon's injunction against Perplexity's Comet. It treated the agent as its user. A store cannot count on a court to keep agents out. | research/01 §1.2 |
| 2026-09-20 | Amazon shut out Meta's Muse. Eleven weeks later there is still no deal. Fortune reports the talks are stuck on search results and advertising. | research/01 §1.1 |
| 2026-10 | Walmart published its own terms and gateway for outside agents. Walmart and Shopify struck deals with Meta. | research/03 §1a, research/01 §1.1 |
| 2026-11 | eBay began blocking Muse. Its user agreement bans buy-for-me agents "except with the prior express permission of eBay", and it has published no way to ask. | research/01 §1.3, research/03 |
| 2026-11-27 | Black Friday. Agent traffic to retailers rose faster than human traffic (Akamai +54% against +31%; DataDome +47% against +28%). Agent payment requests rose 145.5%. Muse was 53% of agent traffic on retail sites. | research/01 §2 |
| 2026-10-15 | Cognizant and HFS Research: "Seven in 10 retail media owners report that they cannot currently demonstrate advertising value" when an agent completes the purchase. 71% expect impression- and click-based units to lose value. | research/03 §2 |
| 2026-12-09 | Our own survey of 175 sites: 30 of the 140 robots.txt files we could read tell at least one agent that comes for a person to stay out. 21 of those are publishers. Of the 51 stores we could read, none does. | research/05 |

## What we believe

Each line says how sure we are. "Known" has a source. "Believed" does not yet.

1. **Known: the fight is about ads.** The one deal everybody is watching, Amazon and Meta, is stuck
   on who controls the search results and the sponsored listings (Fortune, 2026-11-25). Amazon's
   *stated* reasons are consent, identity and stored logins. We say "Fortune reports", never
   "Amazon says".
2. **Known: stores have no way to count it.** Nobody publishes an agent's share of a store's own
   requests. Seven in ten retail media owners say they cannot show ad value when an agent buys.
   The pieces that exist (identity, tolls, product feeds for agents) say nothing about what the
   agent showed its person.
3. **Known: the big stores are settling it two by two.** Target with OpenAI, Walmart and Shopify
   with Meta, Amazon and Meta in talks. Every store below them has no seat at that table and no
   leverage alone.
4. **Believed: agents will carry a labelled sponsored listing when it fits the person's limits and
   the alternative is a toll or a shut door.** Nobody has tested this. Perplexity blocked TIME's
   labelled agent ads, which were put in front of it without its agreement. This is the belief the
   whole product rests on, and it is the first thing to test (docs/05, assumption A3).
5. **Believed: an advertiser will pay for "an agent showed this to a person it fits" at a price
   near a click.** No measurement body has defined the event. Today they pay for clicks.
6. **Believed: a neutral party is worth having.** A store will not trust an agent maker's count of
   its own showings, and an agent maker will not trust a store's. Two signatures on one record is
   the cheapest thing both can accept. Nobody in the reported deals has asked for one yet.
7. **Believed: the timing is early but not too early.** Autonomous purchases are rare today
   (Forrester, 2026-12-02; NRF: 6% of AI-using holiday shoppers let AI buy). The growth is steep.
   The standards for who the agent is and how it pays are being settled this year. The part about
   ads is not settled by anybody.

## What our own survey changed

We expected "stores shut the door". The files say something else.

- **Publishers and forums shut the door in the open.** 21 of 32 publishers and 6 of 9 forums tell
  a person's agent to stay out. Reddit, Yelp, Pinterest, Nextdoor and The Wall Street Journal shut
  out everyone they do not name.
- **Stores leave it open.** 0 of 51 stores, 1 of 24 marketplaces (Amazon). Several say so in
  words: Thrive Market's file reads "Allow AI search and agent use". They want the sale.
- **A fifth would not show us the file at all.** 35 of 175 gave a plain reader no robots file: 29
  refused it (28 with a 403, one with a 418), 4 answered with a redirect that led to no file, 1
  sent a web page and 1 did not answer.
  Those sites already run a wall that cannot tell a paying agent from a scraper.

So there are two different pitches. To a store: *the agents are already inside, and their visits
carry none of your sponsored listings.* To a publisher or forum: *you shut them out; here is a way
back in that pays.* The plan in docs/04 starts with stores and marketplaces because that is where
sponsored listings already exist and where nobody sells a toll yet.

## What is ours, and what we borrow

| Message | We use | Ours |
|---|---|---|
| Who the agent is | Web Bot Auth (HTTP Message Signatures, RFC 9421). ChatGPT's agent already signs this way; Akamai, Cloudflare, HUMAN and Vercel verify it. | nothing; adopt it |
| The toll | HTTP 402 and x402 | the choice itself: carry or pay |
| The slate | MCP as transport; product fields shaped after UCP and ACP | the labelled sponsored slot, filled only with listings that fit the person's limits, signed by the store |
| The report | nothing exists | **the agent's signed report of what it showed and what it left out.** This is the product. |

The demo in this repo signs its own JSON envelope (`eyeball/0.1`). That is fine for a demo and
wrong for a product: an agent that already signs with RFC 9421 should not need new code to be
recognised. Moving the door to Web Bot Auth is the first engineering task (docs/04, section 10).
The signature check is written and tested (`lib/botauth/verify.ts`); the door does not use it yet.

## The strongest arguments against, and where we stand on each

| Argument | Our answer today |
|---|---|
| Agents are a rounding error: 0.13% of bot traffic (Akamai). | True. We sell the count first, not the door. If ten audits find nothing, we stop (docs/05, gate G1). |
| People research with AI and then land on the store's page, where the ads still show. OpenAI ended in-chat checkout. | True for referral clicks. Our case is the agent that reads listing pages itself. The audit separates the two. |
| Topsort and Mirakl already hand sponsored listings to agents, at no extra fee. | For the store's *own* assistant. Neither checks who an outside agent is or records what it showed. We sit on top of them, and they are our first channel. |
| Cloudflare owns the door and could add "ads instead of a toll" as a setting. | It could. We run behind Cloudflare and use its standards. Our piece is the ad auction and the receipt, which is not Cloudflare's business. No answer if it decides otherwise. |
| The agent makers sell their own ads and have no reason to carry a store's. | The reason is access. Amazon and eBay show a store can say no. This is belief 4, untested. |
| The report is only the agent's word. | A signature stops it being changed later; it does not prove a person saw it. We pair it with what the store can verify itself: the click and the purchase. Open problem, said plainly to buyers. |
| The money outside Amazon and Walmart is about $10B in the US; 1% of it carried by agents is $12M of fees. | True on today's numbers (docs/02). The case for size rests on growth and on the receipt becoming the record for every agent-carried ad, which is not shown yet. |

## What we stopped saying on 2026-12-09

- "Reddit is planning an agent-facing ad server." The reported plan is for advertisers' agents to
  *buy* Reddit ads. Removed from the README.
- "Amazon blocked Muse because it would bypass Amazon's ads." Amazon's stated reasons are consent,
  identity and stored logins; the ad concern is Fortune's reporting. Reworded.
- The Comet injunction as if it still stood. It was overturned on 2026-08-04. The timeline now says so.
- "Stores are shutting agents out." Publishers and forums are. Most stores are letting them in for
  nothing. We say that instead, with the survey behind it.
