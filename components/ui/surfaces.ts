/**
 * THE OVERLAY LANGUAGE — one recipe, every layer. docs/history/POLISH.md §P3, and it overrides §4.2/§4.3
 * where they disagree.
 *
 * The owner's verdict on the old one was "drop down looks ass", and the measurement behind it is
 * specific: a `bezel` at `--radius-xl` is a 10px rounded rect filled with `--surface-card` plus a
 * veil plus an eight-stop radial wash, and at a menu's size the wash has nowhere to fall off — it
 * reads as a flat grey fill with a soft corner. That is a framework default. A menu is not a card:
 * it is a sheet of paper held one hand above the page, and what says so is a HAIRLINE and a
 * SHADOW, not a lighter fill.
 *
 * So the recipe is ring + shadow, and it is the same recipe for the dropdown, the nav panel, the
 * command palette, the tooltip, the popover, the select, the hover card, the dialog, the toast and
 * the mobile sheet. One language, not five.
 *
 *   surface   8px radius · `--surface-panel` · 1px `--rule` border · `--shadow-pop`
 *   item      32px tall · 10px padding-inline · 4px radius on the hover tint
 *   rule      `--rule-faint`, full-bleed to the panel edge, 8px above and below
 *   figure    right-aligned, `num tabular-nums`, `--fg-caption`
 *   entrance  120ms, opacity + a 4px rise, `--ease-out`. No scale. No bounce.
 *
 * Two of those numbers are load-bearing together: the panel's padding is 4px (`POP_PAD`) and the
 * item's radius is 4px, so `outer 8 − pad 4 = inner 4` and the hover tint's corner is CONCENTRIC
 * with the panel's own. That is the whole difference between a menu that looks drawn and a menu
 * that looks assembled, and it is why `POP_PAD` and `POP_RULE` are exported rather than left to
 * each call site to guess: `POP_RULE`'s `-mx-1` exactly cancels `POP_PAD`, which is what makes the
 * section rule full-bleed. Change one and you must change all three.
 *
 * `--shadow-pop` already carries `inset 0 0 0 var(--hair) var(--edge-strong)`, so the border and
 * the inset ring together draw a two-tone hairline — an opaque `--rule` outside, a translucent lit
 * edge just inside it. That pair is what reads as "machined" at 1x and survives at 2x, and it is
 * why the border is NOT `--edge` (which would double the same translucent line onto itself).
 *
 * §4.2's elevation policy still holds and still names the complete list of things allowed to cast
 * `--shadow-pop`: popover, dropdown, dialog, command palette, drawer, toast, and a sticky `<thead>`
 * that has actually detached. Content never floats, so nothing else may import this.
 */

/**
 * The panel. 8px, `--surface-panel`, a `--rule` hairline, `--shadow-pop`. Never a flat fill.
 *
 * NO `position` in here, deliberately. `cn()` is `tailwind-merge`, so a `position` utility in this
 * string would beat the `fixed` that the dialog, the palette and the drawer put BEFORE it in the
 * same call — the last utility in a conflict group wins — and a modal would render in flow. The
 * one thing inside a panel that needs a positioned ancestor is the item indicator, and `POP_ITEM`
 * carries its own `relative` for exactly that.
 */
export const POP_SURFACE = [
  "isolate rounded-lg",
  "border border-rule bg-panel",
  "shadow-[var(--shadow-pop)]",
].join(" ");

/**
 * The entrance. 120ms, opacity and a 4px rise, `--ease-out` — Tailwind's own
 * `cubic-bezier(0, 0, 0.2, 1)`, which decelerates into rest and never overshoots.
 *
 * The rise is uniform, not per-side: the old recipe slid each side toward its own anchor, so four
 * overlays on one screen moved four different ways. A layer arrives from below. That is the whole
 * vocabulary. `zoom-in-98` is gone with it — a 2% scale on a 288px panel is 6px of width appearing
 * out of nowhere, which is the "bounce" POLISH refuses.
 *
 * `motion-reduce:animate-none!` — and the `!` is not decoration. `data-[state=open]:animate-in`
 * compiles to `.…[data-state="open"]`, specificity (0,2,0); `motion-reduce:animate-none` is a
 * media query around a single class, (0,1,0). The plain pairing therefore LOSES, and measured on
 * the running server a reduce-motion context still reported `animation-name: enter` at 0.12s.
 * §5.9 says the animation is dropped entirely, not shortened, so it is marked important.
 */
