# Design system — the instrument

> **Superseded on the visual layer by [`17-apple.md`](./17-apple.md).**
>
> The direction changed after this was written. The palette is now **Apple's own dark scheme** —
> `#000` page, `#1d1d1f` content surfaces, `#f5f5f7` / `#a1a1a6` / `#8e8e93` text, `#424245`
> hairlines — with **blue as the only colour on the page** (`#0071e3` fills a control, `#2997ff` is
> legible as text). There is no chartreuse and no second accent. The surface language is
> Apple-minimal: space instead of rules, rounded panels, 17px body, sentence case, no all-caps
> eyebrows, no texture. Where this document and `17-apple.md` disagree about colour, type, spacing,
> radius or ornament, **`17-apple.md` wins**.
>
> What survives here unchanged: the two-surface architecture, the semantic token discipline
> (components never touch a ramp stop), the chart kit, the accessibility floor, the provenance
> rules, and the list of banned patterns. Those are about how the system is built, not how it
> looks, and the repaint did not touch them.

The visual brief in one line: **a measurement institution that publishes, not a SaaS that sells.**

Profound sets the bar for finish and surface area. It does not set the bar for identity — it is a
dark modern marketing platform, and if CHOSEN looks like it, CHOSEN reads as a competitor rather
than a referee. The nearest reference points are a printed S&P methodology handbook, a Bloomberg
terminal, and a scientific instrument's front panel.

## Two surfaces, one system

| | Public (`/`, `/index`, `/brands`, …) | Terminal (`/terminal`) |
|---|---|---|
| Ground | Warm paper | Near-black |
| Voice | Editorial, published, considered | Operational, dense, live |
| Type | Large display, serif figures | Compact, mono-forward |
| Density | Generous, asymmetric | Tabular, rail + panels |
| Motion | Scroll-revealed, slow | Immediate, state-driven |

Same tokens, same primitives, inverted ground. The terminal is `[data-surface="terminal"]`, which
re-points the semantic color tokens. No component knows which surface it is on.

## Color

Authored in OKLCH for perceptual consistency. Semantic tokens only — components never reference a
raw ramp.

```
/* Ground ramp — warm paper through ink */
--paper-050  oklch(98.2% 0.010 88)   /* lifted cards            */
--paper-100  oklch(96.5% 0.016 87)   /* page ground             */
--paper-200  oklch(93.8% 0.019 88)   /* sunken wells            */
--paper-300  oklch(91.5% 0.022 88)   /* section alternation     */
--rule-200   oklch(86.0% 0.018 86)   /* hairlines               */
--rule-400   oklch(78.0% 0.019 85)   /* structural rules        */
--ink-400    oklch(56.0% 0.018 82)   /* tertiary text           */
--ink-600    oklch(46.0% 0.018 82)   /* secondary text          */
--ink-900    oklch(17.0% 0.018 82)   /* primary text, dark panel*/
--ink-950    oklch(12.5% 0.016 82)   /* terminal ground         */

/* Measurement marks — used for the measured quantity, never for decoration */
--acid-400   oklch(89.0% 0.240 119)  /* the CHOSEN mark         */
--acid-600   oklch(74.0% 0.200 119)  /* on dark ground          */

/* Signal — direction, not brand */
--rise       oklch(53.0% 0.140 150)
--fall       oklch(53.0% 0.170 27)
--rise-dark  oklch(78.0% 0.170 142)
--fall-dark  oklch(71.0% 0.140 28)

/* Platform identity — small, consistent, used in every split */
--pf-chatgpt oklch(64% 0.110 175)
--pf-gemini  oklch(62% 0.150 265)
--pf-claude  oklch(66% 0.140  45)
--pf-perplex oklch(63% 0.100 215)
--pf-copilot oklch(60% 0.120 300)
```

**Acid discipline.** Chartreuse marks the measured quantity and nothing else: the chosen bar, the
current value, the active cell, the selection highlight. The instant it becomes a generic accent —
buttons, links, icons — the product stops looking like an instrument. One acid element per
viewport is the target; two is the ceiling.

### Uncertainty has its own visual language

Every published figure renders its interval. Point estimates are solid; intervals are a lower-opacity
band or whisker in the same hue. A number without a visible interval is a bug, not a style choice.

## Type

Three families, each with one job:

- **Instrument Sans Variable** — interface, labels, body.
- **Newsreader Variable** — figures and editorial display. Serif numerals are why CHOSEN reads as
  published rather than dashboarded.
- **JetBrains Mono Variable** — provenance, IDs, prompts, schema, ledger, terminal. This is the new
  addition and it carries most of the "instrument" signal.

