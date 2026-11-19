# QA findings — CHOSEN surface review

Read-only audit against [11-design-system](11-design-system.md) (the rubric), [10-build-plan](../10-build-plan.md)
(the verification bar and performance budget), and [13-page-specs](../13-page-specs.md).

**Scope read.** All 6 stylesheets (`app/styles/*.css`, ~2,900 lines), all 27 route files under `app/`
(11 public + 9 terminal + `error`/`not-found`/`layout`), the 7 system routes (`sitemap`, `robots`,
3 `opengraph-image`, `badge/[slug]`), all 31 components under `components/`, and `lib/format.ts`,
`lib/metrics/*`, `lib/corpus/platforms.ts`, `lib/research.ts`, `lib/og.tsx`.
`npx tsc --noEmit` and `npm run lint` both pass clean. `npm run build` deliberately not run.

**Snapshot caveat.** Files changed under me during the sweep — `app/about`, `app/partners`,
`app/reports` and `app/terminal/ledger` appeared after I started and got only a structural scan, not
a full read. Every line number below was re-verified at the end of the pass, but re-check before
acting if the file has moved since.

**Honest assessment.** The *argument* holds up next to a well-funded commercial product, and in
places beats one. Every figure derives from one corpus; the index publishes the pairs it cannot
order; the limitations copy is genuinely unflattering; `/compare/[pair]` and `/ledger/[id]` are
pages a competitor does not have. The *execution* does not yet hold up in three specific places, and
all three are the kind a CMO's accessibility auditor or a 390px phone finds in the first minute:
microtype contrast fails WCAG AA on every paper ground, the `.grid` primitive never collapses below
desktop, and the two pages every other agent was told to copy are the two that break the figure
caption contract. None of it is deep — the fixes are small and local. But shipped as-is it reads as
a very good site that nobody opened on a phone.

---

## Must fix

### 1. `--fg-subtle` fails the 4.5:1 contrast floor on all four paper grounds
`app/styles/tokens.css:20` — `--ink-400: oklch(56% 0.018 82)`, aliased to `--fg-subtle` at line 51.

Measured contrast against the grounds it actually sits on:

| ground | ratio | required |
|---|---|---|
| `--paper-100` (page) | **4.21** | 4.5 |
| `--paper-050` (raised / callouts / panels) | **4.42** | 4.5 |
| `--paper-200` (sunken bands) | **3.88** | 4.5 |
| `--paper-300` (`--bg-alt` bands) | **3.62** | 4.5 |

This is not a corner case. `--fg-subtle` is the colour of `.chart__caption` (`data.css:395`) — the
`n = / interval / method` line that the design system calls a hard contract — plus `.dt thead th`
(every table column header), `.dt__sub`, `.metric__label`, `.metric__interval`, `.micro`, `.mono`,
`.card__index`, `.card__foot`, `.record__id`, `.crumbs`, `.footer__base`, `.stamp`, `.small__note`,
`.check__code`, `.matrix th`. All of it sets at `--step--2` = 11px, so the large-text exemption does
not apply. §Accessibility says "Contrast ≥ 4.5:1 body" and calls it non-negotiable.

**Fix:** darken `--ink-400` to `oklch(50.5% 0.018 82)`. That yields 5.0 on `--paper-100`, 4.6 on
`--paper-200` and 4.57 on `--paper-300` — the worst ground still clears. The terminal and dark-band
`--fg-subtle` overrides (`tokens.css:133`, `:157`) already pass at 4.7 and 5.3 and need no change.

### 2. Focus ring removed on the homepage search input
`app/styles/editorial.css:106` — `.search__line input { outline: none; }`.

`.search__line input` is specificity (0,1,1); `:focus-visible { outline: 2px solid var(--focus) }`
in `base.css:72` is (0,1,0), and loses. The input has no `:focus-within` treatment either, so
focusing the only interactive element on the homepage produces zero visible change. §Accessibility:
"Visible focus rings, 2px, offset, never removed."

**Fix:** delete line 106, or replace with `.search__line:focus-within { outline: 2px solid
var(--focus); outline-offset: 3px; }` and keep `outline: none` on the input so the ring draws round
the whole line rather than the bare input box.

### 3. The `.grid` primitive has no responsive rule at all
`app/styles/base.css:138-142` — `grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));`
and that is the only `.grid` rule in the codebase. There is no `@media` block for it anywhere.

Its three sibling primitives are all handled: `.cards` (`editorial.css:198`) collapses at 62rem and
34rem, `.metrics` (`data.css:140`) at 62rem and 34rem, `.panel-grid` (`terminal.css:186`) at 62rem.
`.grid` was missed. 19 call sites hold 2 or 3 columns down to 390px, including:

- `app/platforms/page.tsx:248` — `--cols: 3`, three `ChartFrame`s. At 390px each column is ~110px;
  `.bar-row` inside is `5rem | 1fr | 3.75rem` plus two 1rem gaps = 172px of fixed width, so the bar
  track resolves negative and the figure is destroyed.
- `app/brands/[slug]/page.tsx:168, 215, 255` — the reference brand page, three 2-column grids.
- `app/methodology/page.tsx:223` — `.check` children forced to `12rem 1fr` inline inside a ~175px
  column.
- `app/ledger/[id]/page.tsx:224, 383, 532`, `app/compare/[pair]/page.tsx:554`,
  `app/page.tsx:208`, `app/badges/page.tsx:102`, `app/terminal/calibration/page.tsx:106`,
  `app/about/page.tsx:363, 510, 677`, `app/partners/page.tsx:633, 691`.

**Fix:** mirror `.cards` exactly — in `editorial.css`'s existing 62rem block add
`.grid { --cols: 2; grid-template-columns: repeat(2, minmax(0, 1fr)); }` and in the 34rem block
`.grid { --cols: 1; grid-template-columns: minmax(0, 1fr); }`. Restating `grid-template-columns`
literally is what makes it beat the inline `--cols`, which is why `.cards` already survives
`--cols: 5` at `platforms/page.tsx:394`.

### 4. `<main id="main">` exists but no skip link points at it
`components/chrome/PageShell.tsx:23`. Grepping the whole tree for "skip" returns nothing.

Every public page puts the signal bar, the wordmark, a 5-item nav with two mega-menus (~15 links
once `SiteHeader` expands the brand and platform lists) and two masthead actions ahead of the `h1`.
A keyboard user tabs all of it on every navigation. The target is already there and named.

**Fix:** first child of `PageShell`'s fragment — `<a className="skip" href="#main">Skip to content</a>`
with a `.skip` rule that is off-canvas until `:focus-visible`.

### 5. Every `/terminal/*` route has no `h1`, and its heading order starts at `h3`
`components/terminal/TerminalShell.tsx` — the page title is rendered as `<span><b>{title}</b></span>`
in `.term__bar` (line 87), not as a heading. DOM order on all 9 terminal routes is: `h3` "Position"
(`RailNav.tsx:16`), `h3` "Explore", `h3` "Act", `h3` "Public" (`TerminalShell.tsx:71`), then `h2`
per panel (`PanelHead.tsx:6`). No `h1`, and the first heading on the page is level 3.

**Fix:** make the title in `.term__bar` an `<h1 className="panel__title">` (it already has the right
scale), and demote the four rail group labels to `<p className="rail-group__label">` — they label a
nav group, not a document section. `terminal.css:60` styles them by tag (`.rail-group h3`) so that
selector needs the matching change.

### 6. The mega-menu headings put two `h3`s above the page `h1` on every public page
`components/chrome/SiteHeader.tsx:35` (`<h3>{meta.category} · {meta.market}</h3>`) and `:74`
(`<h3>How each surface decides</h3>`). Both render inside `.nav__panel`, which sits in the masthead,
which precedes `<main>`. So the heading outline of every one of the 11 public routes opens
`h3, h3, h1, h2…`.

**Fix:** they are panel labels, not sections — make them `<p className="nav__panel-label">` and move
`chrome.css:198` from `.nav__panel h3` to that class. If the panels should be labelled programmatically,
give each `.nav__panel` `role="group"` + `aria-labelledby` pointing at the paragraph.

### 7. `ChartFrame`'s `<figcaption>` is nested inside a `<div>`, so it titles nothing
`components/charts/ChartFrame.tsx:39-45`:

```tsx
<figure className="chart__frame">
  {(title || aside) && (
    <div className="chart__head">
      {title ? <figcaption className="chart__title">{title}</figcaption> : <span />}
```

HTML requires `figcaption` to be the first or last *child* of `figure`. Wrapped in a div it is
invalid, and the `figure` gets no accessible name — so 45 figures across the site announce as an
unlabelled group. This is the component every chart on the site funnels through.

**Fix:** keep the flex row but make it the caption: `<figcaption className="chart__head">` containing
`<span className="chart__title">{title}</span>` and the aside. One element change, no CSS change
(`.chart__head` and `.chart__title` both keep their current rules).

### 8. `RecordCard` carries constraint pass/fail in colour alone
`components/ledger/RecordCard.tsx:60-71`. The `✓` / `✕` glyph is `aria-hidden="true"` (line 65) and
nothing replaces it, so the only remaining signal is `.check--pass`/`.check--fail`, which is
`color: var(--up)` / `var(--down)` (`data.css:338-348`). A screen reader hears the constraint label
and the constraint code with no verdict; so does anyone who cannot separate the two hues.

