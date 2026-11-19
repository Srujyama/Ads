import type { ComponentPropsWithRef, CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { TAP_WITHIN } from "./tapTarget";

/**
 * The table set — docs/DESIGN-SYSTEM.md §6.1, §4.9, §2.5, and POLISH §P5.
 *
 * A native `<table>`, always. The ranking is read off a table, not an infographic: the gutter
 * encodes RANK at the row's left edge and the underline-as-bar encodes MAGNITUDE where the eye
 * already is, and both compose inside one `--row-h` row.
 *
 * ## ONE GEOMETRY, SET ONCE ON THE TABLE (POLISH §P5)
 *
 * Measured on the running site before this pass: the same Brand column was **674px on `/` and
 * 91px on `/index`**, the numeric columns ended on two different right edges 4px apart, and the
 * sparkline's column was whatever width the table had left over. Four routes, four tables, no
 * shared measure — which is most of what "it feels as though it was just placed there
 * haphazardly" actually is. Every one of those numbers now lives here, on the element, as a
 * custom property, so a consumer inherits the geometry instead of re-deciding it:
 *
 * | property      | default            | what it sizes                                    |
 * |---------------|--------------------|--------------------------------------------------|
 * | `--cell-w`    | `6rem`             | the underline-as-bar's scale (`NumCell`)          |
 * | `--col-name`  | `min(15rem, 32vw)` | THE text column — the one that used to inflate    |
 * | `--col-spark` | `8rem`             | 96px of trace inside 2 × 16px of cell padding     |
 * | `--gutter`    | `2.75rem` (:root)  | the measurement gutter                            |
 * | `--row-h`     | `[data-density]`   | row height. Nothing here hand-specifies one.      |
 *
 * `--col-name` is a `min()` rather than a media query because the cap has to survive the mobile
 * scroller: 240px is right at 1440 and is half a phone at 390, where the column is also STICKY.
 * `min(15rem, 32vw)` is 240px at every width from 1280 up — where the acceptance measures it —
 * and 125px on a 390px phone, in one value that an inline style can carry.
 *
 * A column says which role it plays (`col="name" | "spark" | "gutter"`) instead of spelling a
 * width; that is the whole point of naming them. The `w-full` escape hatch in the descendant
 * selector below is the same cap reached from the outside, for the call sites that still spell
 * `<TH className="w-full">` to make the text column eat the table's slack: it is still the ONE
 * text column, so it still gets `--col-name`, and the slack goes back to the measured columns
 * where the readings line up.
 */
export interface TableProps extends ComponentPropsWithRef<"table"> {
  /** The shared bar scale for every `NumCell` in the table. Any CSS length. */
  cellWidth?: string;
  /** The cap on the text column (`col="name"`). Any CSS length. */
  nameWidth?: string;
  /** The sparkline column: the trace's width plus the cell's padding on both sides. */
  sparkWidth?: string;
}

/**
 * The three columns that are a ROLE rather than a name, and the only place their widths are
 * written down. `gutter` carries its own padding because the tie bracket is drawn in that
 * 12px lane at the cell's left edge and the rank numeral sits beside it, never under it.
 */
const COLUMN = {
  name: "w-(--col-name) min-w-(--col-name)",
  spark: "w-(--col-spark) min-w-(--col-spark)",
  gutter: "w-(--gutter) min-w-(--gutter) pr-0 pl-3",
} as const;

export type ColumnRole = keyof typeof COLUMN;

/**
 * 16px, on every head and every cell, because the underline-as-bar under a `NumCell` is pinned
 * at `right-4` and a numeral that does not end on the same pixel as its own bar is a column with
 * two right edges. It was `px-3` here and `pr-4` there, so `/`'s measured columns sat 4px off
 * their own heads — visible, and fixed by spelling the number once.
 */
const CELL_X = "px-4";

/**
 * A CELL IS A TARGET, WHATEVER WROTE THE LINK INSIDE IT (WCAG 2.2 §2.5.8).
 *
 * At 390px the links in these tables measured 44×16, 32×17, 28×16 — a brand name, a percentage, a
 * week label — against a 24px floor, and `tools/ux.mjs --mobile` failed on 11 routes because of
 * it. `components/ui/Link` now carries the fix itself, but the tables are also full of raw
 * `<NextLink>`s written straight into a dashboard page, a ledger cell or an index head, and those
 * files belong to other people. `TAP_WITHIN` is the same recipe reached from the cell, so the
 * table grants the target instead of asking thirty call sites to remember it.
 *
 * It costs no layout: the padding it adds is handed straight back by an equal negative margin, and
 * the row keeps `--row-h`. Density is the product; a 44px row stays a 44px row. See
 * `tapTarget.ts` for the before/after measurement.
 */
const CELL_TAP = TAP_WITHIN;

/**
 * A RULE BETWEEN ROWS IS WAYFINDING, NOT DECORATION — SO IT APPEARS AT THE LENGTH THAT NEEDS IT.
 *
 * POLISH §P5 asks for "one `--rule-faint` under the header only, not between every row", and on
 * the tables the owner was looking at that is exactly right: six ranked rows with a rule under
 * each drew six boxes and three `data-tie` groups on a table a reader takes in at one glance.
 *
 * `/decisions` is the other table this system has. 42px rows, `Beginner's first shoe · under
 * $100` on the left and `Sep 17, 2026` 860px away on the right, and enough of them to scroll: no
 * rule at all and the eye loses the row between the two, which is the defect the rule was
 * invented for. Compared side by side on the running page, ruled read; unruled did not.
 *
 * So the threshold is the reading, not the route: **a body of 12 rows or more is ruled, anything
 * shorter is not**, stated once here so a ledger and a ranking cannot drift apart. The last row
 * keeps its rule off — a line under the final row closes a box, which is what this is avoiding.
 *
 * Spelled out, never assembled: Tailwind v4 scans the SOURCE for literal class strings, so a
 * `[&_${LONG_BODY}>tr]:border-b` built from a constant lands in the DOM and generates no CSS at
 * all. Measured that way round first — 60 rows on `/decisions`, the class present, `0px` of
 * border.
 */
const ROW_RULES =
  "[&_tbody:has(tr:nth-child(12))>tr]:border-b " +
  "[&_tbody:has(tr:nth-child(12))>tr]:border-rule-faint " +
  "[&_tbody:has(tr:nth-child(12))>tr:last-child]:border-b-0";

/*
 * `role="table"` on a `<table>` is the implicit role stated out loud, and it is stated because the
 * legacy sheet in `layer(legacy)` still overrides `display` on table elements it matches: a table
 * whose `display` is overridden loses its implicit ARIA semantics silently, and a screen reader
 * then reads the rows as text. `tools/semantics.mjs` checks for it on every route for that reason.
 */
export function Table({
  className,
  cellWidth = "6rem",
  nameWidth = "min(15rem, 32vw)",
  sparkWidth = "8rem",
  style,
  ...props
}: TableProps) {
  return (
    <table
      role="table"
      className={cn(
        "w-full border-collapse text-left align-middle",
        /* The cap, reached from the outside — see the block comment above. A descendant
           selector, so it outranks the `w-full` utility it overrides without `!important`. */
        "[&_:is(th,td).w-full]:w-(--col-name)",
        ROW_RULES,
        className,
      )}
      style={
        {
          ...style,
          "--cell-w": cellWidth,
          "--col-name": nameWidth,
          "--col-spark": sparkWidth,
        } as CSSProperties
      }
      {...props}
    />
  );
}

/**
 * THead — the machine's voice, and the table's ONLY horizontal rule (POLISH §P5).
 *
 * The rule under the heads is `--rule-faint` and there is no other: rows draw none. A 1px line
 * under every row plus the `data-tie` gaps drew a grid of boxes on a six-row table, which is what
 * the owner read as unpolished; what a table of this kind wants is a ruled list — one line that
 * separates the machine's voice from the data, and then nothing but the rows' own hover ground.
 *
 * §4.12 allows the sticky header a `blur(12px)` backdrop, and that is the ONLY shadow-casting
 * content surface in the system: it may cast `--shadow-pop` once it has actually detached, which
 * `sticky` alone cannot know, so `detached` is a caller's decision.
 */
export function THead({
  className,
  sticky = false,
  ...props
}: ComponentPropsWithRef<"thead"> & { sticky?: boolean }) {
  return (
    <thead
      className={cn(
        "border-b border-rule-faint",
        sticky &&
          "sticky top-[var(--chrome-h,0px)] z-[2] bg-panel/85 backdrop-blur-[12px]",
        className,
      )}
      {...props}
    />
  );
}

/** TH — a column head is `readout` mono caps, and `scope` is not optional. */
export function TH({
  className,
  scope = "col",
  numeric = false,
  col,
  ...props
}: ComponentPropsWithRef<"th"> & { numeric?: boolean; col?: ColumnRole }) {
  return (
    <th
      scope={scope}
      className={cn(
        "readout h-8 align-middle text-rd-sm",
        CELL_X,
        CELL_TAP,
        numeric && "text-right",
        col && COLUMN[col],
        className,
      )}
      {...props}
    />
  );
}

/**
 * TRow — `--row-h` (44px comfortable, 36px compact) and a hover that raises the GROUND, never the
 * row: §5.3 bans `translateY` on hover anywhere. `data-selected` is the one accent state a row
 * gets, and the row draws NO rule of its own: the ruling is the table's, decided by how long the
 * body is (`ROW_RULES`), so that a route cannot put a line under a row on one surface and leave
 * it off on the next.
 */
export function TRow({ className, ...props }: ComponentPropsWithRef<"tr">) {
  return (
    <tr
      className={cn(
        "interactive h-[var(--row-h,2.75rem)]",
        "hover:bg-hover data-[selected=true]:bg-[var(--accent-wash)]",
        className,
      )}
      {...props}
    />
  );
}

export function TCell({
  className,
  numeric = false,
  col,
  ...props
}: ComponentPropsWithRef<"td"> & { numeric?: boolean; col?: ColumnRole }) {
  return (
    <td
      className={cn(
        "align-middle text-sm text-fg-secondary",
        CELL_X,
        CELL_TAP,
        numeric && "text-right",
        col && COLUMN[col],
        className,
      )}
      {...props}
    />
  );
}

/**
 * The caption is where n and the method live, so it takes `--fg-caption`, never `--fg-faint` —
 * and it stands the same 48px off its table that a `<figcaption>` stands off its figure
 * (POLISH §P5: "48px between a figure and its caption"). One rung of the scale, two components,
 * so a table inside a figure and a table that IS the figure caption the same way.
 */
export function TCaption({ className, ...props }: ComponentPropsWithRef<"caption">) {
  return (
    <caption
      className={cn(
        "caption-bottom mt-(--space-figure) border-t border-rule-faint pt-3 text-left text-rd",
        className,
      )}
      {...props}
    />
  );
}

export interface NumCellProps extends Omit<ComponentPropsWithRef<"td">, "children"> {
  value: number;
  /** The column maximum. Every bar in the column is scaled against this one number. */
  max: number;
  /** `null` is a real reading: the instrument measured no interval. It draws nothing. */
  interval?: { lo: number; hi: number } | null;
  format?: (value: number) => string;
  /** Rank 1 / called / separable — the one place a value column takes the accent. */
  lead?: boolean;
}

/**
 * NumCell — §4.9's underline-as-bar. A 2px rule under the numeral scaled to the value, with the
 * interval as a lighter extension of the same rule. The table stays a table.
 *
 * The interval extension is drawn BEFORE the value bar in DOM order rather than with the spec's
 * `zIndex: -1`: a negative z-index in a `<td>` whose row has no isolation escapes behind the row's
 * own background and disappears. Same paint order, no stacking-context gamble.
 */
export function NumCell({
  value,
  max,
  interval = null,
  format = (n) => n.toFixed(1),
  lead = false,
  className,
  ...props
}: NumCellProps) {
  const width = (n: number) => `calc(var(--cell-w, 6rem) * ${Math.max(0, Math.min(1, n / max))})`;
  return (
    <td className={cn("relative py-0 text-right align-middle", CELL_X, className)} {...props}>
      <span className={cn("num text-n4", lead ? "text-fg" : "text-fg-caption")}>
        {format(value)}
      </span>
      {interval ? (
        <span
          aria-hidden
          className="absolute right-4 bottom-[9px] h-[2px] bg-graphic"
          style={{ width: width(interval.hi) }}
        />
      ) : null}
      <span
        aria-hidden
        data-lead={lead}
        className="absolute right-4 bottom-[9px] h-[2px] bg-graphic-faint data-[lead=true]:bg-accent/70"
        style={{ width: width(value) }}
      />
    </td>
  );
}

export interface GutterCellProps extends Omit<ComponentPropsWithRef<"td">, "children"> {
  rank: number;
  /** 0–1. Drives the tick's height: the leftmost column of every dense surface is a ruler. */
  share: number;
}

/** GutterCell — §4.9's measurement gutter. 44px (`--gutter`), a two-digit rank, and a 1px tick. */
export function GutterCell({ rank, share, className, ...props }: GutterCellProps) {
  return (
    <td className={cn(COLUMN.gutter, "align-middle", className)} {...props}>
      <div className="flex items-center gap-2.5">
        <span className="ident text-rd text-fg-caption">{String(rank).padStart(2, "0")}</span>
        <span
          aria-hidden
          data-lead={rank === 1}
          className="w-px shrink-0 rounded-full bg-graphic data-[lead=true]:bg-accent"
          style={{ height: `${4 + Math.max(0, Math.min(1, share)) * 52}px` }}
        />
      </div>
    </td>
  );
}