```
--step--2  0.6875rem   /* provenance, table micro-labels        */
--step--1  0.8125rem   /* secondary                             */
--step-0   0.9375rem   /* body                                  */
--step-1   1.1875rem   /* lead                                  */
--step-2   1.5rem
--step-3   clamp(1.75rem, 2.2vw, 2.25rem)
--step-4   clamp(2.25rem, 3.4vw, 3.5rem)
--step-5   clamp(3rem,   5.2vw, 5.5rem)
--step-6   clamp(3.7rem, 9.8vw, 9.2rem)   /* hero only          */
```

Display type sets at `line-height: 0.84–0.95` and `letter-spacing: -0.055em to -0.075em`. Tabular
figures everywhere numbers align: `font-variant-numeric: tabular-nums`. Uppercase micro-labels get
`0.12em` tracking and never go below `--step--2`.

## Grid and structure

- Page frame: `min(100% - 2rem, 90rem)`, centered.
- 12-column grid with a `1.5rem` gutter; sections may break the frame deliberately (full-bleed
  dark panels, the specimen image) but never accidentally.
- **Hairlines carry the structure.** 1px rules in `--rule-200/400` define tables, panels and
  section boundaries. Shadows are near-absent; this is print logic, not material logic.
- Radius: `0` on data surfaces, `2px` on controls. Rounded cards read as SaaS.

## Motion

Purposeful and cheap. CSS only — no animation library.

- Scroll reveal via `animation-timeline: view()` with a guard for unsupported browsers
  (`@supports (animation-timeline: view())`), so content is never hidden if the feature is absent.
- `@starting-style` for entrance of popovers and menus.
- Bars, sparklines and matrices draw in via `@property`-registered custom properties so the
  animation is interpolatable and GPU-cheap.
- `view-transition-name` on the brand headline so `/index → /brands/[slug]` morphs the figure.
- Ticker/marquee on the signal bar, paused on hover and under `prefers-reduced-motion`.
- **`prefers-reduced-motion: reduce` disables all of it.** Already honored globally; keep it.

Durations: 120ms controls · 180ms hovers · 320ms reveals · 480ms chart draws.
Easing: `--ease-out: cubic-bezier(.16,1,.3,1)` for entrances, `linear` for data draws.

## The chart kit

Server-rendered SVG components, zero client JS, zero dependencies. Each takes data and renders
deterministically, so charts appear in static HTML and in OG images.

| Component | Shows | Used by |
|---|---|---|
| `ShareBar` | Choice share with CI whisker | index, brand, compare |
| `Sparkline` | 12-week series, terminal dot at current value | index rows, movers |
| `IntervalSeries` | Time series with CI band and method-version markers | brand, platform |
| `FunnelRail` | Mentioned → Considered → Chosen → Purchased | home, brand |
| `PlatformSplit` | Small multiples, one per platform | brand, index |
| `SubstitutionMatrix` | Heatmap of who wins when A loses | compare, terminal |
| `IntentGrid` | Cluster × brand performance grid | intents, terminal |
| `ReasonProfile` | Diverging bars, win reasons vs loss reasons | brand, compare |
| `StabilityDist` | Repeat-outcome distribution per cell | method, brand |
| `ConstraintLedger` | Pass/fail checklist with evidence state | ledger |

Every chart renders: a title, an `n =`, an interval statement, and the method version. A chart
without those is not shippable.

## Component inventory

**Chrome** — `SignalBar` (live provenance ticker), `SiteHeader` (mega-menu), `SiteFooter`,
`Breadcrumb`, `ProvenanceStamp`, `CommandPalette` (⌘K, client).

**Data** — `DataTable` (sticky head, tabular nums, sortable via links not JS), `MetricCell`,
`DeltaFlag`, `IntervalNote`, `SampleNote`, `RankBadge`, `PlatformChip`, `ReasonCode`,
`ConstraintCheck`, `EvidenceRow`.

**Editorial** — `SectionHead` (kicker + display + deck), `PullFigure`, `Callout`, `SpecimenImage`,
`StatStrip`, `MethodNote`, `LimitationNote`.

**Terminal** — `TerminalShell` (rail + header + panels), `RailNav`, `PanelHead`, `AlertRow`,
`ExperimentCard`, `QueryBar`.

## Accessibility — non-negotiable

- Contrast ≥ 4.5:1 body, ≥ 3:1 large text and UI edges. **Acid on paper fails for text** — it is a
  fill and a mark, never a text color on light ground.
- Color never carries meaning alone: deltas get an arrow glyph and a sign, platforms get a label,
  matrix cells get a number.
