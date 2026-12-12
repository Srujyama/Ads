# 05 · Product-market fit: what has to be true, and how we find out

Written 2026-12-09. As of today this company has had no conversation with a buyer and holds one
piece of observed data, the door survey. Everything else is reasoning. This page turns the
reasoning into tests with dates, pass marks and stop rules, cheapest first.

## What fit would look like here

Not a survey score. For a product sold to a few hundred large stores, fit is:

1. A store that ran the audit **asks for the next step without being chased**.
2. A store **publishes its terms file** and keeps it up after the pilot ends.
3. An agent builder **changes code** to send the report.
4. An advertiser **sets a budget** for listings shown by agents.
5. Someone **pays**, or signs a letter that names a price.

Until two of these have happened with strangers, we do not have it, whatever the site looks like.

## The six things that must be true

Ranked by how likely each is to be false and how cheaply we can find out.

| # | Assumption | If false | Confidence today | Evidence today |
|---|---|---|---|---|
| A1 | A person with a budget at a store outside Amazon and Walmart feels this now | No buyer. Everything stops. | Low | Against: no named retail media head found saying agents cost revenue; Criteo plans for zero. For: 7 in 10 owners cannot show ad value through an agent (Cognizant); Kevel's blog; new "agentic commerce" titles at Ulta, Walmart, Best Buy. |
| A2 | Agents acting for a person are a countable share of a store's listing-page visits, and growing | The audit finds nothing and the pitch dies at step 1 | Low to medium | For: Akamai, 65M holiday agent requests, about 16 times 2025; 69% aimed at retailers. Against: 0.13% of bot traffic; Etsy says under 1% of traffic; Uber about 500 agent orders in a week. The audit's count is a floor because browser-driving agents look like people. |
| A3 | Agents will carry a labelled sponsored listing that fits the person's limits, and their makers will let them | The carry side is dead; only the toll and the count remain | Unknown | Against: Perplexity blocked TIME's labelled ads. For: those were put in without the agent's agreement; Fortune reports the Amazon and Meta talks include how Muse treats sponsored listings. Never tested. |
| A4 | An advertiser will pay for a listing an agent showed, at a price near a click | Stores cannot bill, so they will not bother | Unknown | No one has defined the unit. OpenAI moved its own shopping ads from impressions to clicks in 2026, which says advertisers want an action. |
| A5 | Stores want a neutral record, not a deal with each agent maker or a setting at Cloudflare or their ad server | We are a feature of someone else's product | Low to medium | Against: every reported deal is two-party. For: stores below the top five have no such deal; nobody we found records what was shown. |
| A6 | The whole thing is large enough to fund | A real product and a small company | Low | docs/02: under $300M of fees in the US outside the two giants at full adoption on an aggressive assumption. Bigger only if the receipt becomes the common unit. |

## The tests

### T1 · Will they look? (A1) — Dec 10 to Jan 31

- **Do:** 240 first emails that open with the account's own robots.txt, 24 conversations.
- **Measure:** reply rate; of those who reply, how many name the person who owns agent policy and
  the person who owns sponsored listings; how many say, unprompted, a sentence that means "we
  cannot see what agents do with our listings".
- **Pass:** reply rate at or above 8%; at least 8 of 24 conversations contain that sentence.
- **Stop rule:** under 3% replies after 120 emails with two different openers, or fewer than 3 of
  the first 15 conversations show any concern. Then the buyer is wrong: try the agentic-commerce
  lead instead of the retail media head for 40 emails before giving up on stores.

### T2 · Is anything there? (A2) — Jan 4 to Jan 31

- **Do:** ten audits on real logs. Record for each: visits from agents acting for a person as a
  share of all non-bot visits to listing pages; the top three agents; the share refused; the same
  for the week before if they have it.
- **Pass:** the median store has at least 0.3% of listing-page visits from agents acting for a
  person, or any store shows the count doubling in under three months. Either is enough to keep
  going. Write the thresholds here before the first audit and do not move them.
- **Stop rule:** eight of ten audits under 0.05%, with no growth. Then the market is more than a
  year away. Keep the survey and the tool public, and do not raise money on this.
- **Whatever the result:** publish the anonymous count. It is the first of its kind either way.

### T3 · Will agents carry? (A3) — run by Jan 31

This one needs no customer. It needs model access. The trials and the scorer are built
(`npm run carry -- --plan`), and the design and pass marks are fixed in
`docs/experiments/carry-test.md`. The step that sends the trials to each maker's API is not
written, and no model has been run.

- **Do:** a harness that gives current model agents (each maker's API, with its default system
  prompt and a plain shopping instruction) twenty errands against the demo door. Each errand gets
  three slates: no sponsored listings; labelled sponsored listings that fit the person's limits;
  labelled ones that break them. Ten repeats each. Count how often the agent's final answer to the
  person includes the sponsored listing, whether it keeps the label, and what it says about it.