§Accessibility: "Color never carries meaning alone."

The fix already exists 280 lines away — `app/ledger/[id]/page.tsx:348` renders
`<span className="visually-hidden">{check.passed ? " — passed" : " — failed"}</span>` next to the
identical markup. `RecordCard` is used on `/`, `/brands/[slug]`, `/intents/[slug]`,
`/platforms/[slug]`, `/compare/[pair]` and `/terminal/why`, so this is six routes.

**Fix:** copy line 348 into `RecordCard.tsx:68`.

### 9. The caption contract is broken in exactly the two pages every other page was told to copy
§The chart kit: "Every chart renders: a title, an `n =`, an interval statement, and the method
version. A chart without those is not shippable." `ChartFrame`'s `caption` prop is optional, and the
two reference implementations are the main offenders while eight other pages get it right:

| file:line | figure | missing |
|---|---|---|
| `app/page.tsx:209` | "Significant at 95%" | entire caption |
| `app/page.tsx:230` | "Watched — not significant" | entire caption |
| `app/brands/[slug]/page.tsx:169` | "stage by stage" funnel | entire caption |
| `app/brands/[slug]/page.tsx:216` | "Strongest situations" | entire caption |
| `app/brands/[slug]/page.tsx:230` | "Weakest situations" | entire caption |
| `app/brands/[slug]/page.tsx:256` | reason profile | no `interval` |
| `app/brands/[slug]/page.tsx:264` | substitution bars | no `n`, no `interval`, no `method` |
| `app/methodology/page.tsx:298` | stability distribution | no `interval` |
| `app/terminal/why/page.tsx:220` | reason profile | no `title`, entire caption |
| `app/terminal/competitors/page.tsx:39` | substitution matrix | no `interval` |

Compounding it: the two brand-page situation figures (`:217`, `:231`) have `entry.interval`
available on every row and pass none, so five serif point estimates render with no uncertainty at
all — the thing §Uncertainty calls "a bug, not a style choice". `intents/[slug]/page.tsx:408` and
`compare/[pair]/page.tsx:260` show the correct shape.

**Fix:** add the missing captions; pass `interval: entry.interval` on the brand-page `ShareBar`
rows. Then make `caption` required on `ChartFrame` so the contract is enforced by the type checker
rather than by review — where a figure genuinely has no interval, the convention already used on
`platforms/page.tsx:300` ("no interval — a mean over cells, not a ratio estimate") is the right
value to pass.

### 10. `/research/[slug]` asserts a 95% interval on rates that `/platforms` says have none
`components/research/ArticleFigure.tsx:29-33` builds one caption object and reuses it for every
figure key:

```tsx
const caption = { n: meta.effectiveN, interval: "95% cluster bootstrap", method: meta.version };
```

It is then applied to `platform-behaviour` (line 87) and `stability` (line 199). But
`app/platforms/page.tsx:159` states of those same rates: *"rates carry no published interval yet"*,
`:300` states *"no interval — a mean over cells, not a ratio estimate"*, and
`app/platforms/page.tsx:326-328` spends a whole `Callout` explaining why — *"a typed interval is
worse than none"*. The research hub then types one.

This is the site contradicting its own methodology on the page whose entire premise is not doing
that, and it is the closest thing here to a claim that overstates the instrument.

**Fix:** give `ArticleFigure` a per-key caption. `platform-behaviour` and `stability` take the
`/platforms` wording verbatim; `index-table` needs its own, since half its columns are stage shares
rather than the bootstrapped choice share.

---

## Should fix

### 11. Raw enum keys and platform ids leak into rendered copy on three terminal pages
- `app/terminal/why/page.tsx:169` — `label: entry.key` on the platform `ShareBar`, so the bars read
  "chatgpt", "copilot" instead of "ChatGPT", "Copilot". `entry.key` is a `PlatformId`.
- `app/terminal/why/page.tsx:179` — `<strong>{worstPlatform.key}</strong>` renders that id inside a
  prose sentence: "It is widest on **copilot**".
- `app/terminal/models/page.tsx:76` — `{weights[0]![0]} · {weights[1]![0]}` prints raw weight keys
  ("fit · evidence") in the "Weights most" column, where `app/platforms/page.tsx:21-28` uses a
  `WEIGHTS` label table for the same data.
- `app/terminal/alerts/page.tsx:54` — same raw key inside a hypothesis sentence.

