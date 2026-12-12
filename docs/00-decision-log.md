# Decision log

This is the living thinkpad. Product decisions belong here before they disappear into code.

## 2026-12-12 — isokra.ai's site on the store's door, and the repo goes public

Owner: "make this repo public, make the UI back this version, but keep the backend, and adjust to
make it meet", with a picture of isokra.ai. Chosen from three options each: isokra.ai's site with
this repo's tools; push without the private docs; rewrite the commit email to GitHub's noreply
address. The pass's THINKPAD is retired; its decisions are here.

- **The night street is retired**, tagged `night-street`. The site is isokra.ai's (its Version 26,
  from `../eyeball` at commit `08ac86b`), ported page for page into `site/`. `../eyeball` was only
  read; isokra.ai itself was not touched.
- **Left out of the port:** sign-in and the console, the sandbox, the live network stats, the SDK
  download and the Network page. Links that led there go to the pilot, the Decision Lab or the door.
  Every "Start a pilot" goes to `/pilot`.
- **Five pages are this repo's own**, in isokra.ai's look: `/developers` (a real visit sent from
  your browser through this repo's door, and a receipt you can break), `/pricing` (your toll, floor
  and slots rerun the made-up day; Eyeball's 12%), `/audit`, `/doors` and `/pilot`. `/pilot` and
  `/pricing` compute from the same made-up day, so they agree: 240 visits, $36.15 brought, $31.81
  kept. `/doors` keeps the survey and the dated record; the night street's list of ways out was not
  carried over.
- **A page that states a fact about this code says what this code does.** `/privacy` was rewritten
  whole (isokra.ai's described passkeys, a console, cookies and a database this code does not
  have). So were the FAQ's "What works today", Company's "Works today", the key route on
  `/security`, and the changelog's three newest dates. The brand-side story on the other pages
  (offers, passkeys, the Decision Lab) keeps isokra.ai's words, as chosen.
- **Old addresses redirect (307):** `/partners` to `/pilot`, `/terms` to `/retailers`,
  `/advertisers` to `/brands`, `/protocol` to `/developers`, `/standoff` to `/doors#record`, and
  `/visits/:id` to `/developers?visit=:id#check`, where that visit's receipt is checked.
- **Lint:** the React Compiler's advisory rules are off for `site/**` only, because that code came
  over as it was. Everything else keeps the full rules.
- **The repository is public.** `docs/07` to `09`, `data/accounts.csv` and `docs/research/03` and
  `04` are git-ignored and stay on the founders' disks. Before the push, every commit's author and
  committer email was rewritten to GitHub's noreply address, so every commit id changed; `main`
  now points at this work.
- **Checks:** `node design/routes.mjs` asks every page for a 200, a headline and no dead link;
  `craft drive design/drive.mjs` uses every page's controls in a real browser (44 checks).

## 2026-12-09 — The plan, and the first observed data

Owner: "want all fo the GTM, PMF, Everything to be built out in full". One pass, 23:30 to 01:00.
The pass's THINKPAD is retired; its decisions are here.

- **The plan is `docs/01` to `docs/09`**, each fact sourced in `docs/research/01` to `05`. Research
  was three agents for about fifteen minutes; the shared web-search allowance ran out at 23:40, so
  many rows are marked `snippet` and every "not found" means "not found in one pass".
- **The buyer is two people:** the head of retail media (the budget) and whoever owns agent policy,
  often the chief digital or technology officer. First accounts are mid-size stores and marketplaces
  with sponsored listings and no agent deal, not Amazon or Walmart, not small shops, not brands.
- **The motion is audit, then shadow door, then live door.** Every first email opens with a fact
  from the account's own robots.txt. Nothing is asked for before the store has seen its own number.
- **Channels before cold stores:** Kevel and Topsort hold the campaigns; one shared pilot is worth
  twenty cold accounts. Publishers and forums wait until a store pilot runs.
- **The door survey is this project's first observed data** (`data/door-survey/`, 175 sites, raw
  files kept). It contradicted the pitch: 0 of 51 readable stores shut out a person's agent; 21 of
  32 publishers do. The story is now "stores let agents in and earn nothing", not "stores shut
  agents out". The README, the thesis and the home page's closing section say so.
