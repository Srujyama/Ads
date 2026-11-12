# CHOSEN — DESIGN SYSTEM

**Status: this is the contract.** It is the single source of truth for the full UI rebuild.
Everything below is decided. An implementer should not need to make a design decision; where a
choice was genuinely open it is resolved here and the losing option is named in §12 so nobody
re-litigates it in a PR.

- **Direction:** `INSTRUMENT` (judge panel, 3–0), with 12 substantive grafts from `SIGNAL` and
  `EDITORIAL` folded in.
- **Repo:** this repository (it lived at `Randomprojects/ads` when this was written; now `ventures/ads`)
- **Verified against:** `next@16.3.3`, `react@19.2.0`, `tailwindcss@4.3.3`, `@tailwindcss/postcss@4.3.3`
  as actually installed in `node_modules` on 2026-09-19.
- **Inviolable:** the keep-list in `audit-current.md` §9 and `inventory.md` §7. 30 routes at their
  current URLs, `lib/` untouched, the Rust engine untouched, 1,768 lines of tests still green,
  `npm run verify` green at every step.

---

## 0. THE THESIS, AND WHAT CHANGED FROM THE WINNING DIRECTION

CHOSEN is a **measuring instrument that publishes its readings**. The interface is the housing
around the instrument — a bezel, a readout, a ruler, a status line — not a landing page with a table
underneath. One claim carries the product (*being named is not being chosen*) and one discipline
(*every number ships with its uncertainty*), so **confidence is the primary visual variable**:
the accent hue means *chosen / called / separable / measured*; a hatch means *the instrument cannot
see this*; nothing else on the page gets a colour.

Twelve things changed from the direction document, and they are not cosmetic:

| # | Change | From | Why it matters |
|---|---|---|---|
| 1 | **Captions are promoted, not demoted.** A new `--fg-caption` tier sits *above* secondary body (12.93:1 vs 8.74:1). The `±1.4 PTS · N_EFF 764` line is never the faintest thing on screen. | EDITORIAL §4.2 | The audit measured "every annotation is the same size and the same grey as every other annotation". INSTRUMENT set every caption at its dimmest ink, which contradicts its own thesis. |
| 2 | **Numbered figures + a per-page figure register**, pure CSS counters, zero JS. | EDITORIAL §5.7 | `/brands/[slug]` carries six figures and numbers none. This is the cheapest thing that makes 30 routes read as a publication of record. |
| 3 | **The tie brace is the homepage's first impression**, not a table refinement. Three visible braces on the standings. | EDITORIAL §5.3 | Same component, better instinct. |
| 4 | **Underline-as-bar in table value columns**, composed with the measurement gutter. | EDITORIAL §5.8 | Gutter encodes *rank*; underline encodes *magnitude*, where the eye already is. |
| 5 | **A real `@media print` pass**, and light is a real edition. | EDITORIAL §10 | The product ships an embeddable badge with a verification URL and an expiry. It already implies citation. |
| 6 | **Newsreader survives with exactly one job** — the display numeral ≥40px, weight 300, tabular — shipped as a **digits-only subset** so the serif physically cannot set a letter. | SIGNAL §2.2 | INSTRUMENT's own Risk 1 and Risk 4. Near-black + Inter 510 + mono caps + one green is the most-trodden ground in dev-tool design. |
| 7 | **`--lux`: one declared light position per page**, `@property` with `inherits: true`, replacing INSTRUMENT's per-card hard-coded corner. Eight hand-stepped falloff stops. | SIGNAL §3.1 | Four cards each lighting their own top-left is physically incoherent. Identical cost, strictly better craft. |
| 8 | **The field residue strip** — a 2px slice of the Decision Field under the header on every route, in that route's own data and colours. | SIGNAL §3.2 | The single highest-value graft. It is what makes 30 routes feel like one instrument. |
| 9 | **The five platform hues are re-spaced in oklch** to ΔL ≥ 0.10 and Δh ≥ 40° pairwise, and the rule is **enforced in `tools/contrast.mjs`**, not asserted. | SIGNAL §2.1 | Gemini/Perplexity were 16° apart at ΔL 0.05. That is *why* the hero read as undifferentiated noise. Correctness fix, not taste. |
| 10 | **A four-rung type lint** and a **client-JS budget** (≤45 KB gz on `/`, ≤18 KB on every other public route) enforced in `tools/audit.mjs`. | SIGNAL §2.2, §9.5 | A ramp is not a hierarchy until something enforces the page climbs it. A budget nobody measures regresses silently. |
| 11 | **Density is one attribute**, `[data-density]`, not three hand-specified row heights. | SIGNAL §5 | Less to keep in sync, and it becomes a real user control. |
| 12 | **One rail geometry** — the public marginalia column and the dashboard nav column are the same 232px in the same place. | EDITORIAL §5.1 | The eye never re-learns the page crossing `/` → `/dashboard`. |

Plus, smaller but mandatory: `svh` everywhere, `--shadow-punch`, `plus-lighter` tie overlap behind
`@supports` in the two figures where ties are *plotted*, `prefers-contrast: more` as a real block,
`<ViewTransition>` for the index-row → brand-hero morph, the capped heat ramp with a baseline-bar
remainder, prose craft on the ten long-form routes, a low-resolution hatch variant, decimal-position
alignment, and the Tailwind `@utility` nesting fix.

### 0.1 What this system refuses

Centred hero columns · serif-italic accent words in headlines (the repo has **50** of them today) ·
gradient blobs · glassmorphism as decoration · a hue on any resting border · pill buttons ·
drop shadows in dark mode · a "features grid" · entrance animations longer than 520ms · blur on
anything containing a digit at rest · scroll-jacking · `transition-all` · a composite quality score ·
any pixel that does not encode something.

---

## 1. STACK DECISION

### 1.1 The one-line finding

`postcss.config.mjs` already loads `@tailwindcss/postcss`, and `app/globals.css` **never imports
Tailwind** — it imports 7,619 lines of hand-authored CSS instead. Tailwind v4.3.3 has been installed
and unused. Step one is one line.

### 1.2 Install

```bash
# ── ADD ──────────────────────────────────────────────────────────────────────
npm i @visx/scale@4.0.0 @visx/shape@4.0.0 @visx/group@4.0.0 @visx/axis@4.0.0 \
      @visx/curve@4.0.0 @visx/text@4.0.0 @visx/pattern@4.0.0 @visx/tooltip@4.0.0 \
      @visx/event@4.0.0 \
      @number-flow/react@0.6.2 \
      next-themes@0.4.6 \
      @radix-ui/react-navigation-menu@1.2.22 \
      @radix-ui/react-separator@1.1.15 \
      @radix-ui/react-hover-card@1.1.23 \
      @tanstack/react-table@9.2.4

npm i -D @tailwindcss/typography@0.5.20

# ── REMOVE ───────────────────────────────────────────────────────────────────
npm rm recharts lenis \
       @fontsource-variable/inter @fontsource-variable/instrument-sans \
       @fontsource-variable/jetbrains-mono @fontsource-variable/newsreader
```

> Run the **remove** line last. `@fontsource-variable/newsreader` is the source of the digits subset
> in §3.2 — copy the `.woff2` out of `node_modules` **before** uninstalling, or re-add it
> temporarily when you build the subset.

Every version above was checked against the npm registry on 2026-09-19 and is the current published
version. `@radix-ui/react-visually-hidden@1.2.11` is **already installed at the right version** —
the direction document's `1.2.3` pin was stale; do not downgrade it.

### 1.3 What each package replaces

| Package | Replaces | Lines deleted |
|---|---|---|
| `tailwindcss` + `@tailwindcss/postcss` 4.3.3 | `app/styles/tokens.css` (807), `base.css` (911), and ~615 bespoke class names | ~1,700 + the class inventory |
| `tw-animate-css` 1.4.0 *(installed)* | hand-written enter/exit for Radix `data-state` | — |
| `@radix-ui/react-navigation-menu` 1.2.22 | `components/chrome/NavMenu.tsx` (270), `chrome.css:56-142` | ~400 |
| `@radix-ui/react-dialog` + `vaul` *(installed)* | `components/chrome/MobileNav.tsx` (109), `chrome.css:820-934` | ~200 |
| `cmdk` 1.1.1 *(installed)* | `components/BrandSearch.tsx` (254) — hand-rolled combobox ARIA that `tools/ux.mjs` already failed once | ~254 |
| `@radix-ui/react-*` (10 installed) + `cva` + `cn()` | `components/layout/Surface.tsx` (205) and its 15 five-element call sites; the nine competing card treatments | ~500 |
| `@visx/*` 4.0.0 | the hand-rolled `x()`/`y()` projection in all 12 charts, `ShareBar.tsx:84-91`'s character-counting text-metrics engine, `IntervalSeries.tsx:53-66`'s HTML-over-stretched-SVG hack | ~300 of 829 |
| `@tanstack/react-table` 9.2.4 | column pinning/sizing on the two ledger routes only | — |
| `next-themes` 0.4.6 | nothing — it is new capability (a real light edition, flash-free) | — |
| `@tailwindcss/typography` 0.5.20 | `editorial.css`'s article body rules, **scoped to `/research` article bodies only** | ~150 |
| `@number-flow/react` 0.6.2 | nothing — 4 numerals on `/` only | — |

### 1.4 What is removed, and why

| Package | Why |
|---|---|
| `recharts` 3.10.1 | Client-only: `"use client"` at every entry, `ResponsiveContainer` measures the DOM, so every chart becomes a client component with a hydration flash. That regresses **the one genuinely good thing about the current charts** — they are RSC, zero JS, with `<title>`/`<desc>` and real `<table>` fallbacks. It also cannot natively express a confidence *band* on a bar or a `null` funnel stage, which are the two shapes this product needs most. visx gives the maths without taking the SVG. |
| `lenis` 1.3.26 | Smooth-scroll interpolation on a measurement tool is wrong, it is ~9 KB gz against a 45 KB budget, and `app/layout.tsx` already removed it once with a correct rationale in its own comment. Linear does smooth scroll in one line of CSS applied after hydration; Profound uses native scrolling. See §5.6. |
| 4 × `@fontsource-variable/*` | Dead since `app/fonts.ts` moved to `next/font/local`. |

### 1.5 Tailwind v4 wiring for Next 16 — exact

**There is no `tailwind.config.js` and there must never be one.** v4 configures in CSS.

`postcss.config.mjs` — **already correct, do not touch**:

```js
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}
```

`app/globals.css` — the first four lines become:

```css
@import "tailwindcss";
@import "tw-animate-css";
@plugin "@tailwindcss/typography";
@custom-variant light (&:where([data-theme="light"], [data-theme="light"] *));
```

`app/layout.tsx` — `next-themes` on `[data-theme]`, dark default, no flash:

```tsx
import { ThemeProvider } from "next-themes";

<html lang="en" className={fontVariables} suppressHydrationWarning>
  <body>
    <ThemeProvider attribute="data-theme" defaultTheme="dark" enableSystem={false}
                   disableTransitionOnChange>
      {children}
    </ThemeProvider>
  </body>
</html>
```

`enableSystem={false}` is deliberate: dark is the instrument's resting state and light is an
*edition*, not a preference echo. The toggle is explicit (§6.4). `suppressHydrationWarning` on
`<html>` is required by `next-themes` and by nothing else.

### 1.6 Compatibility flags — read these before starting

1. **`@utility` cannot be nested.** Verified in the installed compiler:
   `node_modules/tailwindcss/dist/lib.mjs` throws ``"`@utility` cannot be nested."`` The direction
   document nests `@utility scroll-aware-y` inside `@supports` and `@utility interactive` inside
   `@media (prefers-reduced-motion: reduce)`. **Both are compile errors.** The condition goes
   *inside* the utility body. Same restriction applies to `@plugin`, `@config`, `@source` and
   `@custom-variant`. Every recipe in §4 and §5 below is already written the correct way.
2. **Turbopack is the default builder in Next 16.** `"dev": "next dev --turbopack"` in
   `package.json` is now redundant; harmless, but drop the flag while you are in there. The root
   `postcss.config.mjs` is found by default — `experimental.turbopackLocalPostcssConfig` is **not**
   needed and must not be set.
3. **`<ViewTransition>` needs no configuration in the Next 16 App Router.** Confirmed at
   `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`: *"View transitions work in
   the App Router with no configuration… You do not need to install `react@canary` yourself."*
   Import it as `import { ViewTransition } from "react"`. Without browser support the app works
   normally and simply does not animate.
4. **visx 4.0.0 under RSC is asserted, not proven here.** `@visx/scale`, `shape`, `group`, `axis`,
   `text`, `pattern` and `curve` are pure-render with no hooks, so they should serialise fine.
   **T6 must smoke-test this before T7–T9 begin.** Fallback if it fails: `d3-scale@4.0.2` +
   `d3-shape@3.2.0` directly, hand-authoring the `<path>`s — still a ~300-line deletion.
   `@visx/tooltip` and `@visx/event` are client-only by design and live only inside `<ChartHover>`.
5. **`@number-flow/react` 0.6.2 is pre-1.0** and ships a custom element with declarative shadow DOM
   inside React 19. Wrap it in exactly one file (`components/instrument/Numeral.tsx`) so replacing
   it is a one-file change. Cap: **4 instances, on `/` only.**
6. **`@tanstack/react-table` 9.x is the v9 line** (`@tanstack/react-table@9.2.4` is current). It is
   used on `/dashboard/decisions` and `/decisions` only, inside a `next/dynamic` client island, and
   is outside the public JS budget because `/dashboard/*` has its own (§10.4).
7. **Browser baseline** — Tailwind v4 requires Safari 16.4+ / Chrome 111+ / Firefox 128+, which is
   also the floor for `oklch()`, `color-mix()`, `@property` and native nesting. That is the stated
   baseline. `animation-timeline`, `mix-blend-mode: plus-lighter` and `text-box` sit *above* it and
   are **always** wrapped in `@supports` with a designed static fallback.

### 1.7 Deleted files

All eight files in `app/styles/` — **7,619 lines** — replaced by:

```
app/globals.css     ~420 lines   @import + 3 token layers + @layer base + 11 @utility + 6 @keyframes
app/print.css        ~90 lines   the @media print edition (§4.11) — the one genuine second file
```

Nothing else. A page file that reaches for a one-off style has found a missing primitive.

---

## 2. TOKENS

Every hex and every contrast ratio below was **computed**, not estimated — oklch → linear sRGB →
clamped sRGB → WCAG relative luminance. oklch is canonical; the hex is a comment.

### 2.1 Three layers, and only one of them is public

```
LAYER 1  primitives   @theme          --color-ink-*, --color-signal-*   ← no component ever names these
LAYER 2  semantics    :root           --surface-panel, --fg-caption     ← re-pointed per [data-theme]
LAYER 3  utilities    @theme inline   --color-panel: var(--surface-panel)  ← what components type
```

Layer 3 is the whole trick: `@theme inline` exposes the *semantic* names as Tailwind utilities
without baking their values, so `bg-panel text-fg border-rule` re-themes from one attribute and
**no component ever writes a `dark:` variant.** Linear does exactly this: `[data-theme]` on `<html>`
and zero `prefers-color-scheme` rules in a 340 KB bundle.

**Layer-crossing rules:**
- A component that writes `text-ink-700` instead of `text-fg-secondary` is a review failure.
- Platform hues are **deliberately not exposed as Tailwind utilities.** They exist only as
  `--pf-*` custom properties, read through `PLATFORM_VAR` in `lib/format.ts` — which already emits
  `var(--pf-chatgpt)` and therefore **needs no change at all.** With no `bg-pf-*` utility to reach
  for, "platform hue never touches a surface" is enforced by construction rather than by review.

### 2.2 `app/globals.css` — LAYER 1, primitives

