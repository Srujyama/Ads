import clsx from "clsx";
import { PUBLICATION_GATES_PASSED } from "@/lib/publication";

/**
 * The measurement gutter (docs/DESIGN-SYSTEM.md §4.9): the rank as a mono two-digit numeral with a
 * leading zero, beside a 1px vertical tick whose height encodes the value. The leftmost column
 * of every dense surface — index table, standings, movers, ledger — is literally a ruler.
 *
 * This renders the gutter's CONTENT. The 44px `<td className="w-(--gutter)">` around it is
 * `GutterCell` in `components/ui` (§6.1), because a table cell is not this component's
 * business and the ledger draws the same gutter outside a table.
 *
 * The tick is sized against `--row-h` rather than the spec's literal `4 + share * 52` px: 52px
 * was derived from the 44px comfortable row, and hard-coding it makes the ruler overhang its
 * own row by 20px at `data-density="compact"` (36px rows). The calc keeps the encoding
 * identical at comfortable density and correct at compact.
 */
export function RankGutter({
  rank,
  share,
  lead,
  className,
}: {
  rank: number;
  /** 0–1 fraction of the column's scale — usually this row's share divided by the leader's. */
  share: number;
  /** Rank 1 gets the accent tick: `chosen` is the one thing the hue is allowed to mean. */
  lead?: boolean;
  className?: string;
}) {
  const fraction = Math.min(1, Math.max(0, share));
  const isLead = lead ?? rank === 1;

  return (
    <div className={clsx("flex items-center gap-2.5", className)}>
      {/*
        THE ORDINAL IS WITHHELD UNTIL THE GATES PASS, AND THE TICK IS NOT.
        They are different claims. The tick is this row's share against the leader's — an estimate,
        drawn beside the interval that qualifies it. `01` asserts an ORDER, and this cycle three of
        five adjacent pairs overlap at 95%, so the order is partly not ours to state. Printing it
        anyway while every release gate reads HOLD also contradicted /independence in as many
        words. The column keeps its width so nothing shifts when the flag flips.
      */}
      {PUBLICATION_GATES_PASSED ? (
        <span className="ident text-rd text-fg-caption">{String(rank).padStart(2, "0")}</span>
      ) : (
        <span aria-hidden className="ident text-rd text-fg-faint select-none">
          ··
        </span>
      )}
      <span
        aria-hidden
        data-lead={isLead}
        className="w-px shrink-0 rounded-full bg-graphic data-[lead=true]:bg-accent"
        style={{ height: `calc(4px + ${fraction.toFixed(4)} * (var(--row-h, 2.75rem) - 8px))` }}
      />
    </div>
  );
}