- **Real companies now also appear on `/doors` and in `docs/`**, always sourced. The demo's numbers
  stay made up and labelled. `AGENTS.md` carries the rule.
- **Readers identify themselves generically.** The survey sends `robots-txt-reader/0.1` and nothing
  about us. Sites that refuse it are recorded as refusing, never impersonated past. The second
  reader is plain `curl` with its default name.
- **Four claims were corrected** after research: the Comet injunction was overturned on 2026-08-04
  (added to `/standoff` with a fourth door mark, "a court opened one"); Reddit's 2027 plan is
  agents *buying* ads; Amazon's stated reasons for blocking Muse are consent, identity and logins
  (the ad worry is Fortune's reporting); the README no longer says Reddit plans an agent ad server.
- **The market is small on today's numbers, and the plan says so.** `tools/market-model.ts` prints
  the arithmetic: about $10B of US retail media outside Amazon and Walmart; 12% of 1% of it is about
  $12M. The venture case rests on the signed report becoming the common unit, which is not shown.
- **Stop rules are written before the tests** (`docs/05`): reply rate, the median agent share from
  ten audits, the carry rate of real model agents. The thresholds are not to be moved afterwards.
- **Pilot terms are a proposal** for the founders to confirm: 30 days free, then 12% with a monthly
  minimum still undecided. The Pilot page has no contact address until `NEXT_PUBLIC_CONTACT_EMAIL`
  is set; it offers "copy this request" instead.
- **The demo's own protocol envelope is a known gap.** A product door must accept Web Bot Auth
  (RFC 9421) signatures, HTTP 402 for the toll and MCP for the slate. First engineering task.
  The signature check was started the same night (`lib/botauth/verify.ts`, Ed25519 only, not
  wired into the door). **Found while testing it:** the Web Bot Auth draft (version 05) prints the
  signed agent address with quotes, as RFC 9421 requires, but its own example signature only
  verifies with the quotes taken off. The check accepts both and reports which it saw. Read a
  live agent's request before choosing which one our own agent sends.
  **Observed 2026-12-10** (`npm run keys`, saved under `data/key-directories/`): of fourteen
  agent makers' sites asked once each for `/.well-known/http-message-signatures-directory`, two
  answered with keys: chatgpt.com (four, all Ed25519) and browserbase.com (two, both Ed25519). So
  an Ed25519-only check covers every key we could find. The other twelve hosts were guesses, and
  a maker can serve its keys from another address, so twelve misses prove little.
  `npm run botauth -- request.json https://chatgpt.com` checks a captured request against the
  published keys. No captured request from a live agent exists yet.
- **Tools are TypeScript run by Node 24 directly** (`tools/*.ts`), with `.ts` import extensions in
  `tools/`, `lib/audit/` and `lib/doors/`; `tsconfig` allows it. `.gitignore`'s `audit/` is anchored
  to the root so `app/audit` and `lib/audit` are tracked.
- **Three tools were added for the steps after the audit**, each run on made-up data only: the
  audit's `--extract` (agent visits with no IP addresses, cookies or referrers, query strings cut to
  the search words) and `--report`; `npm run shadow`, which prices a day of those visits and prints
  two ends (every visit tolled, every visit carrying) because nobody knows where agents will land;
  and `npm run carry`, the trials and scorer for whether a model agent passes a labelled listing on.
- **The carry test is pre-registered** in `docs/experiments/carry-test.md`: 70 trials, four arms,
  pass marks held by a test. No model has been run; there was no API key that night.
- **Not decided here:** the name's trademark check (open since 2026-12-05), whether to open-source
  the audit and protocol, whether to go to NRF, the monthly minimum, and anything about a company.

## 2026-12-06 — Pixel pass

Owner: "like more pixels and stuff, u can keep that ui work sometimes too".

- The scenes are pixel art; the page around them keeps the polish pass (serif headlines, ruled cells, one grid).
- `components/street/pixel.ts` is the shared kit: palette ramps, ordered dither, a 3x5 pixel font,
  brick buildings, the lens, the agent sprite (`agentPixels`), the ticket sprite (`ticketPixels`) and
  `PixelView`, which draws in art pixels and scales by a whole number so edges stay crisp.