```css
@import "tailwindcss";
@import "tw-animate-css";
@plugin "@tailwindcss/typography";
@custom-variant light (&:where([data-theme="light"], [data-theme="light"] *));

@theme {
  /* ══ NEUTRALS ════════════════════════════════════════════════════════════
     One hue (258, cool blue-violet) at near-zero chroma. The +blue bias is the
     single thing that stops a dark UI reading as grey divs.
     Contrast columns: vs ink-000 (page) / vs ink-100 (panel).                */
  --color-ink-000: oklch(0.1450 0.0040 258);  /* #090a0c   —     1.11  page floor   */
  --color-ink-050: oklch(0.1780 0.0050 258);  /* #101113  1.05   1.06  band         */
  --color-ink-100: oklch(0.2060 0.0055 258);  /* #16171a  1.11   —     panel        */
  --color-ink-150: oklch(0.2340 0.0060 258);  /* #1c1e21  1.18   1.07  card         */
  --color-ink-200: oklch(0.2620 0.0065 258);  /* #232528  1.28   1.16  hover        */
  --color-ink-300: oklch(0.3200 0.0075 258);  /* #303337  1.56   1.41  strong rule  */
  --color-ink-400: oklch(0.4200 0.0090 258);  /* #4a4d52  2.34   2.11  disabled ink */
  --color-ink-500: oklch(0.5450 0.0100 258);  /* #6d7076  4.00   3.61  GRAPHIC ONLY */
  --color-ink-600: oklch(0.6450 0.0095 258);  /* #8a8e94  6.00   5.42  faint ink    */
  --color-ink-700: oklch(0.7450 0.0080 258);  /* #a9adb1  8.74   7.89  secondary    */
  --color-ink-800: oklch(0.8600 0.0050 258);  /* #cfd1d4 12.93  11.68  CAPTION      */
  --color-ink-900: oklch(0.9650 0.0025 258);  /* #f2f3f5 17.88  16.15  primary      */

  /* Light edition, same hue, mirrored. vs paper-000 / vs paper-100.          */
  --color-paper-000: oklch(0.9950 0.0010 258); /* #fdfdfe   —     1.09 */
  --color-paper-050: oklch(0.9800 0.0020 258); /* #f8f8fa  1.04   1.05 */
  --color-paper-100: oklch(0.9640 0.0030 258); /* #f2f3f5  1.09   —    */
  --color-paper-150: oklch(0.9460 0.0035 258); /* #ecedef  1.15   1.05 */
  --color-paper-200: oklch(0.9250 0.0040 258); /* #e4e6e9  1.23   1.12 */
  --color-paper-300: oklch(0.8800 0.0050 258); /* #d5d8db  1.41   1.29 */
  --color-paper-400: oklch(0.7600 0.0070 258); /* #aeb1b6  2.12   1.93 */
  --color-paper-500: oklch(0.6200 0.0090 258); /* #83868c  3.59   3.28  GRAPHIC ONLY */
  --color-paper-600: oklch(0.5200 0.0100 258); /* #65696f  5.43   4.96  faint ink  */
  --color-paper-700: oklch(0.4200 0.0100 258); /* #4a4d53  8.34   7.62  secondary  */
  --color-paper-800: oklch(0.3000 0.0080 258); /* #2b2e32 13.44  12.28  CAPTION    */
  --color-paper-900: oklch(0.1900 0.0060 258); /* #121417 18.20  16.63  primary    */

  /* ══ SIGNAL ══════════════════════════════════════════════════════════════
     The one hue. Means: chosen · called · separable · measured · live ·
     selected · focused. Hue 150 clears every platform hue by ≥43°.           */
  --color-signal-100: oklch(0.9550 0.045 150);  /* #dcf9e1  17.63 on page */
  --color-signal-200: oklch(0.9200 0.085 150);  /* #bdf5c7  16.09 */
  --color-signal-300: oklch(0.8800 0.150 150);  /* #89f3a2  14.53 */
  --color-signal-400: oklch(0.8650 0.195 150);  /* #5ef58b  14.07  ← dark accent */
  --color-signal-500: oklch(0.7900 0.190 150);  /* #45db75  10.98 */
  --color-signal-600: oklch(0.7000 0.165 150);  /* #3dba64   7.92  ← resting chrome accent */
  --color-signal-700: oklch(0.5900 0.140 150);  /* #2e944e   5.12 dark / 3.81 paper */
  --color-signal-800: oklch(0.4300 0.100 150);  /* #1c5f31   7.63 on paper ← light accent */
  --color-signal-900: oklch(0.3000 0.065 150);  /* #11371b  13.11 on paper */
  --color-signal-950: oklch(0.2250 0.045 150);  /* #0a2110  16.65 on paper */

  /* ══ FLAG ════════════════════════════════════════════════════════════════
     The instrument caught a FAILURE: invalid pick, breached constraint,
     failed publication gate, contradicted evidence claim. NOT "down".        */
  --color-flag-300: oklch(0.820 0.095 27);  /* #fcada3  10.94 on page */
  --color-flag-400: oklch(0.740 0.150 27);  /* #fb8276   8.06 on page ← dark flag */
  --color-flag-500: oklch(0.660 0.190 27);  /* #f0574e   5.83 */
  --color-flag-600: oklch(0.580 0.190 27);  /* #d33b36   4.64 on paper ← light flag */

  /* ══ THE FIVE ASSISTANTS ═════════════════════════════════════════════════
     RE-SPACED. Every pair clears ΔL ≥ 0.10 AND Δh ≥ 40°, and every hue clears
     signal-150 by ≥43°, so the series separate in greyscale, at 3% area and
     under every common CVD — because LIGHTNESS does the work and hue only
     confirms it. Hue movement from today's palette is in the comment; the
     ordinal (perplexity > claude > chatgpt > gemini > copilot) is exactly
     today's, so the vocabulary is preserved and only the spacing changes.
     Verified: 0 pairwise violations. Enforced by tools/contrast.mjs.         */
  --color-pf-copilot-dk:    oklch(0.5600 0.2200 313);  /* #a03ccd  3.78 page · 3.42 panel · h +0.6  */
  --color-pf-gemini-dk:     oklch(0.6600 0.1810 273);  /* #7085ff  6.11 page · 5.52 panel · h +21.2 */
  --color-pf-chatgpt-dk:    oklch(0.7600 0.1300 193);  /* #02cac8  9.73 page · 8.79 panel · h −19.0 */
  --color-pf-claude-dk:     oklch(0.8600 0.1040  67);  /* #ffc486 12.71 page · 11.47 panel · h −0.2 */
  --color-pf-perplexity-dk: oklch(0.9600 0.0230 233);  /* #e3f5ff 17.70 page · 15.98 panel · h +5.3 */

  --color-pf-copilot-lt:    oklch(0.2400 0.1200 313);  /* #320046 16.91 paper · 15.45 panel */
  --color-pf-gemini-lt:     oklch(0.3400 0.2170 273);  /* #2400a5 12.82 paper · 11.72 panel */
  --color-pf-chatgpt-lt:    oklch(0.4400 0.0750 193);  /* #015f5e  7.37 paper ·  6.74 panel */
  --color-pf-claude-lt:     oklch(0.5400 0.1190  67);  /* #9c5f01  5.14 paper ·  4.70 panel */
  --color-pf-perplexity-lt: oklch(0.6400 0.1320 233);  /* #0198cf  3.23 paper ·  2.95 panel ⚠ */

  /* ══ TYPE ════════════════════════════════════════════════════════════════ */
  --font-sans:    var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-mono:    var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace;
  --font-figures: var(--font-newsreader-figures), ui-serif, Georgia, serif;

  --font-weight-normal:   400;
  --font-weight-book:     450;
  --font-weight-medium:   510;   /* every heading on the site. Never 600, never 700. */
  --font-weight-semibold: 590;
  --font-weight-bold:     680;

  /* DISPLAY ramp — Inter, weight 510. One tracking cliff at 32px, not a curve. */
  --text-d1: 4.5rem;    --text-d1--line-height: 1.00; --text-d1--letter-spacing: -0.028em;
  --text-d2: 3.5rem;    --text-d2--line-height: 1.04; --text-d2--letter-spacing: -0.026em;
  --text-d3: 2.75rem;   --text-d3--line-height: 1.08; --text-d3--letter-spacing: -0.024em;
  --text-d4: 2rem;      --text-d4--line-height: 1.14; --text-d4--letter-spacing: -0.022em;
  --text-d5: 1.5rem;    --text-d5--line-height: 1.25; --text-d5--letter-spacing: -0.016em;
  --text-d6: 1.25rem;   --text-d6--line-height: 1.30; --text-d6--letter-spacing: -0.014em;
  --text-d7: 1.0625rem; --text-d7--line-height: 1.40; --text-d7--letter-spacing: -0.012em;

  /* BODY ramp — FIXED leading grid. 26px for 17px, 24px for 15px, 20/18 below.
     This is what kills the ragged vertical rhythm that makes a dashboard look
     homemade.                                                                */
  --text-lg: 1.0625rem; --text-lg--line-height: 1.625rem; --text-lg--letter-spacing: -0.011em;
  --text-md: 0.9375rem; --text-md--line-height: 1.5rem;   --text-md--letter-spacing: -0.011em;
  --text-sm: 0.8438rem; --text-sm--line-height: 1.25rem;  --text-sm--letter-spacing: -0.009em;
  --text-xs: 0.75rem;   --text-xs--line-height: 1.125rem; --text-xs--letter-spacing: -0.006em;

  /* READOUT ramp — JetBrains Mono, uppercase, POSITIVE tracking. The machine's
     voice. Tracking widens as size falls.                                     */
  --text-rd-lg: 0.75rem;   --text-rd-lg--line-height: 1rem;
  --text-rd-lg--letter-spacing: 0.040em; --text-rd-lg--font-weight: 500;
  --text-rd:    0.6875rem; --text-rd--line-height: 0.875rem;
  --text-rd--letter-spacing: 0.065em;    --text-rd--font-weight: 500;
  --text-rd-sm: 0.625rem;  --text-rd-sm--line-height: 0.8125rem;
  --text-rd-sm--letter-spacing: 0.100em; --text-rd-sm--font-weight: 600;
  --text-rd-xs: 0.5625rem; --text-rd-xs--line-height: 0.75rem;
  --text-rd-xs--letter-spacing: 0.130em; --text-rd-xs--font-weight: 600;

  /* NUMERAL ramp — n1/n2 are NEWSREADER weight 300 tabular (the display
     reading). n3–n5 are Inter .num weight 450. A thin precise numeral reads as
     a readout; a bold one reads as a marketing stat.                          */
  --text-n1: 3.5rem;    --text-n1--line-height: 0.95; --text-n1--letter-spacing: -0.022em;
  --text-n2: 2.5rem;    --text-n2--line-height: 1.00; --text-n2--letter-spacing: -0.018em;
  --text-n3: 1.5rem;    --text-n3--line-height: 1.10; --text-n3--letter-spacing: -0.018em;
  --text-n4: 1.0625rem; --text-n4--line-height: 1.25; --text-n4--letter-spacing: -0.010em;
  --text-n5: 0.875rem;  --text-n5--line-height: 1.25rem; --text-n5--letter-spacing: -0.004em;

  /* ══ SPACE ══ 4px base. Tailwind v4 generates every step from this.         */
  --spacing: 0.25rem;

  --container-prose: 40rem;   /*  640px — ~62ch at 17px. Article measure.      */
  --container-shell: 76rem;   /* 1216px — editorial + marketing column         */
  --container-wide:  90rem;   /* 1440px — index table, dashboard, matrices     */

  /* ══ RADIUS ══ An instrument has tight corners. Nothing here is a pill.     */
  --radius-xs:   3px;  /* chips, ticks, the interval track      */
  --radius-sm:   4px;  /* inputs, table-cell highlights          */
  --radius-md:   6px;  /* buttons, selects, menu items — default */
  --radius-lg:   8px;  /* cards, panels, figures                 */
  --radius-xl:  10px;  /* dialogs, popovers, the app frame       */
  --radius-2xl: 14px;  /* the hero readout block. One use.       */

  /* ══ MOTION ══ */
  --ease-snap:  cubic-bezier(0.25, 0.46, 0.45, 0.94);  /* house. 90% of transitions */
  --ease-enter: cubic-bezier(0.16, 1.00, 0.30, 1.00);  /* expo-out. entrances       */
  --ease-sheet: cubic-bezier(0.32, 0.72, 0.00, 1.00);  /* iOS sheet. drawers, rails */
  --ease-draw:  cubic-bezier(0.65, 0.00, 0.35, 1.00);  /* chart path draw           */

  --animate-tick:   tick 1.1s step-end infinite;
  --animate-settle: settle 0.52s var(--ease-enter) both;
  --animate-fill:   cell-fill 1.6s var(--ease-snap) both;
}
```

### 2.3 LAYER 2 — semantics, and the theme switch

```css
:root, [data-theme="dark"] {
  color-scheme: dark;

  --surface-page:  var(--color-ink-000);
  --surface-band:  var(--color-ink-050);
  --surface-panel: var(--color-ink-100);
  --surface-card:  var(--color-ink-150);
  --surface-hover: var(--color-ink-200);
  --surface-veil:  oklch(1 0 0 / 0.03);              /* the +1-step overlay, §4.2 */
  --surface-scrim: oklch(0.145 0.004 258 / 0.72);

  /* TWO kinds of line, and they are different physical claims.
     rule = opaque, a division drawn INSIDE one surface (table rows, bands).
     edge = translucent white, the LIT RIM of something raised off the page.
     Collapsing them is why the current tables shout.                          */
  --rule-faint:  var(--color-ink-150);
  --rule:        var(--color-ink-200);
  --rule-strong: var(--color-ink-300);
  --edge:        oklch(1 0 0 / 0.07);
  --edge-strong: oklch(1 0 0 / 0.11);
  --edge-lit:    oklch(1 0 0 / 0.16);

  /* INK vs GRAPHIC. Same greys, two different contracts: ink owes 4.5:1,
     a series marker owes a WEIGHT in a figure that must not move.
     ── THE CAPTION INVERSION ──────────────────────────────────────────────
     --fg-caption (12.93:1) is ONE STEP STRONGER than --fg-secondary (8.74:1).
     On this product the caption is where n and the interval method live, and
     the entire editorial claim is that those are not decoration. Every figure
     caption, every <Measure> interval line, every ProvenanceBlock and the
     readout rail's own values take --fg-caption. --fg-faint is now a rare
     tier: it is for text that is DUPLICATED somewhere stronger on the page,
     and nothing else.                                                        */
  --fg:           var(--color-ink-900);   /* 17.88:1  headings, values          */
  --fg-caption:   var(--color-ink-800);   /* 12.93:1  captions, n, intervals    */
  --fg-secondary: var(--color-ink-700);   /*  8.74:1  body prose, decks         */
  --fg-faint:     var(--color-ink-600);   /*  6.00:1  duplicated labels only    */
  --fg-disabled:  var(--color-ink-400);
  --graphic:       var(--color-ink-500);  /*  4.00:1  NEVER text                */
  --graphic-faint: var(--color-ink-300);

  --accent:      var(--color-signal-400);
  --accent-fill: var(--color-signal-500);
  --accent-ink:  var(--color-ink-000);    /* text ON an accent fill: 10.98:1    */
  --accent-dim:  var(--color-signal-600); /* resting chrome accent               */
  --accent-tint: oklch(0.8650 0.195 150 / 0.10);   /* #122219 over page */
  --accent-wash: oklch(0.8650 0.195 150 / 0.055);  /* #0e1713 over page */

  --flag:      var(--color-flag-400);
  --flag-tint: oklch(0.740 0.150 27 / 0.12);

  /* The one inverted control: the primary CTA is white, not accent.
     Hue is data. Profound and Sentient both make this same decision.          */
  --invert-fill: var(--color-ink-900);
  --invert-ink:  var(--color-ink-000);

  --focus: var(--color-signal-500);

  /* The five assistants, this edition. Consumed through PLATFORM_VAR.         */
  --pf-chatgpt:    var(--color-pf-chatgpt-dk);
  --pf-gemini:     var(--color-pf-gemini-dk);
  --pf-claude:     var(--color-pf-claude-dk);
  --pf-perplexity: var(--color-pf-perplexity-dk);
  --pf-copilot:    var(--color-pf-copilot-dk);

  /* Capped heat ramp (§7.6). Step 6 is the LAST step at which --fg still
     clears 8:1 on the tinted cell; magnitude beyond it becomes a baseline bar. */
  --heat-1: oklch(0.8650 0.195 150 / 0.04);  /* #19201f · fg 14.92:1 */
  --heat-2: oklch(0.8650 0.195 150 / 0.08);  /* #1c2923 · fg 13.60:1 */
  --heat-3: oklch(0.8650 0.195 150 / 0.12);  /* #1f3228 · fg 12.24:1 */
  --heat-4: oklch(0.8650 0.195 150 / 0.17);  /* #223d2d · fg 10.67:1 */
  --heat-5: oklch(0.8650 0.195 150 / 0.21);  /* #254632 · fg  9.45:1 */
  --heat-6: oklch(0.8650 0.195 150 / 0.25);  /* #284f36 · fg  8.36:1 ← CAP */
}

[data-theme="light"] {
  color-scheme: light;

  --surface-page:  var(--color-paper-000);
  --surface-band:  var(--color-paper-050);
  --surface-panel: var(--color-paper-100);
  --surface-card:  var(--color-paper-000);
  --surface-hover: var(--color-paper-150);
  --surface-veil:  oklch(0 0 0 / 0.02);
  --surface-scrim: oklch(0.19 0.006 258 / 0.55);

  --rule-faint:  var(--color-paper-150);
  --rule:        var(--color-paper-200);
  --rule-strong: var(--color-paper-300);
  --edge:        oklch(0 0 0 / 0.07);
  --edge-strong: oklch(0 0 0 / 0.12);
  --edge-lit:    oklch(0 0 0 / 0.05);

  --fg:           var(--color-paper-900);  /* 18.20:1 */
  --fg-caption:   var(--color-paper-800);  /* 13.44:1 */
  --fg-secondary: var(--color-paper-700);  /*  8.34:1 */
  --fg-faint:     var(--color-paper-600);  /*  5.43:1 */
  --fg-disabled:  var(--color-paper-400);
  --graphic:       var(--color-paper-500);
  --graphic-faint: var(--color-paper-300);

  --accent:      var(--color-signal-800);  /* 7.63:1 on paper — the ramp flips */
  --accent-fill: var(--color-signal-800);
  --accent-ink:  var(--color-paper-000);
  --accent-dim:  var(--color-signal-700);
  --accent-tint: oklch(0.430 0.100 150 / 0.10);
  --accent-wash: oklch(0.430 0.100 150 / 0.05);
  --flag:        var(--color-flag-600);    /* 4.64:1 */
  --flag-tint:   oklch(0.580 0.190 27 / 0.10);

  --invert-fill: var(--color-paper-900);
  --invert-ink:  var(--color-paper-000);
  --focus:       var(--color-signal-700);

  --pf-chatgpt:    var(--color-pf-chatgpt-lt);
  --pf-gemini:     var(--color-pf-gemini-lt);
  --pf-claude:     var(--color-pf-claude-lt);
  --pf-perplexity: var(--color-pf-perplexity-lt);
  --pf-copilot:    var(--color-pf-copilot-lt);

  --heat-1: oklch(0.430 0.100 150 / 0.07);  /* #edf2f0 · fg 16.31:1 */
  --heat-2: oklch(0.430 0.100 150 / 0.14);  /* #dde7e1 · fg 14.58:1 */
  --heat-3: oklch(0.430 0.100 150 / 0.22);  /* #ccdad1 · fg 12.75:1 */
  --heat-4: oklch(0.430 0.100 150 / 0.30);  /* #bacec0 · fg 11.14:1 */
  --heat-5: oklch(0.430 0.100 150 / 0.37);  /* #aac3b2 · fg  9.80:1 */
  --heat-6: oklch(0.430 0.100 150 / 0.44);  /* #9ab7a4 · fg  8.51:1 ← CAP */
}
```

> **⚠ Light-theme perplexity is 2.95:1 on `--surface-panel`.** The rule that fixes it, and it is a
> real rule, not a note: **in the light edition a plot ground is always `--surface-page` or
> `--surface-band`, never `--surface-panel`.** On `--surface-band` perplexity is 3.10:1. Enforced by
> `tools/contrast.mjs --series`.

### 2.4 LAYER 3 — the utility surface

```css
@theme inline {
  --color-page:   var(--surface-page);
  --color-band:   var(--surface-band);
  --color-panel:  var(--surface-panel);
  --color-card:   var(--surface-card);
  --color-hover:  var(--surface-hover);
  --color-veil:   var(--surface-veil);

  --color-rule:        var(--rule);
  --color-rule-faint:  var(--rule-faint);
  --color-rule-strong: var(--rule-strong);
  --color-edge:        var(--edge);
  --color-edge-strong: var(--edge-strong);

  --color-fg:           var(--fg);
  --color-fg-caption:   var(--fg-caption);
  --color-fg-secondary: var(--fg-secondary);
  --color-fg-faint:     var(--fg-faint);
  --color-graphic:      var(--graphic);
  --color-graphic-faint:var(--graphic-faint);

  --color-accent:      var(--accent);
  --color-accent-fill: var(--accent-fill);
  --color-accent-ink:  var(--accent-ink);
  --color-accent-dim:  var(--accent-dim);
  --color-accent-tint: var(--accent-tint);
  --color-flag:        var(--flag);
  --color-flag-tint:   var(--flag-tint);
  --color-invert:      var(--invert-fill);
  --color-invert-ink:  var(--invert-ink);
}
```

A component writes `bg-card border-rule text-fg-caption`. Nothing writes `dark:`.

