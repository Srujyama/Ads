# The depth pass — what is still wrong

Written after the pass, by looking. This is **not** a summary of what was done; `docs/22` records
that. This is the list a designer would still object to, with the measurement beside each one, so
the next person starts from evidence rather than from a fresh opinion.

## Where it actually got to

| | before | after |
|---|---|---|
| Objects painting the same colour as their ground (`depth.mjs`) | 66 | **2** |
| Contrast failures (`contrast.mjs`, composited, incl. hover) | 26 pairs / 50 elements | **0** across 12,858 runs |
| Tightest pair that ships | 4.50:1 (0.00 of margin) | **4.60:1** |
| Route audit | 28/28 at two widths | **30/30** at four |
| Site height at 390, 30 routes | — | **−12,142px** |

The three tools that did not exist at the start — `contrast.mjs`, `depth.mjs`, and the `words`/`mono`
sections of `semantics.mjs` — found every one of the defects listed below. None of them were visible
to `tsc`, `eslint` or `next build`, all of which were green throughout.

---

## Still wrong, in the order I would fix them

### 1. `/reports/2026-w38` is 17.6 screens on a phone
10.96 at 1440, **17.57 at 390**, 2,124 words. The longest page on the site by half again. It is an
edition write-up and it is *meant* to be a document, but seventeen screens is a scroll nobody
finishes, and this is the page a journalist would be sent. The standings table, the movement called,
the ties, the instrument rates and the limitations are five separate readings stacked vertically;
at least two of them are candidates for the side-by-side treatment `.stand` uses on the dashboard.

### 2. `/platforms/chatgpt` is 14.6 screens on a phone
8.87 / **14.56**. Roughly 4,400px of it is three `RecordCard`s — one pick, one no-answer, one bad
pick. The page comment defends showing all three, and the argument is good; the execution is three
full-height cards in a column. A tabbed or stacked-with-one-expanded treatment would keep the
argument and lose two screens.

### 3. One object per screen, where Linear has several
The pages now have objects, and mostly **one at a time**: a headline band, then a figure, then a
band, then a figure. Linear's pages carry two or three objects per viewport at different sizes, which
is what produces rhythm rather than alternation. This is the largest remaining *visual* gap and it is
a layout problem, not a material one — the material is now right.

### 4. The brand page hero has a short left and a tall right
On `/brands/asics` the lead is one line ("Structured support and durability at mid-market prices.")
beside a 210px reading panel, so roughly 110px of the left column is empty. `/index` solved the same
shape by docking its panel to the lead's last line; the brand page did not.

### 5. Bar labels still clip at three widths
- **390:** 19 labels, all inside `.term` (the dashboard). Stacking them there was measured at
  **+960px on `/dashboard/lab`** to fix zero labels, so it was correctly rejected.
- **1024:** 12 labels on the 25.6rem two-up figures (`/brands/[slug]`, `/compare/[pair]`,
  `/methodology`).
- **500–544:** 40 labels, because the 34rem media query forces an 80px label column onto 27–30rem
  figures.

All three want the same fix and it is **not** a width: `ShareBar` should measure its longest label
and publish `--bar-label-fit`, exactly as it already publishes `--bar-value-fit`. A container
threshold cannot express it — `/platforms` at 1440 and `/dashboard` at 430 have figures of identical
width and opposite answers.

### 6. A sticky table head cannot carry the page glow
Where a figure is brightly lit, its head sits about **one sRGB value flatter** than the fill around
it. It is opaque because rows scroll under it, and translucency there is what
`base.css` measured as unworkable. Genuinely unfixable as built; recorded so nobody re-discovers it.

### 7. The masthead covers 8% of the page glow, on twenty routes
`depth.mjs` reports it and the report is true. The bar has to be opaque — content scrolls under it,
and body copy is legible through a **97%** fill, measured. It now paints the same light on its own
face, so the glow crosses it: inside the bar `12,25,38` against `11,25,37` five pixels above. The
finding stays because the overlap is real; the answer is in `chrome.css` and in the tool's own note.

### 8. Two flat objects on `/`, both argued
The brand-lookup `<form>` (its input's 2px underline **is** its edge — boxing it makes the underline
read as a divider inside a widget) and `figure.hero__figure` (a full-bleed dot plot that bleeds on
purpose; boxing it pushes the caption from 891px to 998px, past a fold `motion.css` budgets for in
its own words). Both alternatives were built and screenshotted before being rejected.

### 9. Smaller things
- `/index`'s category chips wrap 4 + 1, leaving an orphan.
- `.c-axis` in `data.css` has no consumer anywhere in the repo.
- `RecordCard.tsx`'s `{!compact && …}` branch never renders: both call sites pass `compact`.

---

## Two lessons worth more than the fixes

**Every tool was optimistic before it was right, and always the same way.** Three separate blind
spots in `contrast.mjs`, each a layer it could not see, each making the ground read *darker* than it
is and the number come back *better* than the truth: `Surface`'s `[data-part]` children
(`pointer-events: none`, so the hit test skipped them), filling `::before`/`::after` pseudo-elements,
and mask alpha. The first hid **24 real failures** that four agents shipped believing contrast was
clean. `depth.mjs` had the same blind spot for `Surface` and reported six *false* flats.

A measuring tool that is wrong in the flattering direction is worse than no tool, because it
converts "we did not check" into "we checked and it was fine".

**Two of the three checks that already existed contradicted themselves.** `depth.mjs` skipped
`backdrop-filter` as a legitimate separator in one check and failed it as a blur in another.
`tokens.css`'s header asserted a tightest pair that had already been false before anyone touched it.
`--bg-raised-solid` described itself as "the opaque flattening" of a surface while being wrong by
the entire size of the lift. **A comment carrying a stale measurement is not neutral — the next
person budgets against it**, and that is exactly how a 4.42:1 pair shipped recorded as 4.85:1.
