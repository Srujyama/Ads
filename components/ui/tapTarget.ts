/**
 * THE TAP TARGET — one recipe, every control. WCAG 2.2 AA §2.5.8 (Target Size, Minimum).
 *
 * `node tools/ux.mjs --mobile` measured 477 controls under the 24×24 floor across 11 routes at
 * 390px: in-table brand links at 44×16, a substitution-matrix percentage at 32×17, a caption
 * figure at 20×12, an `On` at 18×16. Every one of them is a real target — a cell you tap to open
 * a record is a target however little text is in it — and the phone build was therefore failing
 * the project's own gate.
 *
 * **Density is the product, so the row does not get taller.** The fix has to buy 24px of hit area
 * out of thin air, and the way to do that is a padding that a negative margin of exactly the same
 * size gives straight back to the layout:
 *
 *     padding-block  8px   margin-block  -8px      →  +16px of height
 *     padding-inline 4px   margin-inline -4px      →  +8px of width
 *
 * `getBoundingClientRect()` — which is both what the gate reads and what the browser hit-tests —
 * returns the BORDER box, so it grows by the padding. The layout reads the MARGIN box, which is
 * unchanged. Measured on a 44px table row before and after: 44px and 44px, with the link's text
 * starting on the same x to the tenth of a pixel, and its rect 17×18.7 → 33×26.7.
 *
 * The four display types this lands on all behave:
 *
 * | display        | why it is safe                                                          |
 * |----------------|-------------------------------------------------------------------------|
 * | `inline`       | vertical padding never affects a line box; vertical margin is ignored    |
 * | `inline-block` | the line box is sized from the MARGIN box, so the two cancel             |
 * | `inline-flex`  | same, and the horizontal pair cancels inside the flex row's gap          |
 * | `block`/`flex` | inside a `<td>` (a BFC) or a flex container, margins do not collapse     |
 *
 * The one case to watch is a `display:block` link that is the first or last in-flow child of a
 * plain block parent, where the negative block margin COLLAPSES out through the parent instead of
 * cancelling inside it. Every block-level consumer on the site today sits in a table cell or a
 * flex container; if a new one does not, give its parent a border, a padding or a flow-root.
 *
 * ## Why this is not a `::after` overlay
 *
 * The usual move is `::after { position: absolute; inset: -8px -4px }` on a positioned control.
 * It does enlarge the hit area — but it does not change the element's own rect, so the gate still
 * reads 16px, and more to the point an overlay is invisible to anything that asks the platform how
 * big the target is. Growing the border box is the same cost in layout (none) and it is true.
 */

/**
 * On the control itself. `Link` carries this, so every link on the site inherits it — in a table
 * cell, in a ranked-bar label, in a figcaption, in a sentence.
 *
 * A consumer that already draws a target of its own (a 32px menu row, a 44px button) does not need
 * it and should not be given it: two overlapping hit boxes in one toolbar make the later sibling
 * eat the earlier one's right edge. `cn()` is tailwind-merge, so a call site that wants it off
 * spells `py-0 my-0 px-0 mx-0` and wins.
 *
 * The visible cost is four pixels: a `hover:underline` is drawn across the inline box, padding
 * included, so an underlined link's rule now runs 4px past its text on each side. That is the only
 * thing on the page that moves, it is under the pointer when it happens, and it is a fair
 * description of where the link can be tapped.
 */
export const TAP_SELF = "py-2 -my-2 px-1 -mx-1";

/**
 * On a container, for the controls inside it that are NOT ours to edit — a raw `<a>` or
 * `<NextLink>` written straight into a page or a feature component. `TCell` and `TH` carry this,
 * which is how a brand link in `app/dashboard/alerts`, a record link in `components/ledger` and a
 * head toggle in `components/index-view` all reach 24px without any of those files changing.
 *
 * `a` and `button` only. An `<input>` or `<select>` in a cell is a form control with its own
 * intrinsic box, and pulling a negative margin around one moves the field it belongs to.
 *
 * The values are the same literals as `TAP_SELF`, deliberately: a `Link` inside a `TCell` matches
 * both rules and they set one padding rather than two, so nothing compounds.
 */
export const TAP_WITHIN = [
  "[&_:is(a,button)]:py-2",
  "[&_:is(a,button)]:-my-2",
  "[&_:is(a,button)]:px-1",
  "[&_:is(a,button)]:-mx-1",
].join(" ");
