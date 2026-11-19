# POLISH — owner review, 2026-09-20. Binding. Overrides §8 and §14 where they disagree.

Owner verdict on the Wave-4 build, with screenshots:
- *"light mode does not exist"*
- *"slop text like this is still here which is meaningless"* — `FIG. 1 One dot, one decision` / `SETTLED N=7,766 · 6 BRANDS × 5 ASSISTANTS`
- *"a lot of the UI is very unpolished, beyond rough, in critical condition, it feels as though it
  was just placed there haphazardly"*
- *"drop down looks ass"*
- *"Again how many times do I have to say get rid of slop text like `Pilot 0.4 · RUN-2026-09-18-A ·
  Sep 18, 2026 · Running shoes, United States`"* — **asked three times. Delete it.**
- *"still a long ways off from these websites"* — isomorphiclabs.com, lila.ai

## P0. The measured diagnosis

Taken from the rendered page at 1440×1000, not from opinion:

| defect | measured now | target |
|---|---|---|
| left page margin | **~15px** (headline at x=15; Decision Field at x=0) | **96px** at ≥1280, 64px at ≥768, 24px below |
| content max-width | none — full bleed | **1280px**, centred, with the gutters above |
| distinct mono "readout" strings on `/` | **11** | **≤2** |
| type sizes >32px on `/` | **1** (the headline) | **≥3** |
| vertical gaps between sections | arbitrary (168px, 40px, 96px, 210px) | one scale: **160 / 96 / 48** |
| hero headline | 72px, **weight 450** | **56-64px at weight 200-300** (see below) |
| text nodes on `/` | far more | **~65** (Isomorphic's whole page) |

**Nothing is centred, nothing is aligned to a container, so nothing looks placed.** That is the
"haphazard" the owner is describing, and it is one fix: a real container.

### The weight finding — measured live on both reference sites, and it corrects our assumption

| | isomorphiclabs.com | lila.ai | CHOSEN now |
|---|---|---|---|
| `h1` | **56px, weight 200**, 3 words | 64px, weight 400, 3 words | 72px, **weight 450** |
| leftmost text | **100px** | 72px | **~15px** |
| text nodes on the page | **65** | 160 | far more |
| distinct font sizes | 7 (56/48/28/20/16/14/12) | 8 | 2 used in practice |

**Their heroes are SMALLER than ours and read better.** The refinement is not size, it is
**weight 200-300 with 100px of air around it**. Do NOT chase 96px. Set the hero at
**56-64px, weight 200-300**, tracking -0.02em, and give it the gutter.

This also means the `--font-weight-medium: 510` "every heading on the site" rule from §3 is wrong
for display sizes. Add a display weight of **250** and use it for anything ≥40px. Inter's variable
axis goes to 100, so this costs nothing.

## P1. DELETE (not shrink — delete)

1. **The dateline strip** — `PILOT 0.4 · RUN-2026-09-18-A · SEP 18, 2026 · RUNNING SHOES, UNITED
   STATES`. Remove the component and every mount. The method version and run id belong on
   `/methodology` and in the API envelope, nowhere else. **Third request. Delete the file.**
2. **`One dot, one decision`** and **`SETTLING… 7,397 / 7,766`** — a caption explaining that a dot
   chart has dots. The figure is self-evident.
3. **`N_EFF 7,766 · A COUNT, NOT AN ESTIMATE`** under the field.
4. **The bottom status bar** — `N_EFF 821 | STABILITY 72.8% | GATES: HOLD | AS OF SEP 18, 2026`.
   Those four numbers are already in the hero readout. Delete the bar.
5. **`EXAMPLE DATA` chip in the masthead.** Keep exactly one disclosure, in the footer.
6. Every `FIG. n` label where the page has fewer than three figures. Numbering exists for citation;
   a page with one figure does not need it.

**Keep**: every uncertainty statement (`±2.7`), every `n`, the hatched NOT MEASURED bar. The budget
never cuts those. The cut is *labels about the data*, not *the data's own error terms*.

## P2. Light mode is broken, not missing

`data-theme="light"` currently produces: light masthead, dark body, dark-on-dark headline, a white
panel floating in it. Unusable. Root cause: `app/styles/*` has no `[data-theme="light"]` block at
all and still wins for anything the new tokens do not re-declare.

Fix: after T22 deletes the legacy sheets, **audit every surface in light mode**. The `--color-paper-*`
ramp already exists in `@theme` with computed ratios. Light must be a real edition:
paper-000 ground, paper-900 ink, signal-800 accent (7.63:1 on paper), and **no dark-mode shadow
recipes** — light elevation is a hairline plus a tint, never a glow.
Verify all 30 routes in light at 1440 and 390.

## P3. The dropdown, and every overlay

Current: a grey filled rounded rect, ~16px radius, one weak separator, no elevation language.
Reads as a default.

- radius **8px**, not 16
- background `--surface-panel`, **plus a 1px `--rule` border**, plus `--shadow-pop` — the
  ring+shadow recipe, never a flat fill
- item height **32px**, padding-inline **10px**, radius **4px** on the hover tint
- the section rule is `--rule-faint`, full-bleed to the panel edge, with **8px** above and below
- right-aligned numerals in `num tabular-nums`, `--fg-caption`
- entrance: 120ms, opacity + 4px rise, `--ease-out`. No scale, no bounce.
- Same recipe for the command palette, tooltips, popovers and the mobile sheet. One overlay
  language, not five.

## P4. The Decision Field must become beautiful

It is the page's dominant visual and it currently renders as muddy multicolour static — five hues
at similar lightness interleaved per column average out to grey-brown noise.

- **One column per brand, one hue per column** — the brand's rank position in the signal ramp, not
  five platform hues mixed inside every column. Platform colour moves to an opt-in overlay.
- Dot **2px on a 4px pitch**, ~50% coverage, so the column reads as a texture rather than a fill.
- Additive compositing, a soft `--lux` falloff down each column.
- The leader's column in `--color-signal-400`; the rest step down the neutral ramp. That restates
  the whole product thesis — *this is who is chosen* — in one image.
- Height **420px** (§14.3), full-bleed inside the container, not to the viewport edge.

## P5. Rhythm and alignment

- One container: `mx-auto max-w-[1280px] px-24` (96px) at `lg`, `px-16` at `md`, `px-6` below.
- Section spacing: **160px** between major sections, **96px** inside, **48px** between a figure and
  its caption. Nothing else.
- Baseline-align the hero headline and the readout panel's first row.
- The readout panel: **hairline outline, no fill** (the Isomorphic move), 8px radius.
- Table: right-align every numeric column, one `--rule-faint` under the header only, and give the
  sparkline column a fixed 96px so it stops clipping.

## P6. What "as good as those sites" actually requires

Isomorphic = 391 words, three-word hero at ~96px thin, hairline boxes on a pale gradient, one huge
image, enormous whitespace. Lila = a full-bleed image, a floating nav, one button.

Both win by **removing almost everything and making one thing large and beautiful.** Our equivalent
of their hero image is the Decision Field (P4). Everything else on `/` should get quieter, larger
and further apart. When in doubt on this pass: **delete it, or double its size and its margins.**
