# Eyeball

**Let AI agents shop your store, and make every visit pay its way.**

Agents now shop for people. They read a store's pages as data and skip every sponsored listing, so
the store earns nothing from the visit. Some stores have shut them out: Amazon has blocked Meta's
Muse since September 2026, Fortune reports the talks to let it back are stuck on ads and search
results, and Andy Jassy says outside agents must offer "a fair exchange of value". eBay bans
buy-for-me agents without its permission. Most stores do the opposite and let agents in for nothing
(`/doors`: of 51 stores whose robots.txt we read on 2026-12-09, none shuts a person's agent out).
Publishers tried ads in bot-only pages (TIME, via Mobian), which Perplexity blocked as deceptive.

Eyeball is that fair exchange, built for the store, not for any one agent:

1. **The store publishes terms** (`/.well-known/eyeball.json`): a toll, a floor price for sponsored
   listings, how many sponsored slots a visit gets.
2. **An agent signs its visit**: who it is (Ed25519 key), the person's errand and limits, and how it
   will pay: *carry* the store's sponsored listings, or pay the *toll*.
3. **The store answers with a signed slate**: plain results, plus labelled sponsored listings chosen
   from advertisers' existing campaigns, *only among listings that fit the person's limits*, highest
   bid first. (Filled by bid alone, agents leave most of them out, and nobody pays.)
4. **The agent signs a report** of what it showed its person and what it left out, and why.
5. **The store settles**: advertisers pay for listings an agent actually showed; toll visits pay the
   toll; Eyeball takes 12%. Unsigned bots are turned away at the door.

The two signatures are a receipt neither side can quietly change, which is what lets a store trust
an agent's count and an advertiser trust both.

Why this position: an independent *agent ad network* doesn't work, because OpenAI, Google and
Amazon own the agent surfaces and sell their own ads there. The stores and sites those agents visit
(retailers with retail-media businesses, marketplaces, forums, publishers) are not owned by the
agent makers, and they are the ones losing money to agents today.

## What runs

- **Site** (Next.js 16, `app/`): Today `/`, Your terms `/terms`, a visit's receipts `/visits/[id]`,
  Your logs `/audit` (count the AI agents in a day of your own access logs, in your browser),
  Doors `/doors` (what 175 real sites' robots.txt files tell AI agents), Agents `/agents` (a live
  console that signs real requests from your browser), Advertisers `/advertisers`, Pricing
  `/pricing`, Pilot `/pilot` (the 30-day offer), Protocol `/protocol`, Why now `/standoff` (real,
  sourced news).
- **API**: `GET /.well-known/eyeball.json`, `POST /api/v1/visit`, `POST /api/v1/report`,
  `GET /api/v1/visits/[id]`, `GET /api/v1/keys`.
- **Example agent**: `npm run agent -- http://127.0.0.1:3100` signs a visit, takes a listing,
  settles, and verifies the store's signature.
- **The log audit**: `npm run audit-log -- access.log --per-thousand 18` reads nginx, Apache,
  Cloudflare, CloudFront, Fastly, Vercel, Google Cloud or CSV logs where they live and prints who
  came: people, AI agents acting for a person, AI search, AI training, other bots. Nothing is sent
  anywhere. `--sample` runs it on a made-up day.
- **The shadow tally**: `npm run audit-log -- access.log --extract visits.jsonl` writes the day's
  agent visits with no personal data in them; `npm run shadow -- visits.jsonl campaigns.csv` prices
  them at your toll, floor and slots. `-- --sample` shows a made-up day.
- **The signature check**: `lib/botauth/verify.ts` verifies a Web Bot Auth request (HTTP Message
  Signatures, RFC 9421, Ed25519) against the RFC's and the draft's own examples. The door does not
  use it yet. `npm run botauth -- request.json https://agent.example` checks a request you captured
  from a real agent against that agent's published keys; `-- --sample` runs the draft's example.
- **Key directories**: `npm run keys` asks fourteen agent makers' sites once each whether they
  publish signing keys a door could check. On 2026-12-10 two did, chatgpt.com and browserbase.com,
  all Ed25519 (`data/key-directories/`). This is observed, like the door survey.
- **The carry test**: `npm run carry -- --plan` lists 70 trials that ask whether a model agent
  passes a labelled sponsored listing on. It writes the trials and scores answers; it calls no
  model, and none has been run (`docs/experiments/carry-test.md`).
- **The door survey**: `npm run doors` reads each site's robots.txt once and records what it tells
  AI agents (`data/door-survey/`; the raw files are kept). `-- --report` rewrites
  `docs/research/05-door-survey.md`.

**Two kinds of number, kept apart.** The demo is made up: Halden Goods, its agents and its
advertisers are invented; one deterministic day (`lib/eyeball/sim.ts`) drives every number on the
demo pages, the API applies the same rules, and the audit's sample log (`lib/audit/sample.ts`) is
invented too. The door survey is observed: real files from real sites, read on the date shown. The
signatures are real Ed25519 (WebCrypto), but the demo keys are derived from public seeds and must
never guard anything real.

## The plan

| | |
|---|---|
| [`docs/01-thesis.md`](docs/01-thesis.md) | What changed, what we believe and how sure we are, the arguments against |
| [`docs/02-market.md`](docs/02-market.md) | The arithmetic, printed by `npm run market`, and what it says plainly |
| [`docs/03-competition.md`](docs/03-competition.md) | Who has which piece, and what we do about each |
| [`docs/04-gtm.md`](docs/04-gtm.md) | Who we sell to first, the offer, the words, the channels, the calendar to May 2027 |
| [`docs/05-pmf.md`](docs/05-pmf.md) | The six things that must be true, the tests, dated gates and stop rules |
| [`docs/06-pilot.md`](docs/06-pilot.md) | The 30-day pilot, what data moves, the letter a store signs |
| [`docs/07-accounts.md`](docs/07-accounts.md) | Named accounts joined to their own robots.txt, printed by `npm run accounts` |
| [`docs/08-outreach.md`](docs/08-outreach.md) | First emails, follow-ups, the first conversation, the demo |
| [`docs/09-fundraising.md`](docs/09-fundraising.md) | Programmes and deadlines, the story, drafted application answers |
| [`docs/research/`](docs/research/) | The sourced facts behind all of it, each with a confidence mark |

No buyer has been spoken to yet. The plan starts there.

## Layout

```
app/              pages, API routes, globals.css (the whole design system)
components/       Top (nav), Ticket (the mark), Door (the home scene), Tally
lib/eyeball/      world.ts (the made-up store), sim.ts (the day), protocol.ts (the messages),
                  live.ts (the live door), crypto.ts (Ed25519 + canonical JSON), view.ts
lib/audit/        parse.ts (log formats), visitors.ts (who a user agent is), audit.ts, sample.ts,
                  extract.ts (the visits a store hands over), report.ts (the page to forward)
lib/doors/        robots.ts (RFC 9309), agents.ts (documented AI agent names), survey.ts
lib/shadow/       tally.ts (price a day of agent visits at a store's terms)
lib/carry/        trials.ts, score.ts (will an agent pass a labelled listing on?)
lib/botauth/      verify.ts (is this request signed by the agent it names? Web Bot Auth)
tools/            agent-audit.ts, shadow-tally.ts, door-survey.ts, carry-test.ts, botauth-check.ts,
                  key-directories.ts, accounts.ts,
                  market-model.ts (TypeScript, run by Node directly)
data/             door-survey/ (stores.json, latest.json, raw files by date), accounts.csv
examples/         agent.mjs, a dependency-free agent
tests/            vitest: the day's invariants, receipts, the live door, the audit, robots.txt,
                  the shadow tally, the carry test, Web Bot Auth signatures
design/           CONCEPT.md, identity.json, BUILDER.md (the house design record)
docs/             the plan (01 to 09), research/, experiments/, customer/ (empty until someone is
                  spoken to), 00-decision-log.md; history/ holds the CHOSEN docs
```

## Commands

```
npm install
npm run dev          # http://127.0.0.1:3100
npm run verify       # typecheck, lint, tests, build
npm run audit-log -- --sample     # the log audit on a made-up day; give it a file for a real one
npm run shadow -- --sample        # price a made-up day of agent visits; give it visits.jsonl campaigns.csv
npm run carry -- --plan           # the carry test's trials; --emit, --score, --mock
npm run botauth -- --sample       # check a signed request against an agent's keys (Web Bot Auth)
npm run keys                      # which agent makers publish signing keys today (one request each)
npm run doors        # read every site's robots.txt again (about a minute)
npm run accounts     # rewrite docs/07-accounts.md and data/accounts.csv
npm run market       # print the tables in docs/02-market.md
```

The previous product (CHOSEN, a benchmark of what AI assistants choose) is tagged
`chosen-index-final`.
