# The Linear look — the actual markup, measured

Sources the user gave: [frontend.horse "The Linear Look"](https://frontend.horse/articles/the-linear-look/),
[Radix](https://www.radix-ui.com/), [shadcn/ui](https://ui.shadcn.com/), [Tailwind](https://tailwindcss.com/).
The article names the ingredients and gives no code, so the values below are **read out of
linear.app's running DOM**, not recalled.

The user's instruction alongside them: *"use a lot more, I mean a fucking ton more HTML, as it
gives you the maximum control for the best UI possible."* That is exactly right, and it is why
this look cannot be built from one `<div>` per thing — **each effect is its own layer.**

## 0. Where this started: why the page read flat

*Merged from the former `docs/21-depth.md`, the first diagnosis.* The user: *"still is not sleek
enough, it feels flat, make it feel a lot more alive."* The cause was a rule in `docs/history/17-apple.md`
("no texture, no shadows, no gradients ... separation comes from the lift"). Linear's ground is the
same `#08090a` and it ships three shadow tiers, translucent white borders and radial vignettes;
separation by background-step alone is what makes a dark interface look like flat paint.

Linear's tokens, read off the running site:

```
--color-bg-primary:        #08090a      the page
--color-bg-secondary:      #1c1c1f      a surface that holds content
--color-border-primary:    #23252a      an opaque divider
--color-border-translucent:#ffffff0d    white at 5% — the one that does the work
--shadow-low:              0px 2px 4px  #0000001a
--shadow-medium:           0px 4px 24px #0003
--shadow-high:             0px 7px 32px #00000059
--color-overlay-primary:   #000000d9
```

A panel measures `background: rgb(16,17,18)` with `border: 1px rgba(255,255,255,0.08)`. A
pressable control carries a stack of five shadows, increasing opacity at decreasing distance:

```
0 8px 2px rgba(0,0,0,0),   0 5px 2px rgba(0,0,0,.01), 0 3px 2px rgba(0,0,0,.04),
0 1px 1px rgba(0,0,0,.07), 0 0  1px rgba(0,0,0,.08)
```

The three things we were missing: (1) our hairline was opaque grey (`#424245`) where theirs is
translucent white, which reads as light catching an edge rather than paint; (2) no shadow scale —
three tiers, used deliberately: resting surface, floating panel, overlay; (3) nothing responded —
Linear moves a border, lifts a shadow and shifts a colour together over 120–160ms.

That first diagnosis also said "not a glow". The sections below overrode that once the user sent
the Linear article naming the glow as the look they want (see `docs/00-decision-log.md`,
2026-09-19). Every value still sits under 10% opacity, and `--fg-subtle` must stay ≥4.5:1 on
whatever a surface resolves to.

## 1. A surface is a translucent white overlay, not a grey

This is the single biggest thing we have wrong. Linear's cards:

```css
background: linear-gradient(rgba(255,255,255,0.03), rgba(255,255,255,0.03)), none;   /* card */
background: linear-gradient(rgba(255,255,255,0.04), rgba(255,255,255,0.04)), none;   /* raised */
```

A flat 3–4% white, expressed as a gradient so it **composites over whatever is behind it**. Ours
is `--bg-raised: #1d1d1f`, an opaque grey that paints over its context and kills any glow beneath.

## 2. A glow is a radial gradient, not `filter: blur`

```css
/* .WS84WW_glow */
position: absolute;
border-radius: 400px;
background: radial-gradient(50% 50%, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 90%);
```

**There is not a single `filter: blur()` above 0px on the page.** The gradient *is* the blur —
sharper, cheaper, and it never grabs a compositor layer. 4% white.

## 3. The lit edge is a masked pseudo-element

```css
/* .commentCard::after — a rim that is bright at one corner and fades out */
content: "";
position: absolute;
inset: 0;
border-radius: inherit;
mask: radial-gradient(100px 100px at 0 0, #000 0%, #000 16%, transparent 100%);
mask-composite: add;
```

A layer over the whole box, masked so it only appears where light would land. This is why their
borders look lit rather than drawn, and it is impossible without a second element.

## 4. Backgrounds are stacked gradients

```css
/* .WS84WW_background — a vignette over a light-to-dark wash */
background:
  radial-gradient(52.53% 57.5% at 50% 100%, rgba(8,9,10,0) 0%, rgba(8,9,10,0.5) 100%),
  linear-gradient(rgb(8,9,10) 10%, rgb(208,214,224) 100%);
```

## 5. Corner glows inside a container

```css
/* .slackBoxContainer::before */
background: radial-gradient(50% 50% at 100% 0, rgba(255,255,255,0.03) 0%, transparent 15%, …);
```

## What this means for our markup

Every one of these needs an element that exists **only to carry an effect**. That is the "ton more
HTML": a card is not `<div class="card">`, it is a positioned container, a surface layer, a masked
rim layer and the content. Radix and shadcn are built the same way — a component is a small tree of
parts, each one styleable, with state exposed as `data-` attributes so CSS can reach every state
without JavaScript.

**And the TypeScript still has to be right.** The user's other instruction: *"at the end of the day
use TypeScript and HTML properly."* More markup is not an excuse for `any`, for untyped props, or
for a component that cannot tell you what it renders. The layers are typed, named parts — not
anonymous divs.

## What this reverses

`docs/history/17-apple.md` and `docs/18-anti-slop.md` ban glows and gradient borders. **The brief wins.**
The article the user sent names both as the look they want, so they are in — built the way Linear
builds them (a 3–4% radial, no `filter`), not as decoration. Everything else in the anti-slop list
stands: no kickers, no section numbers, no identical fade-in on every element, no scroll-progress
line, no monospace as costume.

The contrast floor is not negotiable either: `--fg-subtle` stays ≥4.5:1 on whatever a surface
composites to. A translucent surface changes that number, so it must be re-measured, not assumed.

---

## What was actually built, and the one thing that was not

Written after the material and the layers landed. The values above are still Linear's; this is what
happened when they met this site.

### The surface is translucent, with a per-ground alpha

`--bg-raised` / `--bg-sunken` / `--bg-alt` are `linear-gradient()` of one flat translucent white.
Expressed as a gradient rather than `rgb(255 255 255 / 0.04)` **deliberately**: it is a background
*image*, so `background-color` stays transparent and the token has no second, opaque reading — and
it is not a `<color>`, so it fails at parse time instead of shipping if anyone drops it into a
`box-shadow` or a gradient stop. `--bg-raised-solid` exists for the one consumer that genuinely
needs the colour.

**One alpha does not work on three grounds.** 4% is a +125% lift on the page ground and +31% on the
sunken band; the absolute step barely moves but the eye reads the ratio. So: root 3–4%, `dark` 4%,
`sunken` 6%, and `mark` takes **11% black**, because it is the one surface that goes *down* from its
ground and no amount of white will darken a blue.

The alphas are literals rather than a shared `--tint`, because a custom property holding a `var()`
is substituted on the element that declares it and would freeze at the `:root` value — a trap
`tokens.css` already records twice.

**Contrast gained**, which was not the expectation: a 4% overlay on `#08090a` is `#121314`, eleven
values *darker* than the `#1d1d1f` it replaced. `--fg-subtle` on a raised surface went 5.16 → 5.71.

### The rim is lit, not drawn

```css
::after {
  border: 1px solid var(--edge-strong);
  mask: radial-gradient(120% 100% at 50% 0%, #000 0%, #000 38%, rgb(0 0 0 / .3) 100%);
}
```

Top-lit, because `body`'s `--glow` sits `at 50% -6%`. **Floored at `0.3` rather than Linear's
`transparent`** — on a 1,360px box a rim that only exists near the light reads as a failed render
rather than as light. Every rule is guarded with
`:not(:where(.term, .panel, .card, .callout, .well, .surface, .chart__frame) *)`, or the dashboard's
figures get a rim inside a panel inside a shell: the "three surfaces deep, every one invisible
against the one behind it" that `terminal.css` records as already tried and called slop.

Flat objects, measured by `tools/depth.mjs`: **66 → 2.**

### The fill was built, measured, removed — and then paid for

It went on in the end, and the detour is the point.

**First attempt:** a fill on the figures cost **14 failing contrast pairs** — `.dt__sub` 4.61 → 4.10
on a dark band under the glow, 4.31 on `#2b2c2d`, 4.27 on `#2c2c2e`, the last two the exact value
`tokens.css` forbids `--fg-subtle` on. The tightest pair that shipped had 0.10 of margin and a one
percent white wash spends 0.17. It was screenshotted, judged better, and taken back out, because
"looks better" does not outrank a contrast floor.

**The blocker was one token doing two jobs.** `--fg-subtle` was the quietest *ink* and the colour of
chip dots and markers. Lightening the ink inside a figure so a fill became affordable would have
washed out the **graphics** of 39 charts to buy ten sRGB values of text contrast.

**So it was split.** `--graphic-subtle` takes the dots and the markers; `--fg-subtle` stays ink and
steps up to `--fg-muted` on a lifted surface. Charts were then verified rather than assumed — every
graphic's painted colour re-probed across 15 routes, byte-identical. The proof that the split works
is one pair on `/brands/brooks`: `.series__marker` still paints `rgb(142,142,147)` while
`.series__tick` beside it moved to `rgb(161,161,166)`.

Two consumers deliberately did **not** move: `.flag--hedged`'s `border-color`, because that rule
sets `color` on the same line and a badge drawn in nothing but its outline *is* its ink; and
`.c-axis`, which is an SVG **text** colour, not a stroke.

**A token that had been lying about itself** fell out of this. `--bg-raised-solid` — the opaque
flattening a sticky table head needs, since rows scroll under it — was still `#1d1d1f`, left from
when a surface really was that grey. Four percent white on `#08090a` is `rgb(18,19,20)`. Its own
comment claimed to be the overlay's flattening and was wrong by the entire size of the lift, which
with the fill on painted `/compare`'s sticky head **11 sRGB values lighter than its own figure** — a
pale plate the width of the table. It is computed with `color-mix` now.

**The result:** contrast at zero failures across 12,858 runs, the fill's own cost one pair at 4.66:1
while removing two tighter ones, and a figure that reads as a plane with a lit top rim rather than
an outline you have to hunt for. **Raised, not merely outlined.**

One imperfection worth keeping in view: an opaque sticky head cannot carry the page glow, so where a
figure is brightly lit its head is about one value flatter than the fill around it. Unfixable
without making it translucent, which rows scrolling under it forbid.

### A link is ink too

The same shape once more, found by `--worst`. `--mark` is the site's blue and it is *both* a link's
colour and the colour of a measured quantity — a marked bar, a flagged row. On a filled `Surface`
under the glow it measured **4.50:1 against a 4.5 floor**: passing with nothing left, on three
routes, and named as the next thing any further lightening would break. `--link-ink` now splits it,
and steps up to `--mark-hover` on a lifted surface the way `--fg-subtle` does. The site's tightest
pair went 4.50 → 4.60.

### Two bugs the rim exposed

- The rim was invisible across the top of every standing table: the sticky `thead th` is
  `z-index: 1` and paints opaque `--dt-surface` full width, directly over the brightest part of the
  mask. The rim takes `z-index: 2`.
- A figure stretched beside a taller one became a panel with 120px of nothing under its caption, so
  `.chart__caption` takes `margin-block-start: auto` — a no-op for any figure that fits.
