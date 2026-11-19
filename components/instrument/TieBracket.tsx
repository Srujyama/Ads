import clsx from "clsx";

/**
 * The drafting brace that joins two or more adjacent ranks whose intervals overlap
 * (docs/DESIGN-SYSTEM.md §4.8).
 *
 *     02  Nike     ├
 *                  │ 5.0 PTS
 *     03  Hoka     ├
 *
 * Not a footnote. Not an asterisk. Geometry — and it carries words, which is why it stays the
 * primary channel and the plotted `plus-lighter` glow stays the redundant one.
 *
 * ## WHY THE SPINE RUNS CENTRE-TO-CENTRE, NOT EDGE-TO-EDGE (POLISH P5.4)
 *
 * It used to be an L — `M0 8 H6 V92 H0`, a spine with two stubs turning LEFT and a third stub
 * poking right at the midpoint — drawn across the full `rows × --row-h` block. Two things went
 * wrong with that on the running page, and both are why the owner read it as an artifact rather
 * than as a claim:
 *
 *  1. **A chain of three ranks drew two full-block braces that overlapped on the shared row.**
 *     `/index` has exactly that — Nike·Hoka at 5.0 pts and Hoka·ASICS at 2.9 — so the middle row
 *     carried two spines, two corners and two stubs inside an 11px lane. It read as a broken
 *     parenthesis, not as two links.
 *  2. **The left-turning stubs pointed away from the rows they mark**, into the page gutter, and
 *     the top one landed on the header rule.
 *
 * Now the spine spans **centre of the first tied row → centre of the last**, with one short cap at
 * each end turning RIGHT, toward the rank it marks. Two consequences, both wanted: a cap lands on
 * every tied row, and in a chain the two braces meet exactly at the shared row's cap, so three
 * ranks read as one continuous linked run with a reading at each junction. The gap label is
 * `readout text-rd-xs` (`--fg-caption`, set by `.readout` itself) centred on the spine, which puts
 * it in the seam between the two rows it belongs to and clear of both rows' text.
 *
 * Placement: absolutely positioned, so it goes inside the joined group's FIRST row, in a cell that
 * is `relative` (the gutter cell). The caller also sets `data-tie` on each joined `<tr>`.
 */
export function TieBracket({
  rows,
  note,
  name,
  className,
}: {
  /** How many adjacent ranks the brace joins. Two is the common case. */
  rows: number;
  /** The visible reading beside the brace — a number and its unit, not a sentence (§14). */
  note: string;
  /**
   * What the brace is called to a screen reader, when `note` has been reduced to its number.
   *
   * §14 cut `TOO CLOSE TO CALL · 5.0 PTS` down to `5.0 PTS` on the page, because the phrase was
   * printed once per bracket and again in the figure's caption — four times on one route for one
   * idea. A sighted reader gets the claim from the geometry; a screen-reader user has no geometry,
   * so the sentence moves onto the `<svg>` as its accessible name rather than being deleted. It
   * lives in `<title>`, which is not rendered text and therefore does not spend a word of the
   * budget, and the svg takes `role="img"` so the name is actually announced.
   */
  name?: string;
  className?: string;
}) {
  /* One row cannot be tied to itself; a chain of n ranks has n-1 row-pitches between its ends. */
  const spans = Math.max(1, rows - 1);

  return (
    <div
      className={clsx("pointer-events-none absolute left-0 z-1 flex items-center", className)}
      style={{
        top: "calc(var(--row-h, 2.75rem) / 2)",
        height: `calc(var(--row-h, 2.75rem) * ${spans})`,
      }}
    >
      <svg
        aria-hidden={name ? undefined : true}
        role={name ? "img" : undefined}
        width="9"
        height="100%"
        viewBox="0 0 9 100"
        preserveAspectRatio="none"
        className="block shrink-0 overflow-visible"
      >
        {name && <title>{name}</title>}
        {/* The svg is 9px wide against a 9-unit viewBox, so x is 1:1 and the caps stay 4.5px
            however far the box is stretched vertically. `non-scaling-stroke` is what keeps the
            hairline a hairline while y is stretched to the row pitch. */}
        <path
          d="M6 0 H1.5 V100 H6"
          fill="none"
          stroke="var(--graphic)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {/* The reading starts on the BRAND column's own left edge — `--gutter` plus the table's 12px
          cell padding, less the 9px the svg already spent — so it lines up with the names it is
          about instead of landing five pixels off the rank numerals it is not about. An `8px` flex
          gap put it exactly there: inside the rank lane, nearly but not quite aligned to it, which
          is the kind of near-miss that makes a dense surface look assembled rather than set. */}
      <span
        className="readout ml-[calc(var(--gutter,2.75rem)+0.75rem-9px)] text-rd-xs whitespace-nowrap"
      >
        {note}
      </span>
    </div>
  );
}
