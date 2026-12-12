# 06 · The pilot package

Written 2026-12-09. This is what a store is offered, what it is asked for, and the letter it signs.
The same offer is on the site at `/pilot`. The terms here are a proposal for the founders to
confirm before the first one is sent (docs/04, section 11).

## The offer, in one paragraph

Run Eyeball beside your store for 30 days. Day 1 is an audit of one day of your access logs, run
on your own machine. Days 2 to 15 are the shadow door: each morning you get every agent visit
priced at your own terms, and nothing on your site changes. Days 16 to 30 are the live door, in
one category you pick: agents that sign who they are get your labelled sponsored listings or pay
your toll, and you get a signed report for each visit. It costs nothing for the 30 days. You can
stop on any day.

## Step by step

### Day 1 · The audit

| | |
|---|---|
| **You give** | Ten minutes from someone with access to one day of web access logs. |
| **How** | Open `/audit` and choose the file, or run `npm run audit-log -- access.log --per-thousand <your rate>` where the logs live. nginx, Apache, Cloudflare, CloudFront, Fastly, Vercel, Google Cloud, or CSV. Add `--report audit.md --store "<name>" --domain <yours>` for one page you can forward. |
| **What leaves your machine** | Nothing. The page reads the file in the browser; the command reads it on your server. You choose whether to tell us the counts. |
| **You get** | Visits from AI agents acting for a person, by agent. How many read a page that carries your sponsored listings. How many your wall already refused. What people's visits to those pages would have earned at your rate. Where your robots.txt stands next to 174 other sites. |
| **Limit, said once** | It is a floor. An agent that drives an ordinary browser looks like a person in a log. |
| **Done when** | You have the count, and you have decided whether it is worth 14 more days. |

### Days 2 to 15 · The shadow door

| | |
|---|---|
| **You give** | A daily extract of agent visits, written by the audit with `--extract visits.jsonl`: agent, path, status and time only. No IP addresses, cookies or referrers, and query strings cut down to the search words. And one export of your sponsored campaigns for the pilot category as a CSV: id, name, advertiser, bid, keywords. |
| **What changes on your site** | Nothing. |
| **You get, each morning** | A tally of yesterday: each agent visit, the listings that would have filled your sponsored slots for what it asked, what each would have cleared at under your floor, and what your toll would have brought from the agents that carry nothing. One number at the top: what yesterday's agent visits would have paid. |
| **How it is made** | `npm run shadow -- visits.jsonl campaigns.csv --toll 0.02 --floor 0.25 --slots 2`. You can run it yourself; then nothing leaves your network in this step either. `npm run shadow -- --sample` shows the output on a made-up day. |
| **What the number means** | Two ends, both printed: every visit pays your toll, or every visit carries what you had to offer. Nobody knows yet where between them agents will land. |
| **You decide during it** | Your toll, your floor, how many sponsored slots an agent visit gets, and whether advertisers pay when a listing is shown, clicked or bought. |
| **Done when** | You have 14 days of tally and terms you would publish. |

### Days 16 to 30 · The live door

| | |
|---|---|
| **You give** | One route on your site or at your edge (an endpoint and a terms file at `/.well-known/`), for one category. Read access to that category's campaigns through your ad server. |
| **Who is let in** | Agents that sign their requests (Web Bot Auth). Everything else is treated exactly as it is today. Your existing wall is not touched. |
| **You get** | For each agent visit: what it asked for, what you offered, what it says it showed, both signatures. A settlement file your ad system can bill from. The same morning tally, now with what was really paid. |
| **We bring** | At least one agent that signs and reports, so the door has a visitor. If we cannot, the live step does not start and the shadow door runs on. |
| **Done when** | 15 days have run, or you stop it. |

## What success means, agreed before day 1

Fill these in with the store. Numbers come from its audit, not from us.

| Question | Measure | The store's own bar |
|---|---|---|
| Is there anything to price? | Agent visits to listing pages a day, from the audit | ____ a day would make this worth a meeting |
| Would it pay? | The shadow tally over 14 days | $____ a month would make this worth a line in the plan |
| Do agents carry? | Share of admitted visits whose report shows a sponsored listing | ____ % |
| Do advertisers accept it? | Advertisers in the category who agree to be billed | ____ of ____ |
| Did anything break? | Complaints, errors at the door, change in conversion for people | none |