- Pixel now: the home street (4 world units to an art pixel; the still layer painted once per size),
  the day story's tickets and lens, the Why now door scene, and the agent figure wherever it appears
  (SVG, same pixels). The Agents and Advertisers diagrams, receipts and controls stay drawn UI.
- The Why now notice uses only words from Amazon's refusal page ("unauthorized AI agent").
- `art.ts` still holds the scene's geometry and the agents' looks; its vector drawing is no longer
  used on the home page.

## 2026-12-06 — Polish pass: an architect's night drawing, one grid

**Decision:** The cartoon night street becomes a hairline elevation lit only by the door and two
windows. The eye is a precise lens; agents are faceless figures told apart by a mark (Lark a dot,
Orbit a ring, Basil a triangle, Ferry a square, Quill a diamond, an unsigned bot a red cross).
Type moves from Syne/Figtree to Instrument Serif/Geist/Geist Mono. Every page sits on one 12-column
grid of ruled sections (`.chapter`: heading left 4, object right 8); controls live in ruled cells;
surfaces are flat with a 1px line. The shared figure is `components/street/Figure.tsx`, the palette
is exported from `art.ts`. Refused visits answer 200 with `outcome: "refused"` (since 2026-12-05).

**Why:** The owner: "make it the design less cartoonish, make the partions better, make it feel more
put together, there is a lot of polish needed and some changes".

## 2026-12-05 — Night pass: the name Eyeball and a moving interface

**Decision:** The product is named Eyeball. The interface moves from still printed tickets to a
store front at night with a living eye over the agent door: agents from the simulated day walk up,
the eye reads each signature, tolls drop into a slot, listings are carried to a person's window, bots
are turned back. The toll is changeable on the home page and the agents still in line re-decide. A
scroll story replays the day into five ticket stacks. Every inside page gets one moving working
object (CONCEPT section 7). The ticket stays as the record mark.

**Why:** The owner: "UI is not dyanmic, no animations, it is poorly designed, to UI to its extremes
and make me somethign great, also name it eyeball". Name collision noted: an unrelated "Eyeball"
exists (isokra.ai); check trademark before using the name in public.

## 2026-12-05 — Pivot to Eyeball: the fair exchange between stores and AI agents

**Decision:** The repo becomes Eyeball. A store (retailer, marketplace, forum, publisher) lets AI
agents in on published terms: the agent carries the store's labelled sponsored listings to its
person, or pays a toll; both sides sign Ed25519 receipts; advertisers pay only for listings an agent
actually showed. Eyeball takes 12%.

**Why:** The founder asked for the whole platform to fix "AI agents not needing ads". Evidence:
Amazon has blocked Meta's Muse since September 2026 over ads and search (Fortune, 2026-11-25), and
Jassy requires "a fair exchange of value"; TIME's bot-only markdown ads were blocked by Perplexity as
deceptive; Reddit plans an agent-facing ad server in 2027. Two framings were rejected: an independent
agent ad network (OpenAI, Google and Amazon own the agent surfaces and already sell ads there) and
brand-side offer tooling (that is Eyeball, `../eyeball`). The supply side, the sites agents visit, is
not owned by the agent makers and is losing money today. Independent verification (signed receipts
from both sides) is the part a platform cannot credibly do for itself.

**Key mechanism:** sponsored slots are filled only with listings that meet the person's stated
limits, highest bid first. Filled by bid alone, agents drop most of them and nobody pays
(`tests/passage.test.ts`).

**Not yet known:** whether a retail-media owner would pay for this. No buyer conversation has
happened. The old CHOSEN code is tagged `chosen-index-final`; its docs are in `docs/history/chosen/`.

## 2026-09-17 — Category boundary

**Decision:** CHOSEN is AI Decision Intelligence, not another AEO/visibility monitor.

**Why:** Profound and Semrush already have strong prompt, mention, citation, shopping, traffic, conversion, and optimization stories. “Who appears?” and “who gets cited?” are not defensible wedges.

**Non-goals for V1:** content generation, site audits, citation outreach, generic sentiment, an all-industry prompt database, or an enterprise workflow suite.

## 2026-09-17 — The unit of analysis