### 2.5 Geometry, layering and density

```css
:root {
  --hair: 1px;
  --header-h: 52px;
  --dateline-h: 28px;
  --chrome-h: calc(var(--header-h) + var(--dateline-h));  /* 80px */
  --rail-w: 14.5rem;      /* 232px — ONE geometry: public marginalia AND dashboard nav */
  --rail-gap: 2.5rem;     /* 40px */
  --rail-min: 75rem;      /* 1200px — below this the rail reflows inline */
  --readout-h: 26px;
  --gutter: 2.75rem;      /* 44px — the measurement gutter column */
  --inset: 1.5rem;        /* 24px — Linear's --homepage-padding-inset */

  --z-footer: 50;  --z-header: 100; --z-rail: 40;
  --z-overlay: 500; --z-popover: 600; --z-palette: 650;
  --z-dialog: 700; --z-toast: 800; --z-tooltip: 1100; --z-skip: 5000;

  scroll-padding-block-start: calc(var(--chrome-h) + 2.25rem);
}
@media (min-resolution: 2dppx) { :root { --hair: 0.5px; } }

/* DENSITY IS ONE ATTRIBUTE. Set on the shell; persisted to localStorage by the
   DensityToggle. The dashboard defaults to compact, everything else to
   comfortable. Nothing else in the system hand-specifies a row height.       */
[data-density="comfortable"] { --row-h: 2.75rem; --pad: 1rem;     --band-y: 7rem;   --lux-i: 1;    }
[data-density="compact"]     { --row-h: 2.25rem; --pad: 0.625rem; --band-y: 3rem;   --lux-i: 0.55; }
@media (max-width: 640px) {
  [data-density="comfortable"] { --band-y: 4rem; }
}
```

**Section rhythm is `--band-y`** (112px comfortable desktop / 64px mobile / 48px dashboard), with
`10rem` before the prefooter. `--row-h` is 44px comfortable, 36px compact.

**Every viewport unit in this system is `svh`, never `vh`.** Free mobile correctness; a `vh` in a
diff is a review failure.

### 2.6 The colour contract, stated as enforceable rules

1. **Hue means data. The chrome has none.** No border, no button, no nav item, no heading, no link
   in its resting state carries a hue. The primary CTA is `--invert-fill` on `--invert-ink`.
2. **`--accent` means exactly one family of things** — chosen · called · separable · measured ·
   live · currently-selected · focused — and appears **between one and four times per page.** If a
   built page reads retro rather than precise, cut accent instances; do not change the hue.
3. **Direction is never coloured.** Green-up/red-down is retired. A delta is a mono glyph
   (`▲ ▼ —`) plus a sign, and it takes `--accent` *only* when it clears its own detection floor
   (`<FloorGauge>`). This is the product's editorial claim rendered as a colour rule, and it is a
   better answer to the ~8%-of-men problem than swapping green for blue.
4. **`--flag` means the instrument caught a failure**, never "down".
5. **Hatch means the instrument cannot see it.** One pattern, five uses (§4.7).
6. **Platform hues never touch a surface** — dots, 1.5–2px strokes, series marks and legend swatches
   only. **One carved exception:** `--lux-hue` (§4.4), which tints a *rim light* on five platform
   routes and six brand routes at ≤0.22 alpha. That is atmosphere, not a surface, and it is the one
   place a platform hue is allowed above the data layer.

---

## 3. TYPOGRAPHY

### 3.1 Three families, three jobs, and a hard boundary

| Family | Job | Never |
|---|---|---|
| **Inter** (`--font-sans`) | Every heading (weight **510**), every body run, every table cell, every button, every measured numeral below 40px | Weight 600 or 700. They do not exist in this system. |
| **JetBrains Mono** (`--font-mono`) | *The machine's voice.* Every identifier, eyebrow, column head, axis label, unit, run id, prompt hash, timestamp, latency, reason code, constraint code, method version, status rail | Body copy. Headings. |
| **Newsreader** (`--font-figures`) | **Exactly one job:** the display numeral at ≥40px, weight 300, `tabular-nums`. The hero readings, the rank numeral on a brand page, the edition figure. | Everything else — *and it is enforced by the font file, not by review.* |

**The serif ships as a digits-only subset.** This is the resolution of INSTRUMENT's Risk 4 ("deleting
Newsreader is irreversible in taste terms") against SIGNAL §2.2 ("the serif has exactly one job").
A lint rule saying "no serif italic in a headline" can be violated. A font file containing no
letters cannot. The repo has **50 `<em>` serif-italic clauses in headings today**; after this change
the gesture is not expressible.

```bash
# scripts/build-figure-font.sh  — run once, commit the output, delete the dependency
pip install fonttools brotli
pyftsubset node_modules/@fontsource-variable/newsreader/files/newsreader-latin-standard-normal.woff2 \
  --output-file=app/fonts/newsreader-figures.woff2 \
  --flavor=woff2 \
  --unicodes="U+0030-0039,U+002B,U+002C,U+002D,U+002E,U+0025,U+00B1,U+00D7,U+2013,U+2212,U+2007,U+2009" \
  --layout-features="tnum,lnum,kern" \
  --variations="opsz=*:wght=200:400" \
  --desubroutinize
# expect ≈ 9–13 KB. If it lands above 20 KB, drop --variations to wght=300 only.
```

`newsreader-latin-standard-normal.woff2` is chosen over the repo's current
`newsreader-latin-wght-normal.woff2` **because the `standard` file carries the `opsz` axis** and the
`wght` file does not — `app/fonts.ts` documents that `font-optical-sizing: auto` currently resolves
to nothing. At 56–72px an `opsz`-correct serif numeral is the whole point of keeping the serif.
Both files exist in `node_modules/@fontsource-variable/newsreader/files/` today; verified.

Delete `app/fonts/newsreader-latin-wght-normal.woff2` **and**
`app/fonts/newsreader-latin-wght-italic.woff2` (122 KB and two preloads off the critical path).

### 3.2 `app/fonts.ts` — the whole file

```ts
import localFont from "next/font/local";

export const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-inter",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  style: "normal",
  display: "swap",
  variable: "--font-jetbrains-mono",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

/**
 * Digits, sign glyphs and the interval punctuation. Nothing else is in the file,
 * which is how "the serif has exactly one job" is enforced.
 */
export const newsreaderFigures = localFont({
  src: "./fonts/newsreader-figures.woff2",
  weight: "200 400",
  style: "normal",
  display: "swap",
  variable: "--font-newsreader-figures",
  adjustFontFallback: false,
  fallback: ["ui-serif", "Georgia", "serif"],
});

export const fontVariables = [
  inter.variable,
  jetbrainsMono.variable,
  newsreaderFigures.variable,
].join(" ");
```

### 3.3 The base layer — the OpenType lines that do most of the work

```css
@layer base {
  html {
    font-family: var(--font-sans);
    font-feature-settings: "cv01", "ss03";   /* single-storey a; alternate g */
    font-synthesis-weight: none;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
    background: var(--surface-page);
    color: var(--fg);
  }
  body { background: var(--surface-page); }

  ::selection { background: color-mix(in oklch, var(--accent) 28%, transparent); color: var(--fg); }

  :focus-visible { outline: none; box-shadow: var(--shadow-focus); }

  /* Headlines. 17ch is the balance point for a 2-line display line.          */
  h1, h2, h3, .headline { text-wrap: balance; }
  p, li { text-wrap: pretty; }

  @supports (text-box: trim-both cap alphabetic) {
    .headline, .fig-title, h1, h2, h3 { text-box: trim-both cap alphabetic; }
  }
}
```

`cv01`/`ss03` is why Linear's Inter does not look like everyone else's Inter, and the installed
subset (`inter-latin-wght-normal.woff2`) already carries the character-variant tables — verified in
`app/fonts.ts`'s own fontTools readout.

### 3.4 Numerals — the instrument's rule

```css
/* @utility blocks are TOP LEVEL. Never nested. */
@utility num {
  font-variant-numeric: tabular-nums lining-nums;
  font-feature-settings: "cv01", "ss03", "ss01";  /* ss01 = flat-top 3, straight-tail 4 */
  font-weight: var(--font-weight-book);           /* 450 */
}

@utility figure-numeral {
  font-family: var(--font-figures);
  font-weight: 300;
  font-variant-numeric: tabular-nums lining-nums;
  font-optical-sizing: auto;
}

@utility readout {
  font-family: var(--font-mono);
  text-transform: uppercase;
  font-variant-ligatures: none;   /* `none` implies no-contextual — keeps `->` out of a run id */
  color: var(--fg-caption);       /* ← THE CAPTION INVERSION. Not --fg-faint. */
}

/* slashed-zero is scoped to IDENTIFIERS ONLY. A slashed zero in a measured
   figure is a machine tell where the product wants a published number.       */
@utility ident {
  font-family: var(--font-mono);
  font-variant-numeric: slashed-zero tabular-nums;
  text-transform: none;
}
```

**Every number on this site is tabular. No exceptions.** Not because columns need it (they do) but
because a proportional numeral in a readout is the difference between an instrument and a blog post.

**Decimal alignment is a discipline, not a side effect of `tabular-nums`.** Tabular numerals give
every digit the same advance; they do **not** put the decimal point in the same column when one
value prints `9.5` and the next prints `12.43`. The rule:

- **Every share, rate and delta prints to exactly one decimal.** `lib/format.ts`'s `pct` and
  `signedPts` already do this — do not add a second precision anywhere.
- **Sample sizes and counts print with no decimal and a thin-space group separator** (`7 766`,
  `U+2009`), so they cannot be mistaken for a decimal figure.
- Numeric `<td>`s are `text-align: right` with `font-variant-numeric: tabular-nums` **and**
  `padding-inline-end` equal across the column, so the ones column is the column.
- An interval prints as `±1.4`, never `±1.40` and never `± 1.4`.

### 3.5 Canonical recipes — copy verbatim

```tsx
{/* Page H1 — left aligned. Never centred. */}
<h1 className="text-d2 md:text-d1 font-medium text-fg max-w-[18ch] -ml-[0.02em]">

{/* Section H2 */}
<h2 className="text-d4 md:text-d3 font-medium text-fg max-w-[20ch]">

{/* Deck / standfirst */}
<p className="mt-4 text-lg text-fg-secondary max-w-[56ch]">

{/* Eyebrow — the only place uppercase mono appears above 11px */}
<p className="readout text-rd-sm">SECTION 03 · PLATFORM BEHAVIOUR</p>

{/* Table column head */}
<th scope="col" className="readout text-rd-sm text-right">CHOICE SHARE</th>

{/* A DISPLAY reading: serif numeral + its caption, which is DARKER than body */}
<dd className="figure-numeral text-n1 text-fg">30.5<span className="text-fg-caption text-n4">%</span></dd>
<dd className="readout text-rd-xs mt-1.5">±1.4 PTS · N_EFF 764 · 95% CI</dd>

{/* An in-table measured figure: Inter, not the serif */}
<td className="num text-n4 text-fg text-right tabular-nums">12.4</td>

{/* Machine identifier */}
<code className="ident text-rd text-fg-secondary">eval-7f31a9c2</code>
```

`-ml-[0.02em]` on the H1 is not a fudge: Inter carries a left side-bearing at display sizes and the
optical left edge needs pulling back onto the grid line. Linear ships `margin-left: -2px` for
exactly this.

### 3.6 The four-rung lint — how the ramp becomes a hierarchy

The audit measured the real defect: **100 of 144 type rules are 11px or 13px**, a nine-rung ladder
with the page standing on two rungs near the floor. Defining more rungs does not fix that. This
does:

> **Every dense surface must use at least four rungs** — one `readout` (mono caps label), one
> supporting text step, one value step, and **at least one element at `--text-d5` (24px) or above
> per screen.** A route that never sets anything above 24px fails review.

Shipped as `tools/type-rungs.mjs` (§10.3), run over every route in a real browser, failing the build
with the offending route and its rung histogram.

### 3.7 Prose craft — the ten long-form routes

`/methodology`, `/about`, `/developers`, `/partners`, `/badges`, `/research`, and the four
`/research/[slug]` articles are where the product's credibility is argued in words. They get:

```css
@utility prose-measure {
  max-inline-size: var(--container-prose);   /* 640px ≈ 62ch at 17px */
  hanging-punctuation: first last;
  text-wrap: pretty;
}

/* Footnotes: pure CSS counters, zero JS, correct under RSC streaming. */
@layer base {
  article { counter-reset: footnote; }
  .fn-ref  { counter-increment: footnote; }
  .fn-ref::after  { content: counter(footnote); vertical-align: super; font-size: 0.7em;
                    color: var(--accent); margin-inline-start: 0.1em; }
  .fn-item::before { content: counter(footnote) ". "; font-family: var(--font-mono);
                     color: var(--fg-caption); }
  .fn-list { counter-reset: footnote; }
  .fn-list > li { counter-increment: footnote; }
}
```

`@tailwindcss/typography` is applied **only** to `/research/[slug]` article bodies, as
`prose prose-invert max-w-none` with a theme override block that re-points its greys at
`--fg`/`--fg-secondary`/`--fg-caption` and its links at `--accent`. It is never applied to a page
shell, a dashboard panel or a figure caption.

---

## 4. DEPTH & TEXTURE — the antidote to "it feels flat"

The audit's finding was not that the old system was under-designed; it was that **it banned the
techniques instead of replacing them.** `depth.css:26` forbids `filter: blur()` outright,
`chrome.css:69-73` removes `backdrop-filter`, `tokens.css:495-499` forbids transform and opacity on
hover, and `docs/18-anti-slop.md` bans entrances. What is left is one uninterrupted `#08090a` plane.

This section is the replacement. Every recipe is copy-pasteable and every one of them encodes
something.

### 4.1 The hairline — a true half-pixel

```css
:root { --hair: 1px; }
@media (min-resolution: 2dppx) { :root { --hair: 0.5px; } }
```

Used as `border: var(--hair) solid var(--edge)` and `inset 0 0 0 var(--hair)`. On retina the card
edge is a genuine half-pixel, which is the single cheapest thing that separates machined from
drawn-in-a-browser.

### 4.2 Elevation — light on an edge, not shadow under a box

On a `#090a0c` ground a layered micro-shadow is literally invisible; the repo's own `tokens.css`
admits `--shadow-control` tops out at "8% black on rgb(8,9,10) … nearly invisible there." So in dark
mode depth is **rings**, and in light mode it is **shadows**. Same token names.

```css
:root, [data-theme="dark"] {
  --shadow-hair:   inset 0 0 0 var(--hair) var(--edge);

  --shadow-panel:  inset 0 0 0 var(--hair) var(--edge),
                   0 0 0 1px oklch(0 0 0 / 0.55);

  --shadow-raised: inset 0 0 0 var(--hair) var(--edge-strong),
                   inset 0 1px 0 0 oklch(1 0 0 / 0.05),
                   0 0 0 1px oklch(0 0 0 / 0.60),
                   0 2px 4px -1px oklch(0 0 0 / 0.40),
                   0 8px 24px -8px oklch(0 0 0 / 0.55);

  /* 6 layers, alphas INCREASE as offset decreases — a physically correct
     contact shadow. Popovers, dialogs, the command palette.                  */
  --shadow-pop:    inset 0 0 0 var(--hair) var(--edge-strong),
                   0 0 0 1px oklch(0 0 0 / 0.65),
                   0 16px 48px -12px oklch(0 0 0 / 0.55),
                   0 8px 20px -6px  oklch(0 0 0 / 0.45),
                   0 3px 8px -2px   oklch(0 0 0 / 0.38),
                   0 1px 1px 0      oklch(0 0 0 / 0.32);

  /* The PUNCH: a ground-coloured glow that eats the background around an
     element so it separates with no panel chrome at all. This is what a
     tooltip over a dense server-rendered SVG needs — a panel there would
     hide four data points to show one.                                       */
  --shadow-punch:  0 0 28px 8px var(--surface-page);

  --shadow-focus:  0 0 0 2px var(--surface-page), 0 0 0 4px var(--focus);
}

[data-theme="light"] {
  --shadow-panel:  inset 0 0 0 var(--hair) var(--edge),
                   0 1px 2px 0 oklch(0 0 0 / 0.05);
  --shadow-raised: inset 0 0 0 var(--hair) var(--edge),
                   0 1px 1px 0  oklch(0 0 0 / 0.07),
                   0 3px 2px 0  oklch(0 0 0 / 0.04),
                   0 8px 16px -6px oklch(0 0 0 / 0.08);
  --shadow-pop:    inset 0 0 0 var(--hair) var(--edge),
                   0 1px 1px -0.5px oklch(0 0 0 / 0.07),
                   0 4px 8px -3px   oklch(0 0 0 / 0.07),
                   0 12px 24px -8px oklch(0 0 0 / 0.09),
                   0 28px 56px -20px oklch(0 0 0 / 0.11);
  --shadow-punch:  0 0 24px 10px var(--surface-page);
}
```

**Elevation policy, one sentence:** only a popover, dropdown, dialog, command palette, drawer, toast
or a sticky table header that has actually detached may cast `--shadow-pop`. Content never floats.

### 4.3 `bezel` — the one raised surface

Nine competing card treatments collapse to this. It is the *only* way a surface is drawn.

```css
@utility bezel {
  position: relative;
  isolation: isolate;
  border: var(--hair) solid var(--edge);
  border-radius: var(--radius-lg);
  /* The veil composite: a nested surface is always EXACTLY one step lighter
     than whatever it stands on, in any theme, without the component knowing
     where it is. This is the fix for "three surfaces deep before any data was
     drawn, every one of them invisible against the one behind it."           */
  background: linear-gradient(var(--surface-veil), var(--surface-veil)), var(--surface-card);
  box-shadow: var(--shadow-panel);

  /* the RIM — a masked hairline ring that lights where --lux is */
  &::after {
    content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
    border: inherit; border-radius: inherit; border-color: var(--edge-lit);
    opacity: var(--lux-i, 1);
    mask: radial-gradient(140% 140% at var(--lux-x) var(--lux-y),
          #000 0%, #000 6%, transparent 62%);
  }

  /* the POOL — an 8-stop interior wash at the same light position */
  &::before {
    content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none;
    border-radius: inherit;
    opacity: var(--lux-i, 1);
    background: radial-gradient(90% 70% at var(--lux-x) var(--lux-y),
      oklch(1 0 0 / 0.070)  0%,
      oklch(1 0 0 / 0.062) 14%,
      oklch(1 0 0 / 0.050) 28%,
      oklch(1 0 0 / 0.036) 42%,
      oklch(1 0 0 / 0.022) 57%,
      oklch(1 0 0 / 0.011) 72%,
      oklch(1 0 0 / 0.003) 88%,
      transparent 100%);
  }
}
[data-theme="light"] .bezel::before { background: none; }
[data-theme="light"] .bezel::after  { opacity: calc(var(--lux-i, 1) * 0.5); }
```