If the store cannot name a bar, that is a finding. Write it down.

## What it costs

- **The 30 days:** nothing.
- **After:** 12% of what agents bring you. Nothing on a visit that pays nothing. A monthly minimum
  is proposed in docs/02 and is not yet decided; if it is adopted, it is stated in the letter
  before the pilot starts, never after.
- **To stop:** tell us. The door comes off the one route. We delete what you sent us within 7 days
  and say so in writing.

## What we handle, and what we never see

| Data | Audit | Shadow door | Live door |
|---|---|---|---|
| Raw access logs | stay with you | stay with you | stay with you |
| IP addresses, cookies, account ids | never read by us | stripped before the extract leaves | never sent to the door |
| Agent visits (user agent, path, time, status) | yours to share or not | sent daily | seen at the door |
| Campaign bids | not needed | one export, pilot category only | read through your ad server |
| What a person asked their agent for | not seen | inferred from the path only | the errand the agent states, which carries no identity |
| People's names, emails, addresses, payment | never | never | never |

Keys used in the pilot are made for the pilot. The demo keys in this repo are public and must
never guard anything real.

## The letter

A one-page letter of intent. It commits neither side to pay anything. It exists so both sides
have the same dates, and so a founder can show an investor a signature.

> **Pilot letter**
>
> [Store] and [Company] will run a 30-day pilot of Eyeball starting on [date].
>
> 1. **Scope.** Day 1: an audit of one day of [Store]'s access logs, run by [Store] on its own
>    systems. Days 2 to 15: a shadow tally from a daily extract of agent visits and one export of
>    sponsored campaigns in [category]. Days 16 to 30: a live door for [category], open only to
>    agents that sign their requests.
> 2. **Cost.** None during the pilot.
> 3. **Data.** [Store] sends no personal data. [Company] uses what it receives only to run the
>    pilot, shares it with no one, and deletes it within 7 days of the pilot ending.
> 4. **Results.** Each side may describe the results in aggregate. [Company] will not name [Store]
>    in public without written permission. [Store] agrees that its counts may be included,
>    unnamed, in a published total across at least five stores.
> 5. **Stopping.** Either side may stop on any day by email.
> 6. **After.** If [Store] continues, the price is 12% of what agents bring it through the door,
>    [and a minimum of $____ a month, credited against the 12%]. This letter does not oblige
>    [Store] to continue.
> 7. **People.** For [Store]: [name, title]. For [Company]: [name].
>
> Signed, dated.

Have a lawyer read it once before the first one goes out. It is short on purpose: a store's
counsel will rewrite a long one and take six weeks.

## What we need ready before the first pilot starts

| Need | State on 2026-12-09 |
|---|---|
| The audit, in the browser and on the command line | Built and tested (`lib/audit`, `tools/agent-audit.ts`, `/audit`) |
| The audit as one page to forward | Built: `--report` writes it, with the store's door from the survey when `--domain` is given |
| The audit writing the daily extract with no personal data | Built and tested: `--extract` (`lib/audit/extract.ts`) |
| The shadow tally from an extract and a campaign export | First version built and tested (`lib/shadow/tally.ts`, `npm run shadow`). It matches listings to a visit by the words in its path, which a store's ad server will do better. It is a command, not yet a job that runs each morning. Never run on real data. |
| The door accepting Web Bot Auth signatures | The signature check is built and passes the RFC's and the draft's Ed25519 examples (`lib/botauth/verify.ts`). It is not wired into the door, does not fetch an agent's keys, and has never read a live agent's request. The demo door still signs its own envelope |
| A slate adapter for a real ad server | Not built |
| One agent that signs and reports | Not found. Only `examples/agent.mjs` |
| A company to sign the letter | Founders' decision |

So today a store can be offered steps 1 and 2 honestly, and step 3 with a date. Do not promise the
live door to anyone before the door speaks Web Bot Auth and one agent has been through it.