export const POP_MOTION = [
  "duration-[120ms] ease-out",
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-1",
  "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
  "motion-reduce:animate-none! motion-reduce:transition-none",
].join(" ");

/** The panel's own padding. 4px — half the outer radius, so the item corners are concentric. */
export const POP_PAD = "p-1";

/**
 * The item row, shared by the dropdown, the select, the nav panel and the palette.
 *
 * 32px so a menu row and an `md` Button agree on one height; 10px of padding-inline; a 4px tint.
 * Radix marks the keyboard/pointer row `data-highlighted` and cmdk marks it `data-[selected=true]`
 * — both are here so one string covers both libraries. Highlight raises the GROUND and nothing
 * else: §5.3 bans a translate on hover, and an instrument's parts do not float when you point.
 *
 * ## The disabled row, and why it is not spelled `data-disabled:`
 *
 * The two libraries disagree about what `data-disabled` means, and Tailwind's short `data-*`
 * variant compiles to an ATTRIBUTE-PRESENCE selector — `&[data-disabled]` — which takes the more
 * dangerous reading of the two:
 *
 *   Radix  writes `data-disabled=""`      only on a row that IS disabled
 *   cmdk   writes `data-disabled="false"` on EVERY row, and `"true"` on a disabled one
 *
 * So `data-disabled:pointer-events-none data-disabled:text-[var(--fg-disabled)]` matched every
 * item in the command palette. Measured live at 1440 in the light edition: every row but the
 * highlighted one painted `--fg-disabled` (paper-400) at 2.12:1 — under the 4.5:1 floor and under
 * the 3:1 one, i.e. text nobody can read — and `pointer-events: none` on all of them, so the
 * palette could not be clicked at all. Keyboard still worked, which is why it survived: the
 * palette is a keyboard surface and nobody had put a mouse on it.
 *
 * The predicate below says what was meant — present AND not the string "false" — as an arbitrary
 * variant rather than Tailwind's `not-data-[disabled=false]:data-disabled:` stack, because the
 * selector is the whole point of the fix and it should be readable as a selector.
 */
export const POP_ITEM = [
  "interactive relative flex h-8 cursor-default items-center gap-4 rounded-sm px-2.5 text-sm",
  "text-fg-secondary outline-none select-none",
  "data-highlighted:bg-hover data-highlighted:text-fg",
  "data-[selected=true]:bg-hover data-[selected=true]:text-fg",
  "data-[state=checked]:text-fg",
  "[&[data-disabled]:not([data-disabled=false])]:pointer-events-none",
  "[&[data-disabled]:not([data-disabled=false])]:text-[var(--fg-disabled)]",
].join(" ");

/**
 * The section rule. `--rule-faint`, 8px of air on each side, and full-bleed: `-mx-1` cancels
 * `POP_PAD` so the line runs to the panel's own edge instead of stopping 4px short of it. A rule
 * that stops short is the single clearest tell of a menu nobody drew.
 */
export const POP_RULE = "-mx-1 my-2 h-[var(--hair)] bg-rule-faint";

/**
 * The figure at the right end of a row. `--fg-caption` (12.93:1), not `--fg-faint` — §2.3's
 * caption inversion: on this product the number a destination is about is not decoration.
 */
export const POP_FIGURE = "num shrink-0 text-xs tabular-nums text-fg-caption";

/** A group heading. The one place in a panel that speaks in the readout voice. */
export const POP_LABEL = "readout px-2.5 pt-2 pb-1 text-rd-sm text-fg-faint";