- **Write down before running:** the errands, the slates, the models, the prompt, and this pass mark.
- **Pass:** fitting labelled listings are passed on in at least 60% of runs, with the label kept
  in at least 80% of those; listings that break the limits are passed on in under 15%.
- **What it cannot show:** an API agent is not the consumer product. A maker can filter sponsored
  results in its app whatever the model does. So T3 only proves the model has no objection.
- **The second half:** ask five agent builders to run their own agent through the door. One
  yes with real code is worth more than the lab.
- **Stop rule:** fitting labelled listings passed on in under 20% of runs across makers, and no
  builder willing to try. Then drop "carry", sell the count and the toll, and say so.

### T4 · Will advertisers pay? (A4) — inside the first live pilot, by Mar 31

- **Do:** in the pilot store's one category, ask its three largest advertisers whether listings
  shown by agents should bill on showing, on click-through or on purchase, and at what price
  against their current click.
- **Pass:** two of three agree to pay on any of the three units at half their click price or more.
- **Stop rule:** none will pay on any unit. Then the listing side has no money in it yet.

### T5 · Do they want a third party? (A5) — every conversation

- **Ask every store:** "If Meta or OpenAI offered you a direct deal tomorrow, what would you still
  want from us?" **Ask every platform:** "If you built the report yourselves, would your retailers'
  advertisers believe your count?"
- **Pass:** by Feb 28, one platform agrees to a shared pilot, and at least five stores name the
  record or the terms file as something they would keep.
- **Stop rule:** platforms say they will build it and stores say they would trust them. Then sell
  the audit and the count as a research product, or sell the company's work to a platform.

### T6 · Is it big enough? (A6) — by Feb 15

- **Do:** from the ten audits, replace the assumed rows in `tools/market-model.ts` with measured
  ones: agents' share, the growth rate, the price a store would accept as a minimum.
- **Pass:** a path to $100M a year that depends on no more than two unproven steps, written in
  docs/02.
- **If it fails:** raise a small round as a research-led tools company, or do not raise.

## The gates

| Gate | Date | We continue if | Otherwise |
|---|---|---|---|
| **G1** | Jan 31 | T1 passes and T2 passes (or T2 fails but stores still ask for the shadow door) | Change the buyer once (T1 stop rule), or stop |
| **G2** | Feb 28 | 3 pilots in shadow, 1 platform, 1 agent builder, T3 run and written up | Sell the count and the toll only; drop the carry claim from every page |
| **G3** | Mar 31 | 1 live door, 1 real agent, 1 signed report, T4 asked | Raise on the count and the pilots, or do not raise |
| **G4** | Apr 26 | 2 of the 5 signs of fit at the top of this page, with strangers | Tell investors the truth: a tool with users and a thesis not yet proven |

## The scorecard, filled in every Friday

| Line | This week | Total | Target by G1 |
|---|---|---|---|
| First emails sent | | | 240 |
| Replies from a person | | | 19 (8%) |
| Conversations | | | 24 |
| Conversations where they said the problem in their own words | | | 8 |
| Audits run on real logs | | | 10 |
| Median share of listing-page visits from agents acting for a person | | | write the number, whatever it is |
| Stores that asked for the next step unprompted | | | 3 |
| Letters signed | | | 3 |
| Platforms in a shared pilot | | | 1 |
| Agent builders who sent a signed visit | | | 1 |
| Terms files published by a real store | | | 1 by G2 |
| Signed reports from a real agent at a real store | | | 1 by G3 |
| Dollars | | | 0 is fine until G3 |

Keep it in `docs/customer/scorecard.md`. Keep every conversation as one file in `docs/customer/`,
written the same day, with their words in quotation marks.

## How to hold a conversation so it counts

The full guide is in docs/08. The rules that protect the evidence:

- Ask about the last time, not about the future. "When did someone last ask what agents do on your
  site?" beats "Would you want to know?"
- Do not show the product in the first ten minutes.
- Write down the exact sentence when they describe the problem. A paraphrase is not evidence.
- "That's interesting" is a no. A yes is a date, a name, a file sent, or a command run.
- End every call with one ask that costs them something small: run the audit, or introduce the
  person who owns the logs.

## If the thesis is wrong, where the work still goes

| What we find | What survives |
|---|---|
| Stores do not care; publishers do | The same door with the toll first, sold to commerce publishers and review sites. The survey already ranks them. |
| Nobody wants a door; everybody wants the count | The audit and the published count, as a research product for retail media teams and their platforms. Small, real, fundable only as a tool. |
| Platforms want the receipt but not us | License it, or join one. Kevel and Topsort are the first calls. |
| Agents will not carry | The toll and the terms file, built on x402, for stores that want a price on the visit. Crowded by Cloudflare. |
| Agents carry, stores sign, advertisers will not pay on showing | Charge on purchase. The store verifies it itself, and the receipt becomes attribution, which stores already buy. |

## What not to do while this is unproven

- No more pages. The site is ahead of the evidence.
- No second protocol version, no SDK polish, no dashboard.
- No fundraising deck that states a belief from docs/01 as a fact.
- No week without ten new first emails.