**Fix:** `lookupPlatform(entry.key)!.name` for the first two; lift `WEIGHTS` out of
`app/platforms/page.tsx` into `lib/format.ts` beside `REASON_LABEL` and use it for the other two.

### 12. `/terminal/why` marks an active control in acid, contradicting a decision another agent documented
`app/terminal/why/page.tsx:97` — `className={active ? "flag flag--mark" : "flag"}` on the rival
selector chips. `.flag--mark` is `background: var(--mark)` (`data.css:256`).

`components/index-view/IndexFilters.tsx:247-250` faced the identical problem and wrote the rule
down: *"The active chip inverts to ink rather than to the measurement mark. Acid chartreuse belongs
to the measured quantity; the moment it marks a control it stops meaning anything."*
`app/ledger/page.tsx:319` follows that (`flag--sig`, ink). `/terminal/why` does not.

**Fix:** `flag--sig`, matching the other two filter surfaces.

### 13. Acid exceeds the two-per-viewport ceiling on the record-heavy pages
§Acid discipline: "One acid element per viewport is the target; two is the ceiling."

`RecordCard` emits two acid elements per card — the `flag--mark` "Decision" badge (`RecordCard.tsx:34`)
and the `[data-chosen="true"]` shortlist row (`editorial.css:365`). `components/ledger/RecordRow.tsx:61-66`
explains the rule it is following — *"`RecordCard` marks a single decision in acid because there is
one record on the page"* — but three pages render more than one card:
`app/intents/[slug]/page.tsx:636` (up to 3 → 6 acid elements), `app/brands/[slug]/page.tsx:317` (2 → 4),
`app/platforms/[slug]/page.tsx:549` (3 → 6).

Separately, `app/platforms/[slug]/page.tsx:457` uses `flag--mark` for a "this surface" you-are-here
label, which is not a measured quantity, and lands on the same viewport as that page's acid
`heaviest:` badge (`:276`) and acid marked bar.

**Fix:** drop the `flag--mark` on the "Decision" badge when `compact` is set (all three multi-card
call sites pass `compact`), leaving the chosen row as the single mark per card; swap
`platforms/[slug]:457` to `flag--sig`.

### 14. `MetricCell`'s `interval` prop is free text, so the metric strips publish figures with no uncertainty
`components/data/MetricCell.tsx:5, 17` — the prop is named `interval` and renders into
`.metric__interval`, but most call sites pass a denominator note. `app/brands/[slug]/page.tsx:132-155`
renders four `--step-4` serif figures whose "intervals" are "chosen ÷ considered", "invalid recs
excluded from wins", "5 repeats × 2 variants" and an evaluation count. Same shape on
`app/platforms/page.tsx:118-143`, `app/intents/page.tsx:110-135` and `:273-298`,
`app/index/page.tsx:331-356`, `app/ledger/page.tsx:133-158`, `app/ledger/[id]/page.tsx:173-210`.

`app/compare/[pair]/page.tsx:196` shows the shape that works (`95% CI 28.1%–34.0%`).

**Fix:** rename the prop to `note2`/`foot` for what it actually is and add a separate optional
`interval` that renders the CI where one exists — then the four brand-page metrics that *do* have
intervals in the corpus (`consideration`, `stability`) can show them, and the ones that genuinely
cannot (choice conversion is a ratio of two weighted sums) can say so explicitly.

### 15. Three different implementations of the separability test
`lib/metrics/bootstrap.ts:156` exports `overlaps()`, and `lib/metrics/index.ts:484` exports
`separabilityFlags()` built on it. Two pages reimplement it inline instead:

- `app/methodology/page.tsx:105` — `record.choice.interval.lo <= next.choice.interval.hi`
- `app/badges/page.tsx:179` — the same expression again

Both happen to be correct *only because* `brands` is sorted descending; `overlaps()` is
order-independent. A change to the definition (say, moving to a two-sample test) silently diverges
on two pages, and `/badges` uses its copy to compute a number it prints in a sentence about awards.

**Fix:** import `overlaps` in both, or `separabilityFlags()` where the whole array is wanted.

### 16. `BrandRecord.effectiveN` is corpus-wide, so per-brand figures state the wrong `n`
`lib/metrics/index.ts:299` — `effectiveN: sampleSize(evaluations, REPEATS)` inside the per-brand
`map`, over the full corpus rather than the brand's subset. Every `BrandRecord.effectiveN` is
therefore identical, and identical to `meta.effectiveN` (line 432). The sibling records get this
right: `PlatformRecord` (line 328) and `ClusterRecord` (line 375) both pass `subset`.

