# Apple — the design system

The brief, in the user's words: *"make it more like an apple color scheme and UI, like apple's
website."* This is a **design** reference, not a rulebook. The Apple Style Guide PDF in `~/Downloads`
is Apple's *editorial* guide and governs words, not pixels; the user has explicitly said not to
treat it as a bible. Where it offers a sensible default for copy, take it. Where following it would
make the page worse, don't.

## 1. The palette

Apple's dark scheme, using Apple's own values — not approximations of them.

| Role | Token | Value |
|---|---|---|
| page | `--bg` | `#08090a` |
| an adjacent section | `--bg-alt` | `#161617` |
| anything that holds content: card, panel, well | `--bg-raised` / `--bg-sunken` | `#1d1d1f` |
| that surface, hovered | `--bg-hover` | `#2c2c2e` |
| a rule drawn inside a surface | `--hairline` | `#424245` |
| that rule, load-bearing | `--hairline-strong` | `#6e6e73` |
| **the edge of a raised thing** | `--edge` | `rgb(255 255 255 / 0.05)` |
| body text | `--fg` | `#f5f5f7` |
| secondary text | `--fg-muted` | `#a1a1a6` |
| quietest legible text | `--fg-subtle` | `#8e8e93` |
| **blue, fills a control** | `--accent` | `#0071e3` (hover `#0066cc`, see `tokens.css`) |
| **blue, legible as text on dark** | `--mark` | `#2997ff` (hover `#50aaff`) |

**Blue is the only colour on the page.** There is no second accent. Direction signals (`--up`
`#30d158`, `--down` `#ff453a`) are Apple's system green and red and are never the only thing saying
which way a number moved — there is always an arrow and a sign too.

**One contrast constraint to remember:** `--fg-subtle` is 6.11:1 on the page, 5.55:1 on
`--bg-alt`, 5.16:1 on `--bg-raised`, but only **4.27:1 on `--bg-hover`**. It must never be the
colour of text sitting on a hovered surface; use `--fg-muted` there. (Measured in Chromium against
the values `tokens.css` ships, not computed from the table above; the figures this paragraph
carried before were taken when `--bg` was still `#000`. The depth layer does not move any of them —
a shadow falls outside the box that casts it and only darkens the ground beneath, and no text sits
on a border.)

## 2. What blue means

This is the rule that matters most, and it changed when the palette did. Under the old scheme a
chartreuse mark meant "this is the measured quantity." Under Apple's scheme:

- **Blue means you can act on this.** Buttons, links, the thing you click.
- **A primary button is a filled blue pill** — `--accent`, white text, `--radius-pill`. No outline:
  the 1px it carries is `--edge-strong`, white at 8%, which is the lit rim of the object and not a
  line drawn around it. A secondary action is plain blue text, not an outlined box.
- **Navigation is greyscale.** Apple marks the current page with full-contrast type or a filled
  surface, never with a coloured underline.
- **In a figure, blue is the subject and everything else is grey.** One highlighted series; the
  rest in `--hairline-strong` or `--fg-subtle`. That is how Health, Stocks and Battery read.

## 3. The surface rules

1. **Space separates, not rules.** Before adding a `border`, try a gap or a lift to `--bg-raised`.
   The card grid used to be a 1px-gap grid with hairlines showing through — a print table — and is
   now spaced rounded panels.
2. **Radius belongs to the size of the box.** `--radius-xs` 6px through `--radius-xl` 28px, plus
   `--radius-pill`. A 2px radius on a large panel reads as a square with a chipped corner.
3. **Body text is 17px** (`--step-0`) at 1.5 line-height. 15px is a UI size, not a reading size.
4. **No all-caps micro labels.** At 11px they destroy the word shapes that make text scannable.
   Sentence case at 13px.
5. **Tracking is gentle.** Display type tracks in `-0.025em`, not `-0.055em`. The old values were
   poster settings and made a headline read as a logo rather than a sentence.
6. **Depth is a shadow scale and a rim of translucent white — not a background step.**

   This rule used to read *"No texture, no shadows, no gradients. On a black ground a drop shadow
   has nothing to fall on; separation comes from the lift."* **It was wrong, it is the reason the
   page read flat, and it is not to be reinstated.** Separation by background-step alone is
   precisely what makes a dark interface look like paint on a wall. Linear's ground is `#08090a` —
   the same ground as ours — and it ships three shadow tiers, a five-layer stack under every
   pressable control, and `#ffffff0d` borders. The measurements are in
   [`docs/22-the-linear-look.md`](../22-the-linear-look.md) §0 and the tokens now live in
   `app/globals.css` (`--shadow-hair` / `--shadow-raised` / `--shadow-panel` / `--shadow-pop`, and
   `--edge` / `--edge-strong` / `--edge-lit`).

   The single largest part of it is one token. **A raised thing takes `--edge`, not `--hairline`.**
   An opaque grey line reads as paint applied to a surface; a translucent white line reads as light
   catching the corner of an object. `--hairline` stays, for rules drawn *inside* a surface — a
   table's row separators are a real line, not a highlight.

   **What the old rule was right about is the ceiling, and the ceiling survives whole:** no
   texture, no gradient on a surface, no glass, no `backdrop-filter`, no glow, and nothing at a
   strength you can consciously see as an effect. Every white value stays under 10% opacity. A
   *hard* shadow on a dark ground genuinely does not work — the token this replaced was 70% black
   drawn under a black panel, which is why in the whole site it was used twice. Depth here is the
   difference between 2% and 5% white; past that it is decoration, which is the trap
   [`docs/18-anti-slop.md`](../18-anti-slop.md) already names.
7. **Components never touch a ramp stop.** Semantic tokens only, which is what lets a
   `[data-surface]` attribute repaint the whole system without any component knowing where it is.

## 4. Things that broke, and why — do not reintroduce them

Each of these was invisible in the code and only turned up in a rendered screenshot.

- **`animation-fill-mode: both` with `animation-timeline: view()` hid every share bar on the site.**
  An engine can report support through `@supports` and still never advance the timeline; the
  backwards fill then pins the element to its 0% keyframe permanently. Use `forwards`: identical
  where the timeline runs, visible where it does not.
- **The pinned funnel rendered greyed-out and valueless without JavaScript**, because its rows are
  server-rendered at the scroll transform's initial `opacity: 0.25`. Anything whose resting state is
  set by a motion value needs the `m-anim` class so the root layout's `<noscript>` rule can settle
  it, and needs to ship its final geometry as a custom property.
- **A viewport media query cannot see that a chart is in a narrow panel.** Share bars had ~59px of
  track inside a two-up dashboard grid at laptop width. The constraint is the container, so the fix
  is a container query on `.bars`.
- **A word gap written as `margin-inline-start` breaks a wrapped headline's left edge.** The first
  word of a wrapped line keeps the margin. Use a flex `column-gap`, which is not applied at a wrap.

## 5. What did not change

The substance. The corpus, the scoring, the bootstrap intervals, the separability tests and every
verification in `scripts/` are untouched by any of this. 13/13 corpus invariants hold, the Rust
engine still agrees with TypeScript bit-for-bit, 104/104 tests pass. Appearance is a presentation
decision; the numbers and the uncertainty they carry are the product.
