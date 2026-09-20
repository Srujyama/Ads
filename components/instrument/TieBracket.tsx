import clsx from "clsx";

/**
 * The drafting brace that joins two or more adjacent ranks whose intervals overlap
 * (DESIGN-SYSTEM.md §4.8).
 *
 *     01  Hoka     ┐
 *     02  Nike     ┘ ──  TOO CLOSE TO CALL · INTERVALS OVERLAP BY 0.8 PTS
 *
 * Not a footnote. Not an asterisk. Geometry — and it carries words, which is why it stays the
 * primary channel and the plotted `plus-lighter` glow stays the redundant one.
 *
 * Placement: the bracket is absolutely positioned, so it goes inside the joined group's FIRST
 * row, in a cell that is `relative` (the gutter cell), and it spans `rows × --row-h`
 * downward from that row's top edge. The caller also sets `data-tie` on each joined `<tr>`,
 * which is what drops the row rule between them so they read as one block (§8.3).
 */
export function TieBracket({
  rows,
  note,
  name,
  className,
}: {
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
  return (
    <div
      className={clsx(
        "pointer-events-none absolute top-0 left-0 z-1 flex items-center gap-2",
        className,
      )}
      style={{ height: `calc(var(--row-h) * ${rows})` }}
    >
      <svg
        aria-hidden={name ? undefined : true}
        role={name ? "img" : undefined}
        width="11"
        height="100%"
        viewBox="0 0 11 100"
        preserveAspectRatio="none"
        className="block shrink-0 overflow-visible"
      >
        {name && <title>{name}</title>}
        {/* Down the left of the joined rows, then one stub out to the words. `non-scaling-stroke`
            is what keeps the hairline a hairline while the viewBox is stretched vertically. */}
        <path
          d="M0 8 H6 V92 H0"
          fill="none"
          stroke="var(--graphic)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M6 50 H11"
          fill="none"
          stroke="var(--graphic)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="readout text-rd-xs whitespace-nowrap">{note}</span>
    </div>
  );
}