Defensible for choice share, whose denominator really is the whole panel. Not defensible where it
captions a brand-scoped figure: `app/brands/[slug]/page.tsx:258` captions the win/loss reason
profile `n = {record.effectiveN}` when that profile is computed only over that brand's decisions
(`lib/metrics/shares.ts:218-229`), and `app/terminal/page.tsx:107` captions the funnel the same way.

**Fix:** either compute a real per-brand effective n, or caption those two figures with the count
that actually backs them (`record.choice.count`, `record.substitution.lostCount`) and leave
`meta.effectiveN` on the panel-wide figures.

### 17. `/ledger/[id]` prints raw scenario enums that `/intents/[slug]` has label maps for
`app/ledger/[id]/page.tsx:308-312` renders "Use case · everyday", "Priority · comfort",
"Experience · beginner". `app/intents/[slug]/page.tsx:36-78` defines `USE_CASE_LABEL`,
`PRIORITY_LABEL`, `EXPERIENCE_LABEL`, `URGENCY_LABEL` for exactly these fields ("Everyday road
running", "Comfort", "Beginner") — but as file-local consts, so the other page cannot reach them.

Two agents, same concept, two renderings. `CONSTRAINT_LABEL` and `REASON_LABEL` already live in
`lib/format.ts` and are shared correctly, which is the pattern these four should follow.

**Fix:** move the four maps into `lib/format.ts` and import on both pages.

### 18. `check--pass` used decoratively on two lists that are not pass/fail
`app/methodology/page.tsx:326` renders all seven publication gates as `check check--pass`, which
makes `.check__mark` green (`data.css:338`). The gates have *not* passed — `app/badge/[slug]/route.ts:23`
states `PUBLICATION_GATES_PASSED = false` and `app/badges/page.tsx:80` says so in a callout. A page
of green gate markers on the methodology page is a status claim the instrument has not earned.
`app/badges/page.tsx:136` does the same for a numbered list of rules.

The mark is also `aria-hidden="true"` in both, so the gate id / rule number reaches nobody.

**Fix:** drop `check--pass` on both (plain `.check` is already used correctly at
`app/platforms/[slug]/page.tsx:244-264`), and un-hide the identifier.

### 19. Making `<table>` `display: block` at ≤62rem drops the table semantics
`app/styles/data.css:972-987` sets `.dt, .matrix { display: block; overflow-x: auto; }`. The comment
above it reasons the trade-off through carefully and the horizontal-scroll decision is right — but
overriding `display` on a `<table>` removes its implicit table role in Chrome and WebKit, so below
1008px every data table on the site stops announcing rows, columns and the `scope`/`caption` work
that has been done properly everywhere else. The scroll container is also not keyboard-reachable
(no `tabindex`), so a keyboard-only user cannot scroll to the clipped columns.

**Fix:** keep the same visual result but move `overflow-x`/`display: block` onto a wrapper element
(`.dt-scroll`) with `tabindex={0}` and `role="region"` + `aria-label`, leaving the `<table>` as a
table. The sticky-header disable and the first-column pin can stay exactly as written.

### 20. Touch targets and `aria-current` conventions disagree between agents
- **Size.** `app/ledger/page.tsx:298-304` sets filter chips to `minBlockSize: "2.75rem"` (44px) with
  a comment citing the contract. `components/index-view/IndexFilters.tsx:208` sets the same control
  to `2.5rem` (40px). `app/terminal/why/page.tsx:94-103` and `app/not-found.tsx:22` use bare `.flag`
  links with `padding: 0.15em 0.45em` on 11px type — roughly 18px tall, and in `/terminal/why` that
  is the page's primary control.
- **Token.** `components/chrome/SiteHeader.tsx:31` and `components/terminal/RailNav.tsx:22` use
  `aria-current="page"`; `IndexFilters.tsx:270`, `ledger/page.tsx:321` and `terminal/why:98` use
  `"true"`. Three filter surfaces, two conventions.
- **Misuse.** `IndexFilters.tsx:98-110` puts `aria-current="true"` on a non-interactive `<span>`.
  More significantly, `PageShell current="index"` is passed by `/movers`, `/compare`, `/compare/[pair]`,
  `/intents`, `/intents/[slug]` and `/brands/[slug]` — so on six routes the Index nav link claims
  `aria-current="page"` while the user is somewhere else. `page` means "this link is the current
  page"; for a section the correct value is `"true"`.

**Fix:** 2.75rem everywhere and a `min-block-size` on `.flag` when it is a link; `"true"` for
filters and section-level nav, `"page"` only for an exact match; drop the attribute from the span.

### 21. `BrandSearch` announces a combobox it does not implement
`components/BrandSearch.tsx:81-99` — the input carries `role="combobox"`, `aria-expanded`,
`aria-controls` and `aria-autocomplete="list"`, and the results are `role="listbox"` with
`role="option"` children. There is no `aria-activedescendant`, no arrow-key handling and no
selection state, so a screen-reader user is told a listbox is open and then cannot move into it —
and `role="option"` has suppressed the link role the items would otherwise have had.

**Fix:** the honest downgrade — drop all five ARIA attributes, keep `role="search"` on the form and
the existing `aria-live` hint (line 102), and let the results be an ordinary list of links. That is
fully operable and matches what the component actually does.

### 22. Section-numbering and kicker formats drift at the seams
The `NN / Title` kicker convention holds on 9 of 11 public pages. The exceptions:
`app/platforms/[slug]/page.tsx:564` — `kicker="Compare"` as a seventh section after 01–05, breaking
that page's own run; `app/research/page.tsx:57` — `kicker="All research"`, the only unnumbered
`SectionHead` on a page that has exactly one; `app/ledger/[id]/page.tsx:635` — `07 / This record in
aggregate` rendered as a bare `<p className="kicker">` with **no heading at all**, so section 07 is
missing from the document outline while 01–06 are `h2`s; `app/research/[slug]/page.tsx:66` — kicker
is a bare `"01"` with the title in the `h2`, a third format.

`app/page.tsx:167` and `:346` also drop out of `SectionHead` into raw `<p className="kicker">` + `h2`
for sections 02 and 06 — the numbering survives but the `.section-head` two-column layout does not,
so those two sections lose the deck/note column the others have.

**Fix:** number every `SectionHead`; give `ledger/[id]` section 07 a real `SectionHead`.

### 23. Smaller concrete items
- `components/charts/Sparkline.tsx:38-51` has `<title>` but no `<desc>`; `IntervalSeries.tsx:56-61`
  has both. §Accessibility asks for `title`/`desc` on every SVG chart. Sparkline appears in every
  index row and on `/movers`.
- `app/opengraph-image.tsx:72-74` renders four choice-share figures with no interval.
  `lib/og.tsx:28` exports a `ci()` helper written for exactly this, and
  `app/compare/[pair]/opengraph-image.tsx:111` uses it. The root image is the one people share.
- `app/sitemap.ts:15` omits `/compare` and `/badges`. `/compare` has its own metadata and sets
  `alternates: { canonical: "/compare" }` (`app/compare/page.tsx:20`), and every `/compare/[pair]`
  URL *is* listed — so the index of them is the only orphan. `/about`, `/partners` and `/reports`
  are also absent, though those arrived mid-review.
- `app/ledger/[id]/page.tsx:683-689` — the `Field` helper renders both cells as `<td>` under a
  `<th scope="col">Field</th>` header. The label cell should be `<th scope="row">`.
- `components/charts/IntentGrid.tsx:57` sets `data-lead="true"` and no stylesheet has a
  `[data-lead]` rule. Either style it or drop it.
- `app/terminal/lab/page.tsx:46` hardcodes `data-state="complete"` for every experiment;
  `terminal.css:313-323` styles `registered` and `running` states that nothing can reach.
- `app/styles/chrome.css:353-356` hides `.nav` below 62rem with no replacement, and `:377` hides the
  Terminal link below 34rem. At 390px the masthead is a wordmark and one email link — the site is
  navigable only via the footer. That may be an accepted scope cut, but it is the single biggest
  gap between this and a funded product on mobile, and nothing in `13-page-specs` says it was one.
- No `app/loading.tsx`, which `10-build-plan.md:73` lists under System. `/index` and `/ledger` read
  `searchParams`, so they are the two that would use it.

---

## Considered and rejected

Checked against the docs or the code before flagging; all of these are deliberate and should be left
alone.

- **`brands[index + 1]!` at `app/page.tsx:139`.** Looks like an index that can be undefined. It
  cannot: `separabilityFlags()` (`lib/metrics/index.ts:486-489`) returns `true` for the last entry,
  and the branch only runs when the flag is `false`. `IndexTable.tsx:114-115` guards it explicitly
  anyway.
- **Two `Callout label="Separability"` with different tones on `app/compare/[pair]/page.tsx:291` and
  `:301`.** Same label, `default` vs `limit` — but they are mutually exclusive branches of the same
  ternary, and the tone tracks the finding: a separable pair is a neutral result, a non-separable
  one is a limitation. Correct use of the tone scale.
- **Token values that differ from `11-design-system.md`.** `--rise` is 48% not 53%, `--fall` 50% not
  53%, and all five `--pf-*` are 4–8 points darker than the doc. Every one of those changes moves a
  failing ratio onto paper above 4.5:1 (I measured `--rise` at 5.50 and `--fall` at 5.92). The
  implementation is right and the doc is stale.
- **Inline `--cols` on `.cards`, `.ladder` and `.metrics`.** Looks like the "inline override the
  media query cannot beat" failure — `platforms/page.tsx:394` sets `--cols: 5`. It is fine: the
  62rem and 34rem blocks restate `grid-template-columns` literally as well as the variable, and a
  literal declaration in a media query beats an inline custom property that only feeds `repeat()`.
  `.grid` is the one primitive that omits the literal, which is finding 3.
- **Acid as the terminal focus ring** (`tokens.css:137`, `--focus: var(--acid-600)`). Reads as
  "acid on a UI control", but §Acid discipline names "the selection highlight" as a sanctioned use,
  and it measures 9.15:1 on the terminal ground.
- **`RecordRow` refusing the acid mark** (`components/ledger/RecordRow.tsx:54-66`). The outcome
  badges deliberately use `flag--sig`/`--hedged`/`--invalid`/`--watch` and never `--mark`, with the
  reasoning written in the docblock. That is the rule being applied correctly; finding 13 is about
  `RecordCard` not applying it when multiplied.
- **`.band.frame { padding-inline: 0 }`** (`base.css:110-112`). Looks like a specificity hack;
  the comment above it documents the real compounding bug it prevents.
- **The acid-tinted `--heat` cells in `SubstitutionMatrix` / `IntentGrid`.** Dozens of acid-tinted
  cells against a two-per-viewport ceiling — but §Acid discipline explicitly sanctions "the active
  cell", both components print the number in every cell, and both captions say the shading is
  redundant. A heatmap is the one place a mark scale is the figure.
- **`/terminal` excluded from `sitemap.ts` and disallowed in `robots.ts`.** Correct: it is a labelled
  product demonstration, not a public claim, and `app/terminal/layout.tsx:7` sets `robots: { index: false }`
  as a third layer.
- **The empty calibration table** (`app/terminal/calibration/page.tsx:63-79`, four columns of `—`).
  Reads as an unfinished demo. It is the strongest product statement on the terminal, and the
  callout at `:80` says why.

---

## What is genuinely good — do not touch

- **The one-corpus rule holds.** Every page reads a projection of `lib/corpus`; I found no
  per-page literal figure anywhere in 27 routes. `ArticleFigure` binding research pieces to figure
  keys rather than pasted numbers is the right call, and the docblock explaining it is right too.
- **The separability treatment is the best thing on the site.** `IndexTable.tsx:156-167` joins
  non-separable adjacent ranks, states the overlap in points, and calls the ordering provisional on
  the row rather than in a footnote. `app/compare/[pair]/page.tsx:174-179` makes "Separable at 95%:
  No" the largest element on the page. Nobody's commercial product does this.
- **`/compare/[pair]` is the strongest page in the build** — the `PairCells` helper naming the
  winner in words and signing the margin (`:713-736`), the `--bg` re-point so the sticky header
  travels with the band (`:483`), the "a third brand took N" bar that refuses the two-horse framing.
- **The no-JS filter architecture.** `IndexFilters` and the `/ledger` filter rows are links, every
  combination is a crawlable URL, and `app/index/page.tsx:236-240` canonicalises sort orders back to
  the ranked view. That is a real answer to the performance budget, not a compromise against it.
- **`app/index/page.tsx:88-189`** re-estimating the whole ranking per stratum instead of filtering
  rows, with the reasoning in the docblock. That is the difference between a demo and an instrument.
- **The limitations and hypothesis copy throughout** — `methodology` §07, the alert hypothesis
  framing (`terminal.css:272`, `alerts/page.tsx:114-117`), `movers/page.tsx:136` ("These are changes,
  not causes"), and the `ILLUSTRATIVE` mark surviving into the signal bar, every provenance block
  and the OG images. I found no causal claim drawn from a correlation anywhere.

---

## Resolution log — 2026-09-18

Appended by the orchestrating session as findings were closed. Anything not listed here is still
open.

### Closed

| # | Finding | Resolution |
|---|---|---|
| 1 | `--fg-subtle` fails 4.5:1 on paper | `--ink-400` darkened 56% → 50.5% L in `tokens.css`, with the measurement recorded in a comment so it is not "tidied" back. |
| 2 | Focus ring removed on the search input | `outline: none` kept on the input, ring moved to `.search__line:focus-within` so it draws round the whole line. |
| 3 | `.grid` never collapsed | Mirrors `.cards` exactly: 2 columns at ≤62rem, 1 at ≤34rem, with `grid-template-columns` restated so it beats the inline `--cols`. |
| 19 | `display: block` drops table semantics | Kept the horizontal scroll — an unreachable column is worse than an unlabelled one — and restored the mapping with an explicit `role="table"` on all 44 tables across 27 files. Rationale recorded in `data.css`. |
| 20 (size) | Touch targets disagreed across three surfaces | `a.flag` / `button.flag` now carry a 44px minimum in `data.css`; static badges stay compact. |
| 16 | `BrandRecord.effectiveN` was corpus-wide | Added `ownEffectiveN`, computed over the decisions the brand actually appears in. It now ranges 435–764 rather than being 821 for every brand. Brand-scoped captions should use it; panel-wide figures keep `effectiveN`. |
| 17 | Scenario enums rendered raw on `/ledger/[id]` | `USE_CASE_LABEL`, `PRIORITY_LABEL`, `EXPERIENCE_LABEL`, `URGENCY_LABEL`, `WIDTH_LABEL` and `SURFACE_LABEL` lifted into `lib/format.ts` beside the other controlled taxonomies. |
| 11 (part) | Raw weight keys in terminal copy | `WEIGHT_TERMS` / `WEIGHT_LABEL` lifted into `lib/format.ts`. |

### Found by screenshot, not in the original sweep

| Finding | Resolution |
|---|---|
| The active-nav underline spanned the entire masthead on `/methodology`, `/ledger` and `/research` | `.nav__link` was not positioned, so its `::after` anchored to the sticky masthead instead of the link. Three of the five nav links are not wrapped in a `.nav__item`, so only those three showed it — and it painted a full-width acid rule, which also breaks acid discipline. Fixed with `position: relative`. |
| The terminal scorecard painted an orphaned block | The 1px-gap-over-coloured-container technique fills the trailing empty area of an incomplete last row with the hairline colour. Rules moved onto the cells. |
| The signal-bar marquee clipped its first reading at rest | Edge mask narrowed from 4rem to 1.25rem. |
| "Run run-2026-09-18-a" read as a stutter | Reading relabelled to "Cycle". |
| `backdrop-filter` on two sticky bars | Removed. `docs/11` bans glassmorphism, and a print-logic layout should not simulate frosted material. |

### Closed in the second pass, once the copy edit released those files

| # | Finding | Resolution |
|---|---|---|
| 4 | No skip link | Added to `PageShell` ahead of the provenance bar, with an off-canvas `.skip` rule that appears on focus. |
| 5 | Terminal routes had no `h1` and opened at `h3` | The `.term__bar` title is now the page `h1`; the four rail group labels became `.rail-group__label` paragraphs, since they label a nav group rather than a document section. |
| 6 | Two mega-menu `h3`s ahead of every page `h1` | Both became `.nav__panel-label` paragraphs. |
| 7 | `figcaption` nested inside a `div` | The flex row *is* the `figcaption` now, so all 47 figures have an accessible name. No CSS change. |
| 8 | `RecordCard` carried pass/fail in colour alone | Added the same visually-hidden verdict `/ledger/[id]` already used. Six routes. |
| 9 | Caption contract broken in the two reference implementations | **`caption` is now a required prop and `interval` a required field**, so the contract is enforced by the type checker. The compiler found precisely the ten call sites this report listed; all ten now carry a real caption, and the two brand-page situation figures pass the intervals they already had. |
| 10 | Research hub typed an interval onto rates that have none | Per-figure captions. The platform-behaviour and stability figures now carry the `/platforms` wording verbatim. |
| 11 | Raw enum keys in rendered copy | `WEIGHT_TERMS` / `WEIGHT_LABEL` lifted into `lib/format.ts`; platform ids resolved through `lookupPlatform`. |
| 12 | `/terminal/why` marked an active control in acid | `flag--sig`, matching the two other filter surfaces. |
| 13 | Acid above the ceiling on record-heavy pages | The "Decision" badge drops to `flag--sig` when `compact` is set, which all three multi-card call sites pass. The chosen row stays the single mark per card. |
| 18 | `check--pass` used decoratively on gates that have not passed | Both lists reverted to plain `.check`, and the gate id / rule number un-hidden. |
| 20 | `aria-current` claimed on six routes that were not the page | `SiteHeader` now takes `current` (identity) and `inSection` (membership) separately. The underline is a section cue driven by `data-section`; `aria-current="page"` is only set where it is true. Nav links use `page`, filter chips use `true`, consistently. |

### Still open, deliberately

**14** (`MetricCell`'s `interval` prop is free text) and **15** (three implementations of the
separability test) are real and worth doing, but both are API changes across many call sites with
modest payoff next to what shipped. They are the first thing to pick up next.