The **eight hand-stepped stops (100 / 88 / 72 / 58 / 42 / 28 / 14 / 3)** are an ease-out falloff.
The browser's linear interpolation between two stops is exactly what makes a radial wash look like a
cheap gradient; this is the difference and it costs nothing.

**Where `bezel` is allowed:** panels that hold data, the hero readout block, popovers/dialogs/the
palette, dashboard panels, the self-test block, the `<ChartHover>` tooltip.

**Where `bezel` is forbidden — the editorial discipline, stated so it cannot drift back across 18
routes:** `/research`, `/research/[slug]`, `/about`, `/methodology`, `/partners`, `/badges`,
`/developers`, `/reports`, `/movers`, the article list, the movers list, and every prose run
anywhere. Those surfaces are **hairline rules and whitespace. Never a bezel, never a card grid.**
A `<Card>` on a prose route is a review failure.

### 4.4 `--lux` — one declared light source the whole page obeys

Linear's edge highlight is hard-coded to the top-left corner of each card, so with four cards on
screen you are looking at four independent suns. Ours is a **page-level light position that every
raised surface reads from.**

```css
@property --lux-x { syntax: "<percentage>"; inherits: true; initial-value: 50%; }
@property --lux-y { syntax: "<percentage>"; inherits: true; initial-value: -10%; }
@property --lux-i { syntax: "<number>";     inherits: true; initial-value: 1; }

:root { --lux-hue: none; }

/* The light enters overhead in the hero and rakes across as you descend into
   the data. Zero JS, zero layout, one composited custom-property update.     */
@supports (animation-timeline: scroll()) {
  @media (prefers-reduced-motion: no-preference) {
    :root {
      animation: lux-travel linear both;
      animation-timeline: scroll(root block);
      animation-range: 0 200svh;
    }
  }
}
@keyframes lux-travel {
  from { --lux-x: 50%; --lux-y: -10%; }
  to   { --lux-x: 22%; --lux-y:  18%; }
}
```

`inherits: true` is the whole point: one animation on `:root` relights every `bezel` on the page at
once, on the compositor. Where `animation-timeline` is unsupported the light simply stays at
`50% -10%` and the page is a beautiful static room, not a broken one.

**`--lux-hue` — five rooms from one integer.** This is the carved exception to "platform hue never
touches a surface", and it is scoped to rim-light intensity only:

```css
[data-platform] {
  --series: var(--pf-claude);   /* set per platform by the PlatformDot/route shell */
}
[data-platform] .bezel::after {
  border-color: color-mix(in oklch, var(--series) 26%, var(--edge-lit));
}
[data-platform] { --focus: color-mix(in oklch, var(--series) 70%, var(--accent)); }
```

```tsx
// app/platforms/[slug]/page.tsx
<div data-platform={platform.id} style={{ "--series": PLATFORM_VAR[platform.id] } as CSSProperties}>
```

`/platforms/claude` is a faintly amber-lit room. `/platforms/gemini` is blue-lit.
`/brands/[slug]` is lit by that brand's *dominant* assistant, which is a real fact about the data
expressed as light. Five platform routes and six brand routes get genuine identity from a colour
vocabulary the product has already taught, and nothing is added to the system.

**Hard ceiling, enforced in review:** `--lux-hue` never exceeds 26% mix on a rim and never appears
on a fill. If a page has two glows, delete one.

### 4.5 The field residue strip — 30 routes, one instrument

A **2px strip immediately under the header on every non-home route**, drawing that page's own slice
of the corpus in that page's platform colours. On `/brands/on` it is On's 502 wins. On
`/platforms/claude` it is Claude's decisions, all amber. It is 100% data, which is this system's own
test for whether a pixel has earned its place.

**It is a server-rendered inline SVG, not a canvas.** SIGNAL specified a canvas; a canvas costs a
client component and a paint loop on every route, and this must sit inside an 18 KB budget. A
deterministic 2px × N strip of `<rect>`s from `getCorpus()` is ~1.1 KB gz, hydrates nothing, and
prints.

```tsx
// components/hero/FieldResidue.tsx — Server Component, zero client JS
export function FieldResidue({ slice }: { slice: { platformId: PlatformId }[] }) {
  const W = 1440, N = Math.min(slice.length, 720);
  const step = W / N;
  return (
    <svg aria-hidden viewBox={`0 0 ${W} 2`} preserveAspectRatio="none"
         className="pointer-events-none block h-[2px] w-full opacity-[0.55]">
      {Array.from({ length: N }, (_, i) => (
        <rect key={i} x={i * step} y={0} width={Math.max(step - 0.35, 0.5)} height={2}
              fill={PLATFORM_VAR[slice[Math.floor(i * slice.length / N)].platformId]} />
      ))}
    </svg>
  );
}
```

Mounted in `PageShell` and `DashboardShell` directly beneath the dateline, `position: sticky` with
the chrome. On `/` it is omitted, because the full Decision Field is 200px below it.

### 4.6 Scroll-aware frames, with no JavaScript

Every scroll container — the index table on mobile, the filter rail, the ledger stream, a chart
legend, the platform weights table — gets edge masks that fade **in proportion to actual scroll
position**, using registered `@property` values driven by `animation-timeline: scroll(self)`. Zero
listeners, zero JS, runs on the compositor.

```css
@property --mask-t { syntax: "<length-percentage>"; inherits: false; initial-value: 100%; }
@property --mask-b { syntax: "<length-percentage>"; inherits: false; initial-value: 100%; }

/* @utility is TOP LEVEL; the @supports goes INSIDE the body.
   Nesting @utility inside @supports is a Tailwind 4.3.3 compile error:
   "`@utility` cannot be nested." (verified in node_modules/tailwindcss/dist/lib.mjs) */
@utility scroll-aware-y {
  @supports (animation-timeline: scroll()) {
    mask-image:
      linear-gradient(to top,    #000, #000 var(--mask-t), transparent),
      linear-gradient(to bottom, #000, #000 var(--mask-b), transparent);
    mask-composite: intersect;
    animation: scroll-fade-y linear;
    animation-timeline: scroll(self);
  }
}
@utility scroll-aware-x {
  @supports (animation-timeline: scroll()) {
    mask-image:
      linear-gradient(to left,  #000, #000 var(--mask-t), transparent),
      linear-gradient(to right, #000, #000 var(--mask-b), transparent);
    mask-composite: intersect;
    animation: scroll-fade-y linear;
    animation-timeline: scroll(self inline);
  }
}
@keyframes scroll-fade-y {
  0%       { --mask-t: 100%; }
  8%, 100% { --mask-t: 88%;  }
  0%, 92%  { --mask-b: 88%;  }
  100%     { --mask-b: 100%; }
}
```

**The mask is never load-bearing for comprehension.** A frame that knows there is more below it is
an *instrument* behaviour, but the count is always also printed.

### 4.7 The hatch — "the instrument cannot see this"

One pattern, five uses, learned once and read everywhere: the funnel's *Bought* stage, the
substitution-matrix diagonal, `/dashboard/calibration`, `basis: carried` cells in a report, and the
`EXAMPLE DATA` stamp.

```tsx
// components/charts/HatchDefs.tsx — rendered ONCE in the root layout inside a 0×0 svg
import { PatternLines } from "@visx/pattern";
export function HatchDefs() {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        <PatternLines id="hatch-unmeasured" height={5} width={5} strokeWidth={1}
                      stroke="var(--graphic-faint)" orientation={["diagonal"]} />
        <PatternLines id="hatch-invalid" height={4} width={4} strokeWidth={1}
                      stroke="var(--flag)" orientation={["diagonalRightToLeft"]} />
      </defs>
    </svg>
  );
}
```

```css
/* the CSS twin, for tables and non-SVG surfaces */
@utility unmeasured {
  background-image: repeating-linear-gradient(45deg,
    var(--graphic-faint) 0 var(--hatch-w), transparent var(--hatch-w) var(--hatch-pitch));
  background-color: var(--surface-band);
}
:root { --hatch-w: 1px; --hatch-pitch: 5px; }

/* THE LOW-RESOLUTION VARIANT. 1px lines on a 5px pitch moiré on non-retina
   panels and at browser zoom other than 100%. The hatch is load-bearing
   grammar across five surfaces; it cannot be allowed to shimmer.            */
@media (max-resolution: 1.5dppx) { :root { --hatch-w: 1.5px; --hatch-pitch: 6px; } }
```

Verify at 80 / 100 / 125 / 150% browser zoom on a 1× panel before this is called done.

### 4.8 Confidence drawn as geometry

Three components carry the product's discipline into its look.

**`<Measure>` — a value with its interval drawn directly beneath it, at the value's own width.**
This is the table-row instrument and **it never blurs, defocuses or masks.** A 44px row needs a hard
edge; softness in a table reads as a rendering bug.

```tsx
export function Measure({ value, interval, scale = 0.35, tone = "neutral" }: MeasureProps) {
  const at = (n: number) => `${((n / scale) * 100).toFixed(2)}%`;
  return (
    <div className="inline-flex flex-col items-end gap-1">
      <span className="num text-n4 text-fg">{fmtPct(value)}</span>
      <span aria-hidden className="relative block h-[3px] w-full min-w-14 rounded-xs bg-rule">
        {interval && (
          <span className="absolute inset-y-0 rounded-xs bg-graphic"
                style={{ left: at(interval.lo), right: `calc(100% - ${at(interval.hi)})` }} />
        )}
        <span className="absolute inset-y-[-2px] w-px bg-fg data-[tone=lead]:bg-accent"
              data-tone={tone} style={{ left: at(value) }} />
      </span>
      {!interval && <span className="readout text-rd-xs">NO INTERVAL AT THIS GRANULARITY</span>}
    </div>
  );
}
```

3px track · the 95% interval as a `--graphic` span · the point estimate as a 1px tick that
**overhangs the track by 2px top and bottom** so it reads as a gauge needle. Where the interval is
genuinely `null` (mention share, consideration share) the track renders empty with the readout note.
**Missing uncertainty is shown as missing, never as certainty.**

**In a FIGURE — and only in a figure — the band fades.** In `IntervalSeries`, the funnel and any
20px figure bar, a hard-edged confidence band reads as a fact rather than as uncertainty:

```css
/* components/charts — the gradient falloff, chart layer ONLY */
.ci-band {
  fill: var(--accent);
  fill-opacity: 0.14;
  mask: linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%);
}
```

> **Hard rule, and it is the resolution of the one direct conflict between the two losing
> directions:** never blur, defocus or mask anything inside a table row, and never any element
> containing a digit, at rest. `tools/depth.mjs` keeps its blur check and gains an allowlist — see
> §10.3. SIGNAL proposed inverting the rule to "no blur on any element containing a digit"; that is
> the right *invariant* but the wrong *implementation*, because it would have allowed a blur on a
> figure caption. The implemented rule is: **blur is permitted only on an element carrying
> `data-blur="ci"`, which is only ever emitted by the chart band, and is a hard failure anywhere a
> digit or a `<tr>` is in scope.**

**`<TieBracket>` — the page's first impression, not a table refinement.** When two adjacent ranks'
intervals overlap the order is presentational, and the table says so with a real drafting bracket in
SVG down the left of the joined rows:

```
 01  Hoka     ┐
 02  Nike     ┘ ──  TOO CLOSE TO CALL · INTERVALS OVERLAP BY 0.8 PTS
```

Not a footnote. Not an asterisk. Geometry. **Three of five adjacent pairs are unseparable this
cycle, so the homepage standings carry three visible braces, and that should be the first thing a
visitor notices.** It is the most honest thing any competitor's homepage has ever shown.

**Where ties are PLOTTED rather than tabled** — the `IntervalSeries` band and the `/movers` floor
chart — a second, redundant channel: the overlapping interval regions physically brighten.

```css
.tie-group { isolation: isolate; }
@supports (mix-blend-mode: plus-lighter) {
  .tie-group .ci-band { mix-blend-mode: plus-lighter; }
}
@supports not (mix-blend-mode: plus-lighter) {
  .tie-group .ci-band { opacity: 0.6; }
}
```

`<TieBracket>` stays primary because it is accessible, printable and carries words. The
interpenetrating glow is the picture saying the same thing, and the tie is **never** only visual.

**`<FloorGauge>` — a delta drawn against its own detection floor.** The floor is a pair of
`--graphic-faint` ticks; the delta is a bar from zero. If the bar does not clear the ticks it is
`--fg-faint` and labelled `WATCHING`. If it clears, it is `--accent` and labelled `CALLED`. This
replaces the entire green/red convention and it is the whole `/movers` page in one component.

### 4.9 The measurement gutter, and the underline-as-bar

Two encodings, composed, because they answer different questions.