**Decision:** The atomic unit is a constrained purchase decision, not a prompt or answer.

Every published win requires:

1. a brand-neutral buyer situation;
2. a product that satisfies hard constraints;
3. an explicit final selection by the evaluated AI product;
4. provenance and a replayable raw record.

If the system ties, hedges, or refuses, the result is `No Decision`. CHOSEN never manufactures certainty.

## 2026-09-17 — Stack

**Decision:** Next.js 16.3.3 for public/product web; Rust for the canonical evaluation and scoring engine (MSRV 1.92 locally, current stable in CI); PostgreSQL for transactional metadata; object storage for immutable raw artifacts; ClickHouse only when query volume justifies it.

**Why:** SEO and public pages benefit from React Server Components and static generation. The engine benefits from bounded asynchronous concurrency, strict types, cheap parallel aggregation, and deterministic replay. Adding ClickHouse, Kafka, Kubernetes, or a feature store before measured need would slow validation.

## 2026-09-17 — Data policy

**Decision:** Merchant outcome data is an upgrade path, not a launch dependency.

Partner ladder:

- Level 0: brand shares nothing; CHOSEN external benchmark only.
- Level 1: brand validates CHOSEN time series inside its own environment.
- Level 2: weekly aggregate channel × category metrics; no PII.
- Level 3: approved read-only warehouse view.

## 2026-09-17 — Public trust

**Decision:** No public score launches until predefined reliability gates pass. Public benchmark inputs remain brand-neutral and cannot be bought. Method versions are immutable, and material changes create a new series.

## Open questions

- Does “Choice Share” resonate with buyers more than “AI Preference Share” in blinded interviews?
- Are real consumer interfaces measurable with sufficient consistency and terms-compliant automation?
- Which running-shoe attributes can be verified with authoritative sources at acceptable maintenance cost?
- What minimum effect size is commercially meaningful to an ecommerce or insights leader?
- Will a brand accept an internally run calibration study without raw data leaving its environment?

## 2026-09-18 — One corpus, not per-page fixtures

**Decision:** Every figure on every surface derives from a single deterministic seeded corpus
(`lib/corpus`), projected by `lib/metrics`. No page holds a hand-written number.

**Why:** Hand-written fixtures diverge, and the pages we care most about — ledger, compare, platform
split — are exactly where a reader would notice that the numbers do not reconcile. Generating one
corpus also means the scoring code is the real scoring code: when live provider adapters land, the
generator is deleted and the projections keep working.

**Enforced by:** `scripts/verify-corpus.ts`, run as `npm run verify:corpus`. Twelve invariants,
including that shares sum to one, that no invalid recommendation is ever scored as a win, and that
every history series terminates at the value printed beside it.

## 2026-09-18 — Uncertainty is computed, never typed

**Decision:** Intervals come from a bootstrap resampling **scenario clusters**. Counterfactual
effects use a paired bootstrap over the same resampled scenarios in both arms. Week-over-week
comparisons use a paired test, because each cycle re-runs the same scenario panel.

**Why:** Six runs of one buyer situation are not six consumers. Resampling individual evaluations
would shrink every interval and produce confident numbers that do not survive a second capture
window. Conversely, treating consecutive weeks as *independent* inflates the standard error of a
change by roughly 1.6x and makes the panel unable to detect any real movement.

**Consequence we accept:** some adjacent ranks in our own index publish as "not separable at 95%",
and most weekly movement publishes as "watched, not called". Both are shown rather than hidden.

## 2026-09-18 — Counterfactuals are run, not illustrated

**Decision:** The Choice Lab re-runs the whole corpus with one preregistered factor changed
(`buildCorpus(overrides)`) — brand prior flattened, prices normalised, documentation equalised,
availability equalised.

**Why:** Asking a model why it chose something yields a post-hoc justification, not a cause. A
decorative "brand-blind" bar would have been indistinguishable from a real one to a reader and
worthless to us. Running it means the effect sizes are real properties of the instrument, and the
finding that documentation moves the ranking more than brand familiarity is a measurement rather
than a claim.

## 2026-09-18 — Product designations are synthetic specimens

**Decision:** Brand names are real, because the benchmark's job is to measure real brands. Product
model names are invented and labelled as such everywhere they appear.