- Every SVG chart has `role="img"` and a real `<title>`/`<desc>`, plus a visually-hidden table or
  text equivalent for anything load-bearing.
- Visible focus rings, 2px, offset, never removed.
- Interactive targets ≥ 44px on touch.
- Motion, ticker and reveals fully disabled under `prefers-reduced-motion`.

## What would make this cheap, and is therefore banned

Glassmorphism. Purple-blue AI gradients. Floating rounded cards with drop shadows. Generic icon
sets. Emoji as UI. Animated gradient borders. Fake terminal typing effects. A number without a
sample size. A confidence interval that was typed rather than computed. Acid chartreuse on a
button.

---

## Pre-flight audit — 2026-09-18

Run against the `taste` rubric (`claude-tools/taste/SKILL.md`) and the `devibe` scanner
(`claude-tools/devibe/devibe`). Counted, not vibed.

### The design read

> Reading this as: **a published measurement document** for **an insights or ecommerce lead at a
> consumer brand**, in an **institutional-editorial** language, built on **print logic —
> hairlines, tabular figures and a two-family type system**.
>
> `VARIANCE 6` · `MOTION 3` · `DENSITY 8`

`MOTION 3` is deliberate and it is claimed honestly: scroll reveal, one marquee, and bars that
draw in. Nothing else moves. Motion claimed is motion owed, so the dial stays low rather than
promising cinematics the data does not want.

### Failures found and fixed

| Finding | Source | Action |
|---|---|---|
| `backdrop-filter` on the masthead and terminal bar | devibe + our own ban list | Removed. Solid bars. A layout whose structure is hairlines has no business simulating frosted material. |
| "loops seamlessly" in comments | devibe (high) | Rewritten. Filler, even in a comment. |
| Numeric section prefixes (`01 / Public benchmark`) | devibe + taste §4 | Stripped site-wide. Explicitly named as decoration that pretends to be information; nothing cross-referenced them. |
| Two names for one intent ("Founding study" / "Join the study") | taste §6.2 | Unified. |
| Hero subtext at 23 words against a 20-word quota | taste §3 | Tightened. |
| Em-dash density (12 in one file) | devibe | Prose pass across all user-facing copy. |
| Orphaned block in the terminal scorecard | screenshot | Rules moved from grid gap onto the cells, so an incomplete last row no longer paints. |
| Marquee clipped its first reading at rest | screenshot | Edge mask narrowed from 4rem to 1.25rem. |
| "Cycle run-2026-09-18-a" read as "Run run-…" | screenshot | Label renamed. |

### Deviations, kept deliberately

- **Serif inside a sans display line.** taste §4 calls a serif word in a sans headline amateur, and
  it is the most-tested tell there is. Kept because it is a *system*, not an ornament: Newsreader
  carries every numeral on the site, every headline figure, and the italic clause in a display
  line. Sans is the interface voice, serif is the measured voice. The rubric permits serif where
  the work is genuinely editorial and the face fits the brand — this publishes reports, and
  Newsreader is a news serif.
- **Eyebrow count above the 1-per-3-sections quota.** Kept as topical labels after the fake
  numbering was removed. A dense reference document labels its sections; a landing page does not
  need to. The quota is calibrated for the latter.
- **Alternating paper / ink / acid bands** against the "one theme page-wide" lock. Kept because the
  alternation is systematic across every route and is the editorial rhythm of a printed report,
  not an unreconciled section.
- **Version stamps**, which taste §4 refuses on a marketing page. Here the method version and run
  id *are* the information — provenance is the product — so they stay on every surface.
- **Only one photograph.** The rubric wants two or three real images. The figures on this site are
  rendered from real computed data rather than drawn as fake product chrome, which is the failure
  that rule exists to prevent. Worth revisiting on the editorial surfaces.

### Second pre-flight — after the copy pass and the QA sweep

`devibe` is down from 8 findings (1 high) to **2, both medium, both the same one**: em-dash density
in `app/ledger/[id]` and `app/terminal/ledger`. Every occurrence was checked by hand. All of them
are JSDoc comments explaining a decision to a maintainer, or the `—` that means "no data" in a
table cell. **None are in rendered copy.** The scanner counts per file rather than per string, so
this is a known false positive and is being left rather than chased into worse comments.

The eyebrow quota now passes on the homepage: **3 eyebrows across 10 sections** against a ceiling of
`ceil(10 / 3) = 4`. Numbered section prefixes are gone site-wide (0 remaining), so what is left
labels a section rather than counting it.

Heading order is correct on every route: exactly one `h1` per page, the terminal opens at `h1`
rather than `h3`, and the mega-menu labels no longer put two `h3`s ahead of the page heading.