**The gutter (rank, at the row's left edge).** Every ranked row — index table, standings, movers,
ledger — begins with a 44px gutter containing the rank as a mono two-digit numeral with a leading
zero and a **1px vertical tick whose height encodes the value.** The leftmost column of every dense
surface is literally a ruler.

```tsx
<td className="w-(--gutter) pr-0 align-middle">
  <div className="flex items-center gap-2.5">
    <span className="ident text-rd text-fg-caption">{String(rank).padStart(2, "0")}</span>
    <span aria-hidden data-lead={rank === 1}
          className="w-px shrink-0 rounded-full bg-graphic data-[lead=true]:bg-accent"
          style={{ height: `${4 + share * 52}px` }} />
  </div>
</td>
```

**The underline (magnitude, where the eye already is).** In a table a bar is a **2px rule under the
numeral, scaled to the value**, with the interval as a lighter extension of the same rule. The table
stays a table; the ranking is legible at a glance in a 44px row; nothing becomes an infographic.

```tsx
// components/ui/NumCell.tsx
<td className="relative py-0 pr-4 text-right align-middle">
  <span className="num text-n4 text-fg tabular-nums">{pct(value)}</span>
  <span aria-hidden className="absolute bottom-[9px] right-4 h-[2px] bg-accent/70"
        style={{ width: `calc(var(--cell-w) * ${value / max})` }} />
  {interval && (
    <span aria-hidden className="absolute bottom-[9px] right-4 h-[2px] bg-graphic"
          style={{ width: `calc(var(--cell-w) * ${interval.hi / max})`, zIndex: -1 }} />
  )}
</td>
```

`--cell-w` is set once on the `<colgroup>` so every row measures against the same scale.

### 4.10 Grain, and what is deliberately absent

**Grain** is the difference between "dark" and "a room", and it is one 128px PNG, tiled, in the
fixed atmosphere layer — never an SVG `feTurbulence`, which re-rasterises on every resize.

```bash
magick -size 128x128 xc:gray50 +noise Gaussian -attenuate 0.55 -colorspace Gray public/grain-128.png
```

```css
@utility grain {
  &::after {
    content: ""; position: fixed; inset: 0; z-index: 0; pointer-events: none;
    opacity: 0.16; mix-blend-mode: overlay;
    background-image: url(/grain-128.png); background-size: 128px 128px;
  }
}
[data-theme="light"] .grain::after { opacity: 0.08; mix-blend-mode: multiply; }
@media (prefers-contrast: more) { .grain::after { display: none; } }
```

0.16, not 0.22 — this system has no volumetric wash under it to fight, so the grain is doing the
whole texture job alone and a heavier setting reads as noise on a table.

**Deliberately absent, and these are refusals, not omissions:** no ambient radial washes behind
content, no conic halo on the CTA, no cursor-follow glow, no baked blur blobs, no gradient text, no
`backdrop-filter` except the three places in §4.12, no glassmorphism as decoration.

### 4.11 `app/print.css` — the citation edition

The product ships an embeddable rank badge with a verification URL and an expiry. It already implies
citation. A page that prints as one is a product feature.

```css
@media print {
  /* Light is the print edition, always — a dark page prints as a black brick. */
  :root, [data-theme="dark"], [data-theme="light"] {
    color-scheme: light !important;
    --surface-page: #fff; --surface-band: #fff; --surface-panel: #fff; --surface-card: #fff;
    --fg: #000; --fg-caption: #1a1a1a; --fg-secondary: #333; --fg-faint: #555;
    --graphic: #777; --graphic-faint: #aaa;
    --rule: #ccc; --rule-faint: #e4e4e4; --rule-strong: #999;
    --edge: transparent; --edge-lit: transparent; --lux-i: 0;
    --accent: #1c5f31; --accent-fill: #1c5f31; --accent-ink: #fff;
  }
  .bezel { box-shadow: none !important; border: 1px solid var(--rule); }
  .bezel::before, .bezel::after, .grain::after { display: none !important; }

  /* Chrome that is navigation, not record, does not print. */
  header nav, .cmdk-trigger, .theme-toggle, .site-footer nav, .rail-nav, .mobile-nav { display: none; }

  /* The readout rail becomes printed colophon text, in flow, at the end. */
  .readout-rail { position: static !important; border: 0; border-top: 1px solid var(--rule);
                  page-break-before: avoid; height: auto; }

  /* The rail becomes REAL margin notes. */
  @page { margin: 18mm 16mm 18mm 44mm; }
  .rail { position: absolute; left: -38mm; width: 34mm; font-size: 8pt; }

  /* Figure numbers and the register print; a figure never splits across a page. */
  figure { break-inside: avoid; page-break-inside: avoid; }
  .fig-register { display: block !important; break-before: auto; }

  /* URLs expand after links, once each, so the printed page is citable. */
  main a[href^="http"]::after { content: " (" attr(href) ")"; font-size: 8pt; color: #444;
                                word-break: break-all; }
  main a[href^="/"]::after    { content: " (chosen.ai" attr(href) ")"; font-size: 8pt; color: #444; }
  main a[href^="#"]::after    { content: none; }

  thead { display: table-header-group; }
  tr, img, svg { break-inside: avoid; }
}
```

`lib/og.tsx` and `app/badge/[slug]/route.ts` hard-code `#000000` / `#f5f5f7` / `#0071e3` and are
**public contract on the keep-list.** They are not touched by this system and they are not expected
to match it; the badge is a third-party artefact with its own palette.

### 4.12 `backdrop-filter` — the complete inventory

Three uses. Adding a fourth requires an argument.

```
blur(14px) saturate(1.6)  → the masthead (--header-h), once scrolled
blur(10px)                → the readout rail
blur(12px)                → the sticky <thead> of a dense table
```

`saturate()` on the masthead is what stops a translucent bar over a dark page reading grey.
Each carries `isolation: isolate` and a `::before` at `z-index: -1` holding an un-blurred gradient
veil so content does not hard-clip at the edge.

### 4.13 `prefers-contrast: more` — shipped now, not promised

```css
@media (prefers-contrast: more) {
  :root, [data-theme="dark"] {
    --fg-faint:     var(--color-ink-700);   /* 6.00 → 8.74 */
    --fg-secondary: var(--color-ink-800);   /* 8.74 → 12.93 */
    --edge:         oklch(1 0 0 / 0.14);
    --edge-strong:  oklch(1 0 0 / 0.20);
    --edge-lit:     oklch(1 0 0 / 0.24);
    --rule:         var(--color-ink-300);
    --rule-faint:   var(--color-ink-200);
    --lux-i: 0;                              /* the corner highlight goes */
  }
  [data-theme="light"] {
    --fg-faint:     var(--color-paper-700);
    --fg-secondary: var(--color-paper-800);
    --rule:         var(--color-paper-400);
  }
  .bezel::before { display: none; }
}
```

---

## 5. MOTION

### 5.1 The doctrine

An instrument **snaps**. It does not float, drift, parallax or reveal. Three laws:

1. Nothing decorative moves more than **8px** or lasts more than **520ms**.
2. `transform` and `opacity` only. **Blur in an entrance is capped at 2px.** Linear's hero uses
   10px; that is a one-second marketing gesture and it is wrong here.
3. Every entrance obeys `useAnimateOnce`. **Nothing animates twice.**
4. **Never `transition-all`.** Every transition names its properties.

### 5.2 The duration table

```
--dur-tick     90ms   focus ring, checkbox, tick marks
--dur-control 140ms   hover colour/border/shadow — the house default
--dur-panel   220ms   popover, dropdown, tooltip, tab indicator
--dur-enter   520ms   section entrance, once per page load
--dur-draw    900ms   a chart path drawing itself, once, on first intersection
```

### 5.3 The house interactive recipe

```css
/* TOP LEVEL. The reduced-motion condition goes INSIDE the body, because
   @utility cannot be nested — verified against tailwindcss 4.3.3.            */
@utility interactive {
  transition-property: color, background-color, border-color, box-shadow, opacity;
  transition-duration: 140ms;
  transition-timing-function: var(--ease-snap);

  &:active { transform: scale(0.985); will-change: transform; }
  &:focus-visible { outline: none; box-shadow: var(--shadow-focus); }

  @media (prefers-reduced-motion: reduce) {
    transition-duration: 1ms;
    &:active { transform: none; }
  }
}
```

`scale(0.985)` on press, not `0.97` — a heavier, less toy-like object. And **no `translateY` on
hover anywhere**, which is the one motion the current site does ship (`HoverLift`, 9 call sites).
It goes. Hover raises `--edge` one step and nothing translates: an instrument's parts do not float
when you point at them.

Hover affordances are gated on capability, not width: `@media (any-hover: hover)`.

### 5.4 `useAnimateOnce` — Linear's policy, copied wholesale

```ts
// components/motion/useAnimateOnce.ts  ("use client")
const seen = new Set<string>();
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useAnimateOnce(key: string, ref?: RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(
    () => !seen.has(key) && !reduced() && location.hash.length <= 1,
  );
  useEffect(() => { seen.add(key); }, [key]);
  useEffect(() => {
    if (!on) return;
    const el = ref?.current;
    if (el) {                                    // cancel if it scrolls out mid-flight
      const io = new IntersectionObserver((es) => {
        if (es.some((e) => !e.isIntersecting)) setOn(false);
      });
      io.observe(el);
      return () => io.disconnect();
    }
    if (scrollY > innerHeight) { setOn(false); return; }   // deep-scrolled restore
    const cancel = () => setOn(false);
    addEventListener("scroll", cancel, { once: true, passive: true });
    return () => removeEventListener("scroll", cancel);
  }, [on, ref]);
  return on;
}
```

Five independent suppressions: already played this page-load · `prefers-reduced-motion` · arrived
via `#hash` · restored deep-scrolled · the user scrolled during the animation. **This is the
difference between motion that feels designed and motion that feels applied.** A reveal that plays
on back-navigation is a bug.

### 5.5 The six keyframes that exist

```css
@keyframes tick   { 0%,55% { opacity: 1 } 56%,100% { opacity: 0 } }   /* step-end caret */
@keyframes settle { from { opacity: 0; transform: translateY(6px) }
                    to   { opacity: 1; transform: none } }
@keyframes cell-fill { 0%,100% { opacity: .18 } 9% { opacity: .85 } 18% { opacity: .30 } }
@keyframes draw   { from { stroke-dashoffset: var(--len) } to { stroke-dashoffset: 0 } }
@keyframes lux-travel   { from { --lux-x: 50%; --lux-y: -10% } to { --lux-x: 22%; --lux-y: 18% } }
@keyframes scroll-fade-y { 0% { --mask-t: 100% } 8%,100% { --mask-t: 88% }
                           0%,92% { --mask-b: 88% } 100% { --mask-b: 100% } }
```

`tick` is `step-end`: **an instrument blinks, it does not pulse.** `cell-fill` is staggered per cell
by `animation-delay: calc(var(--col) * 24ms + var(--row) * 40ms)` — a table that appears to *fill
itself in* rather than shimmer. It is the loading state for every table and every heatmap on the
site, and it is the only skeleton that exists.

### 5.6 Smooth scroll without Lenis

```tsx
// components/chrome/SmoothScrollAfterLoad.tsx  ("use client") — 9 lines, ~180 B gz
useEffect(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("scroll-smooth");
  return () => document.documentElement.classList.remove("scroll-smooth");
}, []);
```

Applied after hydration so it never fights first paint, and **not mounted under
`app/dashboard/layout.tsx`** — taking the scroll wheel away from someone doing a job is simply
wrong, and `app/layout.tsx` already learned this once. Anchors are handled by
`scroll-padding-block-start`, and `<html data-scroll-behavior="smooth">` must be set so the Next
router does not measure mid-animation (the bug that landed you halfway down a brand page).

### 5.7 Motion library usage — exactly four places

`motion@13.4.0` is imported by four files and no more:

| File | What |
|---|---|
| `components/motion/Reveal.tsx` | the 520ms section `settle`, gated by `useAnimateOnce` |
| `components/hero/DecisionField.tsx` | `useReducedMotion` only |
| `components/charts/ChartHover.tsx` | tooltip enter/exit spring |
| `components/ui/Drawer.tsx` | vaul's own spring, re-exported |

Springs, where used: `{ stiffness: 180, damping: 32, mass: 0.4 }` for UI;
`{ stiffness: 273, damping: 20 }` for a snappy toggle. Everything else is CSS.

### 5.8 Page transitions — `<ViewTransition>`

The index-row → brand-hero morph, config-free in the Next 16 App Router:

```tsx
// components/index-view/IndexTable.tsx
import { ViewTransition } from "react";
<ViewTransition name={`brand-${row.slug}`}>
  <Link href={`/brands/${row.slug}`} className="...">{row.name}</Link>
</ViewTransition>

// app/brands/[slug]/page.tsx
<ViewTransition name={`brand-${brand.slug}`}>
  <h1 className="text-d2 font-medium text-fg">{brand.name}</h1>
</ViewTransition>
```

```css
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) {
    animation: none !important;
  }
}
```

One name, two places. Nothing else on the site uses view transitions; a site-wide crossfade is a
marketing gesture and this is an instrument.

### 5.9 Reduced motion, completely

Under `prefers-reduced-motion: reduce`: `--lux` does not travel · no section entrance · no chart
draw-in · no `cell-fill` (skeletons render at a flat `opacity: .3`) · `NumberFlow` renders its final
value · `DecisionField` paints its settled state on first paint · `scroll-smooth` is never added ·
view transitions are killed · `interactive` collapses to 1ms and drops the press scale. Decorative
motion is **opt-in** (`@media (prefers-reduced-motion: no-preference)`), never opt-out.

---

## 6. COMPONENT INVENTORY

`©` marks a client component. Everything else is a Server Component. Every primitive is
`cva` + `cn()` and none should exceed 80 lines.

### 6.1 `components/ui/` — primitives

| Component | Props | Wraps |
|---|---|---|
| `Button` | `variant: invert \| ghost \| outline \| quiet`, `size: sm(28) \| md(32) \| lg(40)`, `asChild` | `@radix-ui/react-slot` + cva |
| `IconButton` | `size`, `label` (required, becomes `aria-label`) | Button |
| `Link` | `href`, `external?`, `underline?: hover \| always \| none` | `next/link` |
| `Badge` | `tone: neutral \| accent \| flag \| outline`, `size: sm \| md` | cva |
| `Chip` | `kind: reason \| constraint \| platform \| basis`, `code` | Badge |
| `Kbd` | `children` | — |
| `Panel` / `PanelHead` | `title`, `meta?`, `action?`, `density?` | `bezel` |
| `Card` | `as?`, `lift: 0 \| 1 \| 2` | `bezel` |
| `Separator` | `orientation` | `@radix-ui/react-separator` |
| `Table` · `THead` · `TRow` · `TCell` · `NumCell` · `GutterCell` · `TCaption` | see §4.9 | native `<table>` |
| `DL` | `rows: {k, v}[]`, `cols: 1 \| 2` | hairline-ruled `<dl>` |
| `Tabs ©` | | `@radix-ui/react-tabs` |
| `Select ©` | | `@radix-ui/react-select` |
| `ToggleGroup ©` | `asChild` so filter items stay `<Link>`s | `@radix-ui/react-toggle-group` |
| `Tooltip ©` | | `@radix-ui/react-tooltip` |
| `HoverCard ©` | | `@radix-ui/react-hover-card` |
| `Popover ©` | | `@radix-ui/react-popover` |
| `Dialog ©` | | `@radix-ui/react-dialog` |
| `Drawer ©` | | `vaul` |
| `Accordion ©` | | `@radix-ui/react-accordion` |
| `DropdownMenu ©` | | `@radix-ui/react-dropdown-menu` |
| `ScrollArea ©` | | `@radix-ui/react-scroll-area` |
| `VisuallyHidden` | | `@radix-ui/react-visually-hidden@1.2.11` |
| `Skeleton` | `rows`, `cols` | the `cell-fill` stagger |
| `Toaster ©` | | `sonner` |

### 6.2 `components/instrument/` — the direction-specific set

| Component | Props | Notes |
|---|---|---|
| `ReadoutRail` | — (reads `getBenchmark()`) | fixed 26px bottom bar, §8.1 |
| `Dateline` | `scope?: category \| account` | sticky 28px under the masthead, §8.1 |
| `Readout` | `k: string`, `v: ReactNode`, `tone?` | one label/value row |
| `Measure` | `value`, `interval: Interval \| null`, `scale?`, `tone?` | §4.8 |
| `MeasureRow` | `label`, `value`, `interval`, `href?` | |
| `TieBracket` | `rows: number`, `note: string` | SVG drafting brace |
| `FloorGauge` | `delta`, `floor`, `label` | `CALLED` / `WATCHING` |
| `GateList` | `gates: {code, label, passed}[]` | the instrument self-test |
| `RankGutter` | `rank`, `share`, `lead?` | §4.9 |
| `ProvenanceBlock` | `meta` | `--fg-caption`, never `--fg-faint` |
| `ExampleDataStamp` | `size?` | hatch at 6% behind it |
| `Numeral ©` | `value`, `format`, `animate?` | the **only** `@number-flow/react` call site |
| `PlatformDot` | `id: PlatformId`, `size?` | reads `PLATFORM_VAR` |
| `PlatformLegend` | `ids?` | 6px dots + mono labels |
| `BasisBadge` | `basis: measured \| implied \| carried` | `carried` gets the hatch |
| `FigureRegister` | — (reads the page's figures) | anchor-linked, §7.3 |
| `DensityToggle ©` | | writes `data-density` + `localStorage` |

### 6.3 `components/charts/` — rewritten on visx

`Figure` · `Plot` · `HatchDefs` · `RankedBars` (was `ShareBar`) · `Sparkline` · `IntervalSeries` ·
`FunnelRail` · `PlatformSplit` · `BulletTrack` · `SubstitutionMatrix` · `IntentGrid` ·
`ReasonProfile` · `StabilityDist` · `StackedPair` · `ChartHover ©`.

### 6.4 `components/chrome/`

`SiteHeader` (`variant: site | app`) · `NavLinks` · `NavMenu ©` (Radix NavigationMenu) ·
`CommandPalette ©` (cmdk in a Radix Dialog; Drawer on touch) · `MobileNav ©` (vaul) ·
`ThemeToggle ©` (next-themes) · `SiteFooter` · `Breadcrumb` · `PageShell` · `DashboardShell` ·
`RailNav` · `Rail` (the 232px marginalia column) · `FieldResidue` · `SmoothScrollAfterLoad ©`.

### 6.5 The 48 existing files — keep / rewrite / delete

**DELETE outright (17 files, 1,376 lines):**

| File | Lines | Replaced by |
|---|---|---|
| `components/layout/Surface.tsx` | 205 | `bezel` + `Card`. 15 call sites × 5 elements × documented paint-order footgun. |
| `components/BrandSearch.tsx` | 254 | `CommandPalette` (cmdk). Hand-rolled combobox ARIA `tools/ux.mjs` already failed. |
| `components/chrome/NavMenu.tsx` | 270 | Radix `NavigationMenu` |
| `components/chrome/MobileNav.tsx` | 109 | `Drawer` (vaul) |
| `components/hero/FunnelScene.tsx` | 87 | dead — 0 call sites |
| `components/editorial/RowList.tsx` | 93 | dead — 0 call sites |
| `components/editorial/Card.tsx` | 61 | dead — 0 call sites |
| `components/motion/Magnetic.tsx` | 68 | 2 call sites of a pointer-follow spring |
| `components/motion/TextReveal.tsx` | 45 | 23 of its 45 lines explain why it does not animate; 9 call sites still pass `delay`/`stagger` that are documented as ignored |
| `components/motion/HoverLift.tsx` | 42 | a 2px translate on 9 call sites |
| `components/chrome/ProvenanceStamp.tsx` | 33 | promoted to `Dateline` — 0 call sites today |
| `components/data/DeltaFlag.tsx` | 41 | `FloorGauge` |
| `components/data/MetricCell.tsx` | 29 | `Readout` + `Measure` |
| `components/editorial/Callout.tsx` | 22 | `Panel` |
| `components/data/ReasonCodeTag.tsx` | 12 | `Chip kind="reason"` |
| `components/data/PlatformChip.tsx` | 11 | `Chip kind="platform"` |
| `components/dashboard/PanelHead.tsx` | 10 | `PanelHead` in `ui/` |
| plus all 8 files in `app/styles/` | 7,619 | `app/globals.css` + `app/print.css` |

**REWRITE (19 files):** `charts/*` (all 10, onto visx) · `chrome/SiteHeader.tsx` ·
`chrome/SiteFooter.tsx` · `chrome/PageShell.tsx` · `chrome/Breadcrumb.tsx` ·
`dashboard/DashboardShell.tsx` · `dashboard/RailNav.tsx` · `index-view/IndexTable.tsx` ·
`ledger/RecordRow.tsx` · `ledger/RecordCard.tsx` · `editorial/SectionHead.tsx` (becomes
`Band` + `Rubric`, and **59 call sites lose the repeated `Band → SectionHead → ChartFrame → chart →
note` template** that is what makes the site read as generated).

**KEEP the logic, reskin the shell (4 files):**

| File | Why |
|---|---|
| `components/hero/DecisionField.tsx` (442) | The single best thing in the repo and the only unique thing. Deterministic PRNG, typed arrays, solved geometry. **The concept and the maths are untouched; only the rendering changes** (§7.7). |
| `components/index-view/IndexFilters.tsx` (315) | Real URL-state filtering, crawlable. Becomes a Radix `ToggleGroup asChild` over the same `<Link>`s. |
| `components/research/ArticleFigure.tsx` (257) | figure-key → live chart dispatcher; a published article can never drift from the data. |
| `components/editorial/Disclosure.tsx` (37) | becomes `Accordion`, same API. |

**Net: ~58 components**, median file under 45 lines, none containing CSS.

---

## 7. CHART SYSTEM

### 7.1 Rendering model

**Server-rendered inline SVG via `@visx/*` primitives; client hover as one thin overlay.**
This keeps every accessibility win the current charts have — `<title>`/`<desc>`, `role="img"`, real
`<table>` markup with `scope` for both heatmaps, the visually-hidden equivalent table under
`ReasonProfile` — and deletes every line of hand-rolled projection maths. visx supplies scales and
path generators; **we keep authorship of the marks, the domain semantics and the accessibility.**

```tsx
import { scaleLinear, scaleBand } from "@visx/scale";
import { LinePath, AreaClosed, Bar } from "@visx/shape";
import { Group } from "@visx/group";
import { curveMonotoneX } from "@visx/curve";

const x = scaleBand<string>({ domain: weeks, range: [0, W], padding: 0.2 });
const y = scaleLinear<number>({ domain: [0, max], range: [H, 0], nice: true });
```

`viewBox` + `width="100%"` gives responsiveness with no `ResponsiveContainer` and no client JS.
**Labels are `<text>` with Tailwind classes**, so the chart is set in the page's own type and flips
with the theme automatically. That is the thing Recharts cannot do.

### 7.2 The house style — one table, twelve charts

| Element | Spec |
|---|---|
| Axis line | 1px `--rule`. Only the value axis. Never a box. |
| Gridline | **Only when it carries a reference** — a baseline, a detection floor, a method-version change, a zero line, an index 1.0×. `--graphic-faint`, 1px, `stroke-dasharray: 2 4`. **No decorative grid, ever.** |
| Gridline ends | masked: `mask-image: linear-gradient(90deg, transparent, #000 4%, #000 96%, transparent)`. A gridline that touches the frame reads as a border. |
| Tick label | `readout text-rd-xs`, `--fg-caption`. |
| Series stroke | 1.5px. |
| Confidence band | `--accent`/`--graphic` at 14%, **masked to fade at ±1 half-width** (`.ci-band`, §4.8). Figures only. |
| Data dot | `r: 2.5`, plus `filter: drop-shadow(0 0 1px var(--surface-page))` — a 1px halo of the page colour so the dot separates from the line behind it. |
| Bar | `rounded-xs` at the value end only, 0 at the origin. 10px in a table row, 20px in a figure. |
| Interval on a bar | drawn **on** the bar as a 1px `--fg` cap pair + a `--graphic` span. Never a whisker above it. |
| Null / unmeasured | `url(#hatch-unmeasured)` at full extent + a `readout` label. Never omitted, never zero. |
| Empty | `readout` `NO DATA AT THIS GRANULARITY` centred on a hatched track. |
| Loading | `cell-fill`, staggered. |
| Draw-in | `stroke-dashoffset` from `pathLength` to 0 over `--dur-draw`, once, on first intersection, suppressed by `useAnimateOnce`. |
| Colour mapping | **Categorical → the five assistant hues. Sequential → one hue's lightness ramp. Hue is never spent on rank.** A 6-brand share chart is `--accent` for the subject and `--graphic`/`--fg-faint` for the rest; the ranking is carried by position and length, which is what the data means. |

### 7.3 `<Figure>` — the contract, and the register

`ChartFrame`'s **required caption is the single best rule in the current codebase.** It survives,
and it carries more:

```tsx
export type Caption = {
  n: number;                 // effective sample size — cannot be omitted
  uncertainty: string;       // THE METHOD: "95% interval, cluster bootstrap over scenarios (480 draws)"
  note?: string;
};

export function Figure({ title, aside, caption, id, children }: {
  title: string; aside?: ReactNode; caption: Caption; id: string; children: ReactNode;
}) { /* … */ }
```

`uncertainty` carrying the *method* rather than a bare string is what makes a figure citable rather
than merely annotated.

**Numbering is pure CSS counters — zero JS, correct under RSC streaming:**

```css
@layer base {
  main { counter-reset: figure; }
  figure { counter-increment: figure; }
  figure > figcaption .fig-no::before { content: "Fig. " counter(figure); }
  .fig-register li { counter-increment: figure-reg; }
  .fig-register { counter-reset: figure-reg; }
  .fig-register li::before { content: "Fig. " counter(figure-reg) " — "; font-family: var(--font-mono); }
}
```

The number renders **in the rail** on ≥1200px and inline in the caption below it. Every page ends
with a **figure register**: a compact list of that page's figures with their number and *n*, each
anchor-linked to `#fig-<id>`. `/brands/[slug]` carries six. **The register is how you cite a page**,
and it is the cheapest authority signal available.

The caption block, in full:

```tsx
<figcaption className="mt-3 border-t border-rule-faint pt-2.5">
  <span className="readout text-rd-sm fig-no" />
  <p className="readout text-rd-xs mt-1">
    N_EFF {count(caption.n)} · {caption.uncertainty.toUpperCase()}
  </p>
  {caption.note && <p className="mt-1.5 text-sm text-fg-caption">{caption.note}</p>}
</figcaption>
```

Note `text-fg-caption`, not `text-fg-faint`. That one token is the caption inversion.

### 7.4 What each existing chart becomes

| Today | Becomes |
|---|---|
| `ShareBar` (152 ln, 23 call sites, counts characters to guess text width) | **`RankedBars`** — `@visx/scale` `scaleLinear` + `@visx/text` `<Text width>`. The 8 lines of character counting and the `--bar-value-fit` escape hatch both disappear. Still a Server Component. ~70 lines. |
| `Sparkline` (53) | `@visx/shape` `LinePath` + `curveMonotoneX`, terminal dot `r: 2.5` in `--accent` with the page-colour halo. **The invariant that the last point equals the printed headline stays enforced by `verify-corpus`.** |
| `IntervalSeries` (137, HTML labels overlaid on a stretched SVG) | `AreaClosed` (band, `.ci-band`) + `LinePath` + `AxisBottom` + a `<Line>` at the method change labelled `PILOT 0.3 → 0.4` in `readout`. The percentage-overlay hack dies. The **one** client-wrapped chart besides the hover layer. |
| `FunnelRail` (52) | Four `<Bar>`s on one `scaleLinear`. **The `null` *Bought* stage renders at full width in `url(#hatch-unmeasured)` labelled `NOT MEASURED — WE DO NOT SEE PURCHASES`.** It is the most important object on the homepage. |
| `PlatformSplit` (62) | Five bullet charts: `--graphic` track, accent-or-neutral bar, a 2px `--fg` baseline tick at the cross-platform share, index as a `num` readout (`1.24×`). |
| `SubstitutionMatrix` (74) / `IntentGrid` (71) | **Stay real `<table>`s** — colour reinforces the number rather than replacing it, and that was the right call. §7.6. |
| `ReasonProfile` (99) | Diverging `BarStackHorizontal` with a `--rule` zero line; wins right in `--accent` at 35% fill with a 1px accent cap, losses left in `--graphic`. **Each row is tagged with its `REASON_OWNER` in a `readout` column** — the owner mapping is load-bearing product IP and it deserves to be visible, not a tooltip. Visually-hidden equivalent table preserved. |
| `StabilityDist` (58) | Three-bucket histogram; the bucket containing the overall figure gets the accent. |
| `HeadToHead` (in-page) | **`StackedPair`** — one stacked bar where the "someone else won" segment is `--graphic` and **as wide as it really is**: 377 of 1,188 for Nike vs Hoka is a third of the bar and it must look like a third. |
| `ChartFrame` (71) | `Figure` (§7.3). |

### 7.5 `<ChartHover>` — the one new capability

A shared client island (`@visx/tooltip` + `@visx/event`) mounted *beside* the server-rendered SVG and
absolutely positioned over it. 60 lines for all 12 charts.

- 1px `--graphic` crosshair on the value axis, with a 40px radial mask around the pointer.
- A tooltip on `bezel` + `--shadow-pop` **+ `--shadow-punch`**, carrying `readout` label / `num`
  value / `readout` interval. `--shadow-punch` is what lets it sit over a dense SVG without a heavy
  panel hiding four data points to show one.
- **Keyboard-reachable**: every data point is a `<g tabindex="0" role="button" aria-describedby>` in
  the SSR'd SVG, so arrow keys walk the series and the tooltip follows focus.

The `.crosshair` class that has existed in `data.css` with nothing behind it finally gets an
implementation.

### 7.6 The matrices — capped heat plus a baseline bar

Both stay `<table>`s with `<caption>`, `scope`, the number in every cell, the hatched diagonal, and
every cell a link.

What changes: the heat tint **stops at `--heat-6`**, which is the last step at which `--fg` still
clears **8.36:1** on the tinted cell (dark) / **8.51:1** (light). Magnitude beyond step 6 is drawn as
a **solid `--accent` bar along the cell's baseline**, 2px tall, width proportional to the remainder.

```tsx
<td className="relative px-2 text-right" style={{ background: `var(--heat-${step})` }}>
  <span className="num text-n5 text-fg">{pct(v)}</span>
  {over > 0 && (
    <span aria-hidden className="absolute inset-x-1 bottom-0 h-[2px] bg-accent"
          style={{ transform: `scaleX(${over})`, transformOrigin: "left" }} />
  )}
</td>
```

This guarantees the number in every cell stays legible in both themes and that the matrix survives
being printed in greyscale — which, for a benchmark that publishes a citable badge, is a
requirement and not a nicety.

### 7.7 `DecisionField` — the oscilloscope band

The concept survives untouched; the rendering is rebuilt. `components/hero/DecisionField.tsx` keeps
its deterministic PRNG, typed arrays and solved geometry; **only the draw call and the framing
change.**

- **Shape:** not a centred square. A full-bleed band, **280px tall (200px on mobile)**, running edge
  to edge, masked to transparent at both ends by 96px.
- **Baseline:** a 1px `--rule` line under the columns with mono tick labels beneath — the brand slug
  at `text-rd-xs` and the count under it. **The columns now have an axis, so they read as a
  measurement rather than as noise.**
- **Additive compositing.** `ctx.globalCompositeOperation = "lighter"`, each dot 1.5px at
  `devicePixelRatio`-aware size with a glow at **1.6× the dot size**, so a dense column accumulates
  real luminance and *glows brighter*. That is what turns 7,766 marks from grey static into a
  measurement. Flat dots were the audit's complaint and platform banding alone does not fix it.
- **Colour:** `--graphic` at 55% for every brand, the leader's column at `--accent` 70%, platform
  banding at **35% chroma of the re-spaced platform hue** (§2.2) — enough to see the striations, not
  enough to make confetti. The re-spacing is a *precondition*: at the old 16°/ΔL 0.05 spacing the
  banding is invisible and this fix does not work.
- **State line:** a `readout` line above the field that ticks
  `SETTLING… 4,182 / 7,766` → `SETTLED · N=7,766 · 321 SCENARIOS × 5 ASSISTANTS × 2 WORDINGS × 3 REPEATS`.
  The animation becomes a readout of itself.
- **Perf, all required:** `devicePixelRatio` clamped to 2 · `OffscreenCanvas` where available ·
  suspended by `IntersectionObserver` with `rootMargin: "600px 0px"` · under
  `prefers-reduced-motion` or `navigator.connection?.saveData`, paint the sorted end state once and
  never animate. (Reduced-motion settling on first paint is already implemented — keep it.)
- **Prop contract, frozen so `app/page.tsx` and this file can be built in parallel:**
  `{ columns: { brandId: string; label: string; marks: Uint8Array }[]; height?: number; leader: string }`.

---

## 8. PAGE BLUEPRINTS

Container `max-w-(--container-wide)`, gutters `px-5 / md:px-8 / lg:px-12`, and an inner content
inset of 24px (`--inset`) that all body text is indented by. Section rhythm is `--band-y`.
**Everything is left-aligned.** The centred hero column is the single most generic AI landing-page
layout that exists and it is what the audit found in `audit/home.png`.

### 8.1 The chrome that is on every route

```
┌ 52px  MASTHEAD   sticky · bg-page/72 · backdrop-blur-[14px] saturate-[1.6] ┐
├ 28px  DATELINE   sticky · PILOT 0.4 · RUN-2026-09-18-A · 18 SEP 2026 ·     │
│                  RUNNING SHOES, US · EXAMPLE DATA          (22px scrolled) │
├  2px  FIELD RESIDUE   this route's slice of the corpus, in its own colours │
├────────────────────────────────────────────────────────────────────────────┤
│                                   …                                        │
├ 26px  READOUT RAIL  fixed bottom · N_EFF · STABILITY · ⏺ GATES · AS OF     ┘
```

**The provenance split is deliberate.** INSTRUMENT pinned all of it to the bottom; EDITORIAL put it
under the masthead. Both are right about different halves:

- **Above the fold, in the dateline:** the *edition* — method version, run id, run date, category +
  market, and the `EXAMPLE DATA` mark. `EXAMPLE DATA` is **ethical copy** per `lib/api.ts`, not
  chrome, and a reader must not have to scroll to find it. A publication of record states its
  edition where you read it first.
- **Fixed at the bottom, in the readout rail:** the *live gauges* — `N_EFF 821`,
  `STABILITY 72.8%`, `⏺ GATES: HOLD`, `AS OF 18 SEP 2026`. These are instrument state, they update
  per scope, and they belong on a status line.

`Dateline` is `components/chrome/ProvenanceStamp.tsx` — currently dead with zero call sites —
promoted to permanent chrome. On `/dashboard/*` it swaps the category for the account:
`ON · 4TH OF 6 · 12.4% ± 1.9`.

```tsx
// components/chrome/ReadoutRail.tsx — Server Component
<div className="readout-rail fixed inset-x-0 bottom-0 z-(--z-footer) h-(--readout-h)
                border-t border-rule-faint bg-page/80 backdrop-blur-[10px]">
  <dl className="mx-auto flex h-full max-w-(--container-wide) items-center px-5
                 readout text-rd-xs
                 [&>div]:flex [&>div]:items-center [&>div]:gap-1.5
                 [&>div]:border-r [&>div]:border-rule-faint [&>div]:px-3
                 first:[&>div]:pl-0 last:[&>div]:border-r-0">
    <Field k="N_EFF"     v={count(meta.effectiveN)} />
    <Field k="STABILITY" v={pct(meta.stability)} />
    <GateField passed={meta.gatesPassed} />           {/* --flag on HOLD, --accent on PASS */}
    <Field k="AS OF" v={shortDate(meta.runDate)} className="ml-auto" />
  </dl>
</div>
```

`GATES: HOLD` carries `--flag`; one `⏺` with `animate-tick` (1.1s `step-end` — a caret blink, never
a pulse). Below 768px the rail collapses to `N_EFF · GATES` and the rest moves into a `Drawer`
behind a `⌄`. **It must never grow a second line.**

**The masthead**, left to right: `CHOSEN` wordmark (Inter 590, `-0.02em`, 15px) with a 4px
`--accent` square after it — the site's only logo mark · a 1px×16px divider · five nav links
(`text-sm`, `--fg-secondary` → `--fg` on hover; `aria-current` gets a 1px `--accent` underline at
`bottom: -1px`, **never a pill**) · then right-aligned: the ⌘K key cap, `ThemeToggle`, `Dashboard`
(ghost), `Founding study →` (invert fill, `rounded-md`, 32px). `border-b border-transparent`
becoming `border-rule-faint` once `<html data-scrolled>` is set by one 12-line passive listener at
threshold 40px.

**⌘K is the navigation.** On an instrument you address a target; you do not browse to it. The
palette indexes 6 brands, 5 platforms, 12 clusters, 15 pairs, 8 report editions, 4 articles, 24
prerendered decisions, every metric definition, every reason and constraint code, plus verbs
(`compare hoka nike`, `open run-2026-09-18-a`, `go dashboard/why`). **This is what lets the masthead
be 52px instead of a two-row panel with two mega-menus.**

```tsx
<button className="cmdk-trigger group interactive inline-flex h-8 items-center gap-2 rounded-md
                   border border-rule bg-card/60 px-2.5 pr-1.5 text-sm text-fg-faint
                   hover:border-rule-strong hover:text-fg-secondary">
  <Search size={13} strokeWidth={1.5} />
  <span className="pr-8">Search the index</span>
  <Kbd>⌘K</Kbd>
</button>
```

### 8.2 `/` — homepage. Nine sections, ~4.5 screens

**§00 Masthead + dateline** — §8.1. No field residue on `/`; the full field is 200px below.

**§01 Hero** — `grid-cols-12 gap-8`. Headline in cols 1–7, readout block in 9–12.
*Left:* eyebrow `INDEPENDENT BENCHMARK · RUNNING SHOES · UNITED STATES` (`readout text-rd-sm`) ·
H1 at `text-d1` (72px) weight 510, `max-w-[18ch]`, balanced: **"Which shoe is the AI actually
picking?"** — set in **Inter, roman. There is no italic serif clause, and the font file cannot
produce one.** · deck at `text-lg` `--fg-secondary` `max-w-[52ch]` · then two controls on one row:
the ⌘K search (full-width, 40px) and `See the full index →`.
*Right — the readout block:* the one element on the page at `rounded-2xl`, `bezel`, `p-5`. Four rows
separated by `--rule-faint`, each `readout` label left / **`figure-numeral` value right**:

```
EVALUATIONS          9,630
VALID DECISIONS      7,766
EFFECTIVE SAMPLE       821
CHOICE STABILITY     72.8%
```

These are the **four** `@number-flow/react` instances on the entire site; they count from 0 once, on
first paint, over 900ms, suppressed by `useAnimateOnce`. Below them a `--rule` hairline and one
`readout text-rd-xs` line: `EXAMPLE DATA · NOT REAL BRAND PERFORMANCE`.

**§02 The Decision Field** — full-bleed, `mt-16`, 280px, §7.7. `figcaption` beneath in `readout`:
`ONE DOT = ONE DECISION · 7,766 DOTS · COLOUR = THE ASSISTANT THAT PICKED`, with the five-dot
`PlatformLegend` right-aligned on the same line. This is `Fig. 1`.

**§03 The standings** — *with no intervening section.* The instrument's primary output appears one
scroll from the top. Full-width table, `--row-h` rows, sticky `<thead>` at `top-(--chrome-h)`:

| gutter | Brand | Choice share | 12 weeks | 30-day | Shortlisted | Wins when shortlisted | Repeats |
|---|---|---|---|---|---|---|---|
| `01` + tick | name + one-line position | `<Measure>` + underline-bar | `<Sparkline>` | `<FloorGauge>` | `%` | `%` | `%` |

**Three `<TieBracket>`s are visible here**, because three of five adjacent pairs are unseparable this
cycle, and they should be the first thing a visitor notices. Row hover: `bg-hover`, nothing moves,
the brand name goes `--fg`. The brand cell is wrapped in `<ViewTransition name={'brand-'+slug}>`.
`<caption>` above the table in `readout text-rd-sm`. This is `Fig. 2`.

**§04 "Mentioned is not chosen"** — the argument, drawn once, big. H2 `text-d3` `max-w-[20ch]`. Left:
two short paragraphs at `text-md max-w-[48ch]`. Right (cols 6–12): `Fig. 3`, the leader's funnel at
full size — **Named → Shortlisted → Picked → Bought**, where *Bought* is a full-width hatched bar
labelled `NOT MEASURED — WE DO NOT SEE PURCHASES`. **That hatched bar is the most important object
on the homepage and it is the only thing in this system that is bigger than it needs to be.**

**§05 Five assistants, five temperaments** — a 5-column row separated by **hairlines rather than
gaps** (`border-right` on each, `padding-inline`, first and last flush — no cards). Each column:
`PlatformDot` + name (`text-d7`), `<Measure>` of its no-answer rate, one sentence of temperament,
three `readout` rows (`NO ANSWER / INVALID PICK / REPEATS`). **The three failure modes stay
separate; there is never a composite quality score.** Collapses to a `scroll-aware-x` strip below
`md`. This is `Fig. 4`.

**§06 What we will not claim** — the trust section rendered as an **instrument self-test**. A `bezel`
panel with a mono two-column `<GateList>`, each row `PASS` (accent) or `HOLD` (flag), plus the
detection floor and the limitations count. It looks like a POST screen and it is entirely real data
from `lib/api.ts`. Beneath it, `<ExampleDataStamp>` as a bordered `readout` block with the hatch at
6% behind it.

**§07 Latest edition + research** — two columns on one hairline. Left: the current report's *derived*
headline at `text-d5`, its standfirst, `Read the 2026-W38 edition →`. Right: the four articles as
**hairline-separated rows, not cards** — date in `readout`, title at `text-d7`, reading time
right-aligned. Hover tints the row only.

**§08 Prefooter** — `mt-40`. One line at `text-d3 max-w-[24ch]`, one invert button, one ghost link.
No card, no gradient, no illustration.

**§09 Footer + figure register** — a 6-column grid with `gap: 0`, columns separated by their own
`padding-inline` so the grid lines land on the page grid. Column heads `readout text-rd-sm`; links
`text-sm text-fg-secondary`. Above the base row: the **figure register** (`Fig. 1–4` with their *n*,
anchor-linked). Base row: `© 2026 CHOSEN` left, the colophon right in `readout`.

**Above the fold at 1440×900:** masthead, dateline, hero, and the top of the Decision Field.
**One scroll gets you the standings.** That is the correct priority for an instrument, and the
opposite of the current page, which spends two screens before showing a number.

### 8.3 Archetype A — the index table (`/index`, and the pattern for every ranking)

Stays a **server-rendered `<table>` with URL-state `<Link>` filters**: crawlable, no hydration, and
`?platform=&cluster=&sort=` stays a public view. What changes:

- `<thead>` `sticky top-(--chrome-h)`, `bg-band/92 backdrop-blur-[12px]`, `border-b border-rule`.
  Sort links are `<Link>`s with a 11px `lucide` arrow that renders only on the active key.
- `[data-density="comfortable"]`; rows are `--row-h`.
- The measurement gutter (§4.9) is column 1; the underline-as-bar is in the share column.
- Filters become a Radix `ToggleGroup` rendered as `<Link>`s via `asChild` — real segmented
  controls, still crawlable, `h-7 rounded-md text-rd`, active state `bg-hover text-fg` with a 1px
  `--accent` bottom rule. On mobile the identical links open in a `Drawer`.
- On `<lg` the table gets `scroll-aware-x`; gutter + brand columns go `sticky left-0 bg-page` with
  `shadow-[8px_0_8px_-8px_oklch(0_0_0/.5)]`.
- Tie rows carry `<TieBracket>` spanning the group **and** `data-tie` on the `<tr>`, which drops the
  row rule between them so they read as one block.
- The **rail** holds the estimation state as an English sentence — *"Estimated across all five
  assistants, over all 321 questions. Sorted by rank. Effective n = 821."* — which is the honest
  replacement for a chip row, plus `Fig. N` and the interval method.
- The table **is** a figure: real visible `<caption>`, a figure number, and an entry in the register.

### 8.4 Archetype B — brand detail (`/brands/[slug]`, six figures)

```
[field residue: this brand's decisions, lit by its dominant assistant]
[ViewTransition target: the brand name morphing in from the index row]
H1 text-d2 · rank as a tie-aware "#02 of 6" · position line text-lg fg-secondary
   right: a bezel readout block, same four-row anatomy as the hero's
──────────────────────────────────────────────────────── hairline
Fig. 1  FunnelRail          │  Fig. 2  IntervalSeries      grid-cols-2 gap-px bg-rule
Fig. 3  PlatformSplit — five small multiples on one hairline-ruled row
Fig. 4  Best / worst scenarios — RankedBars
Fig. 5  ReasonProfile — diverging, each row tagged with its REASON_OWNER
Fig. 6  Substitution row → link into /compare
Products table, with PRODUCT_NAMING_NOTE carried verbatim in a readout block above it
FIGURE REGISTER — six entries, each with its n, anchor-linked
```

`grid-cols-2 gap-px bg-rule` is the cheap exact trick: **the gap *is* the hairline.** The page sets
`--lux-hue` from the brand's dominant assistant, so a brand that wins mostly on Claude sits in a
faintly amber-lit room — a real fact about the data expressed as light.

### 8.5 Archetype C — dashboard (`/dashboard/*`)

```
┌ 52px masthead (SiteHeader variant="app", no CTA, adds an account chip)      ┐
├ 28px dateline (ON · 4TH OF 6 · 12.4% ± 1.9)                                 │
├ 2px  field residue (this account's decisions)                               │
├──────────┬──────────────────────────────────────────────────────────────────┤
│ 232px    │ content · max-w-[1120px] · px-8 · py-7                           │
│ RailNav  │                                                                  │
├──────────┴──────────────────────────────────────────────────────────────────┤
└ 26px readout rail (+ ACCOUNT: ON · SCOPE: 1,284 DECISIONS)                  ┘
```

**`--rail-w` is 232px and it is the same 232px, in the same place, as the public marginalia rail.**
Crossing `/` → `/dashboard` the eye never re-learns the page. That is the single structural answer
to "must serve a marketing surface and a dense data surface."

- `data-density="compact"` on the shell. **That is the entire dashboard theme.** `terminal.css`
  (1,488 lines) disappears into four custom-property overrides.
- Rail: `bg-band border-r border-rule-faint`. Three groups with `readout text-rd-xs` heads
  (`POSITION / EXPLORE / ACT`). Items `h-8 rounded-md px-2.5 text-sm gap-2.5` with a 14px `lucide`
  icon at `stroke-width: 1.5`. Active: `bg-hover text-fg` **plus a 2px `--accent` bar inset-left at
  `-left-px`** — the only accent in the chrome.
- Panels are `bezel rounded-lg p-4` with a real `<PanelHead>`: title `text-d7`, a `readout` meta
  line, and a right slot for a `Select` or `ToggleGroup`.
- The metric row is **not** six flat stats — which `docs/18-anti-slop.md` bans by name as the
  hero-metric template, and which the dashboard currently ships anyway. It is one `bezel` strip
  divided by hairlines, each cell `readout` label / `num text-n3` value / `<Measure>` track, with
  the account brand's own cell carrying the accent. **The value is 17–24px, not 48px.** Resist the
  giant number.
- `/dashboard/decisions` and `/decisions` use `@tanstack/react-table` in a `next/dynamic` client
  island for column pinning and sizing; everything above the table stays RSC.
- `/dashboard/calibration` — the honest empty state — is the best page in this system. It renders as
  an instrument with nothing connected: three `bezel` panels at 55% opacity behind
  `url(#hatch-unmeasured)`, a `readout` line `NO SIGNAL · 0 CONNECTED SOURCES`, and the three
  connection routes as the only live elements.

### 8.6 Archetype D — editorial / methodology (`/methodology`, `/about`, `/research/[slug]`)

**No bezels. No cards. Hairline rules and whitespace.** This is where the editorial discipline is
law, because 18 routes will otherwise drift back into a card grid.

```
[dateline + residue]
Rail (232px, sticky):  THE METHOD          ← rubric, mono, links, matches the nav string exactly
                       Fig. 3
                       n = 7,766
                       eff. n = 821
                       95% interval, cluster
                       bootstrap over scenarios
                       (480 draws).
                       ¹ ² ³  ← footnotes
Field:  H1 text-d2 · lede text-lg 38ch
        .prose-measure body at 62ch, text-wrap: pretty, hanging-punctuation: first last
        <Figure> blocks separated by --color-rule with --band-y of air between,
        each one full field width — NO two figures share a row below 1280px
        FIGURE REGISTER
```

Below `--rail-min` (1200px) the rail's children **reflow inline** — a `RailNote` renders as a
`<p class="text-sm text-fg-caption">` directly under the thing it annotates. The metadata is never
lost; it just stops being marginal. **The collapsed state gets designed as carefully as the desktop
state**, not treated as a fallback.

Rubrics are department names from the site's own IA, they are links, and they match the nav string
exactly. They are **not** the decorative kickers `docs/18-anti-slop.md` bans, and the distinction has
to be held in review or it drifts back into "INTRODUCING".

### 8.7 Archetype E — comparison (`/compare/[pair]`, and `/decisions/[id]`)

`/compare/[pair]`: two `<Figure>`s — overall pick rate with intervals, and *who took the decisions
where they met* — with `otherWins` kept visible as a `<StackedPair>` segment so it never reads as a
two-horse race.

`/decisions/[id]` is **where the mono voice takes over.** Provenance is a two-column hairline-ruled
`<DL>` in `ident`. The prompt is a `bezel` block at `text-md` on `--surface-band`, quoted, with a
copy button (`sonner` confirms). The **mention list vs the shortlist** — the thing a visibility tool
structurally cannot produce — is two columns separated by a full-height 1px rule with a count under
each header, which is the product's whole thesis rendered as layout. The pick is the one accent
object on the page. Constraint checks are `PASS`/`FAIL` rows, `--flag` on a fail, with
`url(#hatch-invalid)` behind the whole block if the pick was invalid.

---

## 9. MIGRATION PLAN

**Ordered, parallelisable, file-scoped.** No two tasks in the same wave touch the same file. Waves
run in order; tasks inside a wave run concurrently. Every task states its accept command and every
accept command is machine-checkable.

**The two systems live side by side through Wave 2.** `app/globals.css` keeps importing
`app/styles/*.css` *after* the Tailwind layers until Wave 5, so nothing breaks while 30 routes are
converted. That is the only safe way to delete 7,619 lines across 30 routes, and it is why the two
densest surfaces are built first — the system gets falsified at route 2, not at route 28.

### Wave 0 — foundation (must land alone, in one commit)

| id | title | files | accept |
|---|---|---|---|
| **T1** | Tailwind bootstrap + all three token layers | `app/globals.css`, `app/styles/tokens.css` (delete), `app/layout.tsx`, `next.config.ts`, `package.json` | `npm run build` green · `node -e "…"` confirms `--surface-page` resolves · every existing route still renders (`node tools/audit.mjs`) |

T1 adds `@import "tailwindcss"` + `@theme` + `@theme inline` + `@layer base`, installs
`next-themes`, and **keeps the eight legacy `@import`s below the new layers** so specificity still
favours the old system. Nothing should look different after T1. That is the point.

### Wave 1 — primitives (4 agents, no shared files)

| id | title | files | depends | accept |
|---|---|---|---|---|
| **T2** | Fonts: digits-only Newsreader subset, `fonts.ts` rewrite | `app/fonts.ts`, `app/fonts/newsreader-figures.woff2`, `scripts/build-figure-font.sh`, delete 2 `.woff2` | T1 | `npm run build` · the subset is <20 KB · `document.fonts.check("300 56px NewsreaderFigures")` true |
| **T3** | `cn()` + `components/ui/*` (24 primitives) | `lib/cn.ts`, `components/ui/**` (new) | T1 | `npm run typecheck` · a Storybook-free smoke route renders every variant |
| **T4** | `components/instrument/*` (17 components) | `components/instrument/**` (new) | T1 | `npm run typecheck` · `Measure` renders a `null` interval as the readout note |
| **T5** | Tool re-point: contrast ΔL/Δh check, depth blur allowlist, JS budget, type-rung lint | `tools/contrast.mjs`, `tools/depth.mjs`, `tools/audit.mjs`, `tools/type-rungs.mjs` (new) | T1 | each tool runs and exits 0 on the *unconverted* site with its new checks `--only`-scoped off |

### Wave 2 — the shell and the two densest surfaces (4 agents)

| id | title | files | depends | accept |
|---|---|---|---|---|
| **T6** | Chrome: masthead, nav, palette, mobile nav, theme toggle, footer, shell | `components/chrome/{SiteHeader,NavLinks,NavMenu,CommandPalette,MobileNav,ThemeToggle,SiteFooter,PageShell,Breadcrumb,SmoothScrollAfterLoad}.tsx`; delete `BrandSearch.tsx` | T3 | `node tools/ux.mjs` green (nav, focus, keyboard, menus, tap targets) · ⌘K opens and routes |
| **T7** | Dateline + readout rail + field residue | `components/chrome/{Dateline,ReadoutRail,FieldResidue}.tsx`; delete `ProvenanceStamp.tsx` | T4 | `EXAMPLE DATA` visible at 1440×900 without scrolling · residue strip ≤1.5 KB gz |
| **T8** | `Figure` + `Plot` + `HatchDefs` + the visx RSC smoke test | `components/charts/{Figure,Plot,HatchDefs}.tsx`, `components/charts/index.ts` | T3 | **a visx chart renders in a Server Component with zero client JS** (this is the go/no-go for §1.6.4) · caption type is `{n, uncertainty, note?}` and required |
| **T9** | `/index` table + filters | `components/index-view/{IndexTable,IndexFilters,categories}.tsx`, `app/index/page.tsx` | T3, T4 | `node tools/semantics.mjs --only /index` · sort/filter URLs unchanged · no-JS render still correct |

### Wave 3 — charts (4 agents, one file each, no overlap)

| id | title | files | depends | accept |
|---|---|---|---|---|
| **T10** | `RankedBars` (was `ShareBar`, 23 call sites) + `Sparkline` | `components/charts/{RankedBars,Sparkline}.tsx` | T8 | `npm run verify:corpus` (the sparkline-equals-headline invariant) · character-counting code gone |
| **T11** | `IntervalSeries` + `ChartHover` | `components/charts/{IntervalSeries,ChartHover}.tsx` | T8 | keyboard walks the series · tooltip has `--shadow-punch` · band uses `.ci-band` |
| **T12** | `FunnelRail` + `PlatformSplit` + `BulletTrack` + `StabilityDist` | `components/charts/{FunnelRail,PlatformSplit,BulletTrack,StabilityDist}.tsx` | T8 | the `null` *Bought* stage renders hatched and labelled, never as 0 |
| **T13** | `SubstitutionMatrix` + `IntentGrid` + `ReasonProfile` + `StackedPair` | `components/charts/{SubstitutionMatrix,IntentGrid,ReasonProfile,StackedPair}.tsx` | T8 | heat capped at `--heat-6` · `--fg` ≥8:1 on every cell · `REASON_OWNER` visible as a column · hidden equivalent table preserved |

### Wave 4 — surfaces (5 agents)

| id | title | files | depends | accept |
|---|---|---|---|---|
| **T14** | `DecisionField` rendering (additive compositing, axis, state line) | `components/hero/DecisionField.tsx` | T1 | 60fps at 1440 on a mid-tier laptop · reduced-motion paints settled · **prop contract unchanged** (§7.7) |
| **T15** | Homepage | `app/page.tsx` | T4, T7, T10, T12 | ≤4.5 screens · 3 tie braces visible · **≤45 KB gz app JS** · standings above 1.2 screens |
| **T16** | Dashboard shell + rail + the 9 dashboard routes | `components/dashboard/**`, `app/dashboard/**` | T3, T4, T6 | `data-density="compact"` is the only difference from public · rail is 232px |
| **T17** | Ledger: `RecordRow`, `RecordCard`, `/decisions`, `/decisions/[id]` | `components/ledger/**`, `app/decisions/**` | T3, T4 | mention-vs-shortlist is two ruled columns · ≤18 KB gz |
| **T18** | Brand + platform + intent + compare routes | `app/brands/**`, `app/platforms/**`, `app/intents/**`, `app/compare/**` | T10–T13 | six numbered figures + a register on `/brands/[slug]` · `--lux-hue` set per route |

### Wave 5 — editorial, print, and the deletion (4 agents)

| id | title | files | depends | accept |
|---|---|---|---|---|
| **T19** | Editorial routes + prose craft + footnotes + `Rail` | `app/{about,methodology,developers,partners,badges,research}/**`, `components/editorial/**` | T3 | 62ch measure · `prose` scoped to article bodies only · **zero bezels on these routes** |
| **T20** | Reports + movers | `app/reports/**`, `app/movers/**` | T10, T12 | `basis: carried` cells hatched · watched-not-called drawn against its own floor |
| **T21** | `app/print.css` + the print pass | `app/print.css`, `app/globals.css` (one `@import`) | T15, T18 | a printed `/brands/on` carries figure numbers, the register, expanded URLs and margin notes |
| **T22** | **Delete `app/styles/*` (7,619 lines) and the 17 dead components** | `app/styles/**` (delete 8), `components/{layout/Surface,motion/*,editorial/{Card,RowList,Callout},data/{PlatformChip,ReasonCodeTag,DeltaFlag,MetricCell},hero/FunnelScene,dashboard/PanelHead}.tsx` | T15–T21 | `npm run verify` green · `rg "app/styles"` returns nothing · `node tools/depth.mjs` reports **zero** objects painting their own ground |

### Wave 6 — the gates

| id | title | accept |
|---|---|---|
| **T23** | Full verification sweep at 1440 / 1100 / 390 | every command in §10, all green |

**Parallelism summary:** 23 tasks, max 5 concurrent, longest chain
T1 → T3 → T8 → T13 → T18 → T21 → T22 → T23 (8 deep).

---

## 10. ACCEPTANCE

Nothing is "done" because an agent says so. Every task above names a command; here is what those
commands are and what they must print.

### 10.1 The always-green baseline

```bash
npm run verify     # typecheck + lint + vitest (1,768 lines) + cargo test
                   # + verify:corpus + verify:engine + build
```

**This must be green at the end of every single task**, not at the end of the migration. The Rust
engine independently re-scores the exported corpus; if a UI change moves a number, this catches it.

### 10.2 The browser sweep — existing tools, re-pointed not rebuilt

```bash
npm run build && npm start &
node tools/audit.mjs                 # every route, 1440×900: non-200, dev overlay, invisible
node tools/audit.mjs --mobile        #   elements, horizontal overflow, console/hydration errors
node tools/audit.mjs --width 1100    # the rail-collapse boundary — do not skip this one
node tools/ux.mjs                    # nav, focus, keyboard, menus, URL state, tap targets
node tools/semantics.mjs             # breadcrumbs, table roles, figures, duplicate announcements,
                                     #   hand-written counts vs data, no-JS render
node tools/contrast.mjs              # composites the real paint stack off the running DOM
node tools/depth.mjs                 # objects painting the same colour as their ground
```

These catch real things and they are re-pointed, not deleted. `tools/_routes.mjs` is the single
route list all five import — leave it alone.

### 10.3 Four new checks, and exactly where they go

**(a) `tools/contrast.mjs --series` — the platform-palette rule, run not asserted.**
Reads the five `--pf-*` values off the running DOM in both themes, converts to oklch, and fails on:

```
• any pair with ΔL < 0.10                       (the Gemini/Perplexity defect, ΔL 0.05 today)
• any pair with Δh < 40°                        (16° today)
• any series < 40° from --accent                (43° in this system)
• any series < 3:1 against the ground it is actually painted on
```

This is the check SIGNAL claimed and then violated in its own table
(`ChatGPT L0.82/h195 vs Perplexity L0.88/h215` is ΔL 0.06 / Δh 20). Running it is the point.

**(b) `tools/depth.mjs` — keep the blur check, add an allowlist.**
The current rule fails the build on *any* `filter: blur()` above 0px. That is the ban-instead-of-
replace reflex the audit blames for the flatness. The real invariant is narrower and stricter:

```
FAIL   filter: blur() on any element whose text content matches /\d/
FAIL   filter: blur() on anything inside a <tr>, <td> or [role="row"]
FAIL   filter: blur() on any element at rest that is not [data-blur="ci"]
PASS   filter: blur() on [data-blur="ci"]           — the confidence band, figures only
PASS   backdrop-filter                               — already exempt today; leave it exempt
```

`data-blur="ci"` is emitted by exactly one component (`.ci-band`, §4.8), so the allowlist cannot
spread. The three existing checks (`flat`, `covered`, `objectCount`) are unchanged.

**(c) `tools/audit.mjs --budget` — the client-JS ceiling.**
Adds a `page.on("response")` collector over `/_next/static/**/*.js`, subtracting the framework
chunks and comparing app-authored transfer size:

```
/                       ≤ 45 KB gz
every other public route ≤ 18 KB gz
/dashboard/*            ≤ 90 KB gz   (TanStack island, dynamically imported)
```

Today app-authored client JS is **0.7 KB gz on every route.** This system adds cmdk, NumberFlow,
Radix NavigationMenu, vaul, sonner and a chart-hover island. Without a number in a tool this
regresses silently and the RSC-first win — the one genuinely good thing about the current charts —
is lost by attrition. Dynamic-import the palette and the Field below the fold on every route
except `/`.

**(d) `tools/type-rungs.mjs` — the four-rung lint.** Walks every route's computed styles and fails
a route that uses fewer than four distinct `font-size` rungs, or that never sets anything at
`--text-d5` (24px) or above. Prints the rung histogram so the failure is actionable. The audit's
finding was precisely that a nine-rung ladder existed and the site stood on two rungs near the
floor.

### 10.4 The visual gate

Playwright screenshots at **1440 / 1100 / 390**, both themes, on `/`, `/index`, `/brands/on`,
`/dashboard`, `/methodology`, `/decisions/[id]`, plus one **printed PDF** of `/brands/on`.
**Reviewed by eye.** A screenshot diff is not a design review; someone has to look at it and judge
whether the page reads as an instrument. The specific things to look for, in order:

1. Are there **three visible tie braces** on the homepage standings, and are they the first thing
   you notice after the headline?
2. Is the `±1.4 PTS · N_EFF 764` line **darker than the body prose next to it**? If it is the
   faintest thing on screen, the caption inversion did not land.
3. Does the Decision Field read as a **measurement with an axis**, or as static?
4. Do the five platform bands **separate in a greyscale screenshot**? Take one and check.
5. Is there **exactly one light position** on the page, or does each card light its own corner?
6. Count the accent instances. **One to four.** If it is seven, cut instances — do not change the
   hue.
7. On `/methodology` and `/research/[slug]`: **zero bezels.** If a card appeared, it is a
   regression.

### 10.5 Per-task accept commands, verbatim

```bash
# T1
npm run build && node tools/audit.mjs
# T2
npm run build && ls -l app/fonts/newsreader-figures.woff2      # expect < 20 KB
# T3, T4
npm run typecheck && npm run lint
# T5
node tools/contrast.mjs --series && node tools/depth.mjs --only blur && node tools/type-rungs.mjs --help
# T6
node tools/ux.mjs && node tools/audit.mjs --mobile
# T7
node tools/semantics.mjs --only words
# T8
npm run build && node tools/audit.mjs --only /brands/asics    # zero client JS on a figure route
# T9
node tools/semantics.mjs --only /index && node tools/audit.mjs --width 1100
# T10–T13
npm run verify:corpus && node tools/contrast.mjs && node tools/depth.mjs
# T14
node tools/audit.mjs --only / --shot /                        # then read audit/root.png
# T15
node tools/audit.mjs --budget --only /
# T16, T17
node tools/ux.mjs && node tools/audit.mjs --budget
# T18
node tools/semantics.mjs && node tools/type-rungs.mjs
# T19, T20
node tools/depth.mjs && node tools/type-rungs.mjs
# T21
node tools/print-check.mjs                                    # PDF has Fig. numbers + register
# T22
npm run verify && rg -n "app/styles" app components | wc -l   # expect 0
# T23
npm run verify && node tools/{audit,ux,semantics,contrast,depth,type-rungs}.mjs
```

---

## 11. RISKS, NAMED

1. **Bright green on near-black is one degree from "hacker terminal."** Mitigation is quantitative:
   the accent appears 1–4 times per page, never on a border, never as a large fill, and the resting
   chrome accent is `signal-600` (`#3dba64`) rather than `signal-400`. If a built page reads retro,
   **cut accent instances; do not change the hue.**
2. **Hue 150 sits ~13° from Profound's mint `#23ffbd`.** Profound uses mint as one of nine
   area-bound accents at label scale, and their brand marks are yellow and purple — but they are the
   direct competitor and this should be eyeballed side by side before the token is locked.
3. **Perplexity's dark series mark is `#e3f5ff` at 17.70:1**, which is within 1.02 of `--fg` and
   *brighter than the accent*. This is forced: a pairwise ΔL ≥ 0.10 rule across five series needs a
   0.40 lightness span, and on a dark ground the floor for a 3:1 mark is ~L 0.545. Mitigation:
   perplexity is never a fill, only a 1.5–2.5px mark, and in any banded area it runs at 35% chroma.
   If it still competes, the honest fix is to relax the rule to ΔL ≥ 0.08 and say so in this
   document — not to quietly ship a violating palette.
4. **Light-theme perplexity is 2.95:1 on `--surface-panel`.** The rule "a plot ground in the light
   edition is `--surface-page` or `--surface-band`, never `--surface-panel`" fixes it, and
   `tools/contrast.mjs --series` enforces it. If the rule is inconvenient somewhere, the fallback is
   a 0.5px `--rule-strong` stroke on the mark, not a chroma bump.
5. **Retiring green-up/red-down breaks a universal convention.** Finance readers expect it. The
   defence is that this product's editorial position is precisely that most movement is *not
   callable*, and colouring direction implies every delta is real. It needs explaining in the UI
   once — the `<FloorGauge>` legend — and it will still surprise people.
6. **visx 4.0.0 under RSC is the single biggest technical unknown.** T8 is the go/no-go and it runs
   before any chart is converted. Fallback: `d3-scale@4.0.2` + `d3-shape@3.2.0` and hand-authored
   `<path>`s — still a ~300-line deletion, but ~2 days more work.
7. **`animation-timeline: scroll()` is Chromium-only** (Firefox behind a flag, Safari partial).
   `--lux` travel and every scroll-aware mask are inside `@supports` with a designed static
   fallback. **Do not polyfill with scroll listeners** — that is how this becomes jank, and it would
   blow the JS budget. The corollary: a scroll mask can never be load-bearing for comprehension, so
   always render the count as well.
8. **`0.5px` hairlines disappear on some non-retina external monitors.** The `min-resolution: 2dppx`
   guard handles it, but `--edge` at 7% white on a 1× display is faint. Verify on a 1080p panel
   before locking `--edge`, and check the hatch at 80/100/125/150% zoom while you are there.
9. **7,619 lines of CSS deleted across 30 routes is a wide blast radius.** Waves 0–2 leave both
   systems alive simultaneously, which is the only safe way to do it, and the two densest surfaces
   are converted first so the system is falsified at route 2 rather than route 28.
10. **`@number-flow/react` 0.6.2 is a web component with declarative shadow DOM inside React 19.**
    Verify hydration and the `role="img"` + `aria-label` path with a screen reader before using it
    anywhere beyond the four hero readings. It is wrapped in one file so replacing it is one file.
11. **The client-JS budget is the thing most likely to silently fail.** cmdk (~6 KB) + NumberFlow
    (~8 KB) + Radix NavigationMenu (~7 KB) + vaul (~5 KB) + sonner (~4 KB) + the header listener is
    already ~30 KB before the Field. `/` is budgeted at 45 KB with the Field dynamically imported.
    If T15 fails its budget, the first thing to drop is NumberFlow, not the palette.
12. **The readout rail costs 26px of viewport on every page forever**, including mobile where it is
    expensive. It collapses to 20px under 768px and must never grow a second line. Combined with the
    52px masthead and the 28px dateline, chrome is **106px** at desktop — verify the standings are
    still reachable in one scroll at 1440×900.
13. **Rubrics look like the banned eyebrows.** `docs/18-anti-slop.md` bans section kickers by name,
    correctly. These are department names in the site's own IA and they are links whose text matches
    the nav string exactly. The distinction is real but it must be held in review or it drifts back
    into "INTRODUCING".
14. **The rail's collapsed state below 1200px is where this design is most likely to degrade** into
    an ordinary stacked page. `node tools/audit.mjs --width 1100` exists specifically for this and is
    not optional.

---

## 12. CONFLICT REGISTER — what was dropped, and why

A direction is defined by its no's. These were live proposals from the losing documents; each one
was considered and rejected for a stated reason. **Do not re-litigate them in a PR.**

| Dropped | From | Why |
|---|---|---|
| **Light-first, paper ground, warm neutrals** | EDITORIAL §1 | Dark-first wins. Light ships as a real edition with real tokens and a real print pass, which collects most of the value. Inverting the whole site is a full re-tune of every chart, the canvas hero and five platform hues — Risk 2 of that document, priced at more than it returns. |
| **"No cards" as a global rule** | EDITORIAL §2 | Kept, but **scoped to prose routes** (§4.3). A panel holding live data on `/dashboard` genuinely floats and should read that way. The global version would have made the dashboard a wall of rules. |
| **"No green"; gain is ink-blue, loss is clay** | EDITORIAL §2 | Rejected because this system does not colour direction *at all* (§2.6 rule 3), which is a stronger answer to the CVD objection than swapping one directional pair for another. Green here means *called*, not *up*. |
| **The serif as the display face; sans never above 24px** | EDITORIAL §4.3 | Rejected. A serif carrying every heading on a measurement instrument reads as a magazine. The serif keeps **one job** (§3.1) and the font file enforces it. |
| **The drop figure / `initial-letter`** | EDITORIAL §5.4 | Rejected as a mannerism. Its job — making the lead number of a page unmissable — is done by `figure-numeral` at `--text-n1`, which is the same idea without the magazine costume. |
| **`@fontsource` `standard` files at 132 KB × 2** | EDITORIAL §4.1 | Rejected at full size; **adopted as a digits-only subset** (~10 KB, one preload). The `opsz` axis is the reason to use the `standard` file and it survives. |
| **No ticking numbers at all** | EDITORIAL §2 | Partially rejected. Capped at **four instances on `/` only**, once per page-load, suppressed by `useAnimateOnce` and reduced-motion. A printed figure is fixed; a figure being *read off the instrument for the first time* is not. |
| **240svh pinned scroll-jacked hero; the Field as the site's light source** | SIGNAL §4.2 | Rejected. Scroll-jacking a measurement tool is wrong, it is the single largest JS cost in either document, and it cannot survive the dashboard. The Field stays a 280px band with an axis (§7.7) and the **residue strip** (§4.5) does the cross-route identity job instead, for ~1.1 KB. |
| **Lenis** | SIGNAL §1.1 | Rejected. ~9 KB against a 45 KB budget for scroll interpolation. `app/layout.tsx` already removed it once with a correct rationale. §5.6 is the replacement. |
| **Volumetric ambient washes + the conic halo on the CTA** | SIGNAL §3.8, §4.0 | Rejected. Hue is data; a coloured bloom behind a button is the exact "2021 gradient blob" line SIGNAL's own Risk 7 warns about, and the CTA here is white-on-black. Grain (§4.10) survives; the washes do not. |
| **Section-dissolve with `filter: blur(6px)` on entrance** | SIGNAL §3.5 | Rejected. Entrance blur is capped at 2px (§5.1) and no section carrying a number may blur at all. |
| **Inverting `depth.mjs` to "no blur except on digits"** | SIGNAL §8 step 10 | Rejected as written; **the invariant was adopted, the implementation was not.** §10.3(b) keeps the check and adds a one-component allowlist, which is stricter than the inversion and looser than the ban. |
| **Confidence rendered as an actual `blur()` on the bar tail** | SIGNAL §3.3 | Rejected in tables, adopted in figures. A 44px row gets `<Measure>`'s hard 3px track; a 20px figure bar gets the masked `.ci-band` gradient. Softness where a digit lives reads as a rendering bug. |
| **`--shadow-lift-3`'s coloured bloom** | SIGNAL §2.4 | Rejected — hue is data. `--shadow-pop` + `--shadow-punch` do the job achromatically. |
| **Dark-only, with light deferred** | SIGNAL §9.9 | Rejected. Light is a real edition because this product gets printed and pasted into decks, and §4.11 is what "printed" actually means. |
| **`@radix-ui/react-separator@1.1.7` / `react-visually-hidden@1.2.3`** | INSTRUMENT §1 | Stale pins. Shipping 1.1.15 and **keeping the already-installed 1.2.11**. |
| **`@utility` nested inside `@supports` / `@media`** | INSTRUMENT §4.6, §5.2 | A compile error in the installed Tailwind 4.3.3. Fixed in every recipe here. |
| **Platform hexes carried forward verbatim** | INSTRUMENT §2.2 | Rejected as a correctness bug, not a taste call. The keep-list protects the *mapping* (Claude = amber, Gemini = blue), not the hex. §2.2 re-spaces lightness and keeps every hue recognisable; `tools/contrast.mjs --series` enforces it. |
| **Captions and the whole readout voice at `--fg-faint`** | INSTRUMENT §3.2 | Rejected — it is the audit's own finding restated, and it contradicts the direction's thesis that uncertainty is the primary visual variable. §2.3 promotes the caption above secondary body. |
| **Per-card hard-coded `--bezel-x/y` corner highlight** | INSTRUMENT §4.5 | Rejected. Four cards lighting four independent corners is physically incoherent. `--lux` (§4.4) is the same cost and one light. |
| **Deleting Newsreader outright** | INSTRUMENT §1 | Rejected — it leaves near-black + Inter 510 + mono caps + one green, which is the most-trodden ground in dev-tool design, and INSTRUMENT's own Risks 1 and 4 admit both halves. §3.1 is the compromise. |
| **Six-card dashboard metric row** | current site | Banned by `docs/18-anti-slop.md` by name, and shipped anyway. §8.5 replaces it with one hairline-divided strip. |

---

## 13. THE ONE-PAGE SUMMARY FOR AN IMPLEMENTER

1. `@import "tailwindcss"`, three token layers, `[data-theme]` via `next-themes`. Dark default.
2. Two fonts plus a **digits-only serif**. Inter 510 for everything, JetBrains Mono for every
   identifier, Newsreader for display numerals ≥40px and nothing else.
3. **Every number is tabular, one decimal, right-aligned.** Every figure carries `n` and its
   interval method, and **the caption is darker than the body.**
4. **One accent, one to four times a page**, meaning *chosen / called / separable / measured*.
   Direction is never coloured. The hatch means *we cannot see this*.
5. **One raised surface (`bezel`), one light (`--lux`), one hairline (`--hair`).** Prose routes get
   neither — rules and whitespace only.
6. **The measurement gutter on the left, the underline-as-bar in the value column, the tie brace
   joining rows that cannot be separated.** Three braces on the homepage.
7. **Charts are Server Components.** visx does the maths; we author the SVG, the semantics and the
   accessibility. One client island for hover.
8. **Motion snaps.** 140ms hover, 520ms entrance, 8px max, `useAnimateOnce`, nothing twice, nothing
   blurred that contains a digit.
9. **Density is one attribute. The rail is 232px on both halves of the product. `svh`, never `vh`.**
10. **Nothing ships without a number:** `npm run verify`, the five browser tools, the ΔL/Δh series
    check, the JS budget, the four-rung lint, and a human looking at a screenshot.

---

## 14. AMENDMENT — THE COPY BUDGET (owner directive, binding, overrides §8)

> Owner, mid-build: *"Also reduce the text to like 5 percent what it is right now, it is way too
> much."* — plus two new reference sites: **isomorphiclabs.com** and **lila.ai**. *"More is less."*

### 14.1 The measurement

Measured live against the running site (`innerText` of `<main>`, 1440×900):

| route | words now | budget | cut |
|---|---|---|---|
| `/` | 480 | **60** | −87% |
| `/index` | 883 | **70** | −92% |
| `/methodology` | 1,357 | **180** | −87% |
| `/about` | 1,650 | **90** | −95% |
| `/brands/[slug]` | 632 | **70** | −89% |
| `/platforms` | 786 | **70** | −91% |
| `/dashboard` | 494 | **50** | −90% |
| **7 routes** | **6,282** | **~590** | **−91%** |

Reference bar, measured the same way: **isomorphiclabs.com = 391 words for the entire page.
lila.ai = 445.** Isomorphic's hero is **three words** — *"Solve all disease"* — plus one
four-line paragraph. Lila's is a full-bleed image and one button.

### 14.2 The rule

**A sentence must earn its place against a number.** This is a measuring instrument: the figures
are the content. Prose exists only to (a) name what is measured, (b) state a limit the reader
cannot infer from the figure. Everything else goes.

Applied to §8, which was written before this directive:

- **Every explanatory paragraph under a control is deleted.** The current `/index` spends 62 words
  explaining what the category filter does. The filter explains itself.
- **§01 hero:** headline ≤ 8 words, deck ≤ 20, and the deck is cut entirely if the headline carries
  it. Target for the whole hero: **≤ 30 words.**
- **§04 "Mentioned is not chosen":** two paragraphs → **one sentence.** The hatched *NOT MEASURED*
  bar was always doing the arguing; let it.
- **§05 five assistants:** "one sentence of temperament" → **two or three words.** `CAUTIOUS`,
  `DECISIVE`, `HEDGES`.
- **§06 gate list:** the prose intro is deleted. `PASS` / `HOLD` rows are self-evident.
- **§07, §08:** standfirsts deleted. Title + date + one link.
- **Captions keep their `n` and their uncertainty** — those are figures, not prose, and §0 change 1
  already promoted them. **The copy budget never cuts an uncertainty statement.**
- **`/methodology` and `/research/[slug]` keep real prose** (180 and article-length): they exist to
  be read. Every other route is a readout. `/about` is not an essay — it is 90 words.

### 14.3 What replaces the words

From the two new references, and consistent with INSTRUMENT:

1. **THE HAIRLINE BOX GRID (Isomorphic).** Content sits in 1px-outlined rectangles butted edge to
   edge on a shared grid — no fill, no shadow, no radius beyond `rounded-2xl` on the outermost.
   Already expressible: this is `--rule` + `--rule-faint` on a 12-col grid. It gives structure
   without a single word of scaffolding. Use it for §05 and §07 in place of prose columns.
2. **DISPLAY TYPE AT `--text-d1`, THIN, SHORT.** Isomorphic sets a 3-word hero at ~96px. Our `d1`
   is 72px at weight 510; for a ≤5-word headline, step to `d0` (96px) at weight 450. Add:
   `--text-d0: 6rem; --text-d0--line-height: 0.98; --text-d0--letter-spacing: -0.032em;`
3. **ONE DOMINANT VISUAL CARRIES THE PAGE.** Both references give the top of the page to a single
   image. We do not have photography — **we have the Decision Field.** So §02 is promoted: the
   field moves ABOVE the standings at **420px**, full-bleed, and it is the emotional payload.
   The 2px residue strip (§4.5) already carries that identity to the other 29 routes.
4. **A NUMBER IS NOT TEXT.** Replacing a 40-word paragraph with `72.8%` and a 3-word readout label
   is a cut under this budget, not a swap. Prefer it every time.

### 14.4 Enforcement

`tools/type-rungs.mjs` (T5) gains a **word-count gate**: it loads each route, reads
`document.querySelector("main").innerText`, and fails any route over its §14.1 budget +15%.
A route that regresses into prose fails CI the same way a route with no type hierarchy does.

**T5, T15, T16, T17, T18, T19, T20 are all amended by this section.** Where §8 and §14 disagree,
§14 wins.