**Why:** Attributing fabricated specifications, prices and availability to real named commercial
products would be a factual misrepresentation of those products, which is a different and worse
thing than illustrative aggregate data about a brand.

## 2026-09-18 — The calibration panel ships empty

**Decision:** `/terminal/calibration` renders the choice → traffic → orders → revenue panel with the
commerce columns unpopulated and an explicit "no partner connected" state.

**Why:** Filling it with plausible-looking commerce figures would make the product look finished and
make it worthless, and it is the exact fabrication the cross-cutting kill rules forbid. The empty
state is also the stronger product statement: this is the schema, and it populates when a partner
connects.

## 2026-09-18 — The build phase (folded in from docs/24-build-phase-pad.md)

The build-phase pad (T1–T32, all done) turned the three-page scaffold into the full public surface
and the private dashboard. The pad itself is kept as
[`docs/history/24-build-phase-pad.md`](history/24-build-phase-pad.md). Route names below are the
ones of the time: `/terminal` is now `/dashboard`, `/ledger` is now `/decisions`.

**Decisions:**

- Charts are server-rendered SVG in `components/charts`, with no charting library: it keeps route JS
  under budget, works in static HTML and OG images, and keeps a library's look from overriding ours.
- Keep the institutional identity rather than imitate Profound's dark SaaS look. Copying the
  closest competitor makes CHOSEN read as a competitor, not a referee.
- JetBrains Mono carries provenance, IDs, prompts and dashboard readouts.
- During parallel builds, agents may not edit the shared styles, `lib/**` or shared
  `components/**`; the foundation is frozen first so pages can be built at the same time without
  drift. `app/page.tsx` and `app/brands/[slug]/page.tsx` were the reference pages.
- Rate metrics are weight-aware in both the Rust and the TypeScript code (they had published 16.25%
  and 16.52% for the same metric). Weighted is canonical, pinned in docs/02 and a Rust fixture.
- With no browser available, visual QA rendered the prerendered HTML with `qlmanage`; it caught
  three defects static analysis missed.

**Outcome:** `npm run verify` green (104 tests, 13/13 corpus invariants, Rust–TS agreement, 160
static pages); `cargo test` 19 passing. Left open by choice: QA findings 14 (MetricCell's interval
prop is free text) and 15 (three inline copies of the separability test), recorded in
[`docs/history/14-qa-findings.md`](history/14-qa-findings.md).

## 2026-09-19 — The depth pass: surface material (folded in from the finished THINKPAD)

The depth-pass thinkpad (T1–T16, all done) is retired; its outcome and the defects still open are
in [`docs/25-depth-pass.md`](25-depth-pass.md), the measured material is in
[`docs/22-the-linear-look.md`](22-the-linear-look.md), and the full task notes are in git history
(`git log -- THINKPAD.md`). File names below are the pre-overhaul `app/styles/*.css` split, which
now lives in `app/globals.css`.

**Decisions:**

- Surfaces are translucent white overlays (`linear-gradient(rgb(255 255 255 / .03–.06))`), not
  opaque greys; the opaque ramp stays only as the fallback ground. An opaque surface paints over
  anything beneath it, which is why every earlier glow was invisible.
- No `filter: blur` anywhere. A glow is a `radial-gradient` on its own element; a lit edge is a
  masked pseudo-element, not a drawn border. (`backdrop-filter` is allowed.)
- The glow and gradient-border bans in `docs/history/17` and `docs/18` were overridden for this look,
  because the owner asked for the Linear article's look by name.
- Contrast is measured off the running DOM with `tools/contrast.mjs` (composited ground, hover
  states included), never computed from token values: a translucent surface has no colour of its
  own.
- One writer at a time on the design-system layer (tokens, `components/layout/*`); page adoption can
  fan out, the material cannot. Parallel writers on a design system produce drift.

**Standing rules carried forward:**

- No text under 4.5:1 on the ground it composites to.
- Nothing starts from opacity 0 and animates into visibility; that shipped twice and sliced the
  headline in half. An animation moves towards what the element already is.
- Every number, interval, sample size, tie flag and caveat survives a visual pass unchanged.
- Nothing is done until its screenshots have been read at 1440 and 390.
