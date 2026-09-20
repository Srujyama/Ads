import type { ReactNode } from "react";
import NextLink from "next/link";
import { ArrowDown } from "lucide-react";
import { TCaption, TH, THead, TRow, Table } from "@/components/ui/Table";
import { cn } from "@/lib/cn";
import { LEDGER_COLUMNS, LedgerRow } from "./LedgerCells";
import { isLedgerSort, type LedgerRecord, type LedgerSort } from "./record";

/**
 * The capture log, server-rendered. Zero client JavaScript.
 *
 * This is the view that is crawled, printed, linked in a footnote and read with scripting off, and
 * it is complete on its own: every column that can be ordered is ordered by an ordinary `<Link>`,
 * so each ordering is its own URL rather than a state a reader has to reproduce by clicking. The
 * TanStack island layers a live filter on top of it (`LedgerBoard`); it never replaces this as the
 * canonical view.
 *
 * Sorting sits in the `<thead>` — the control on the thing it orders — which is the same contract
 * `/index` holds, and `aria-sort` names the active column for a screen reader.
 */
export function LedgerStream({
  records,
  sort,
  sortHref,
  caption,
}: {
  records: LedgerRecord[];
  sort: LedgerSort;
  /** The page owns the URL grammar; this only needs to know what one sort key resolves to. */
  sortHref: (sort: LedgerSort) => string;
  /** n, the window and the uncertainty statement. Required — §14 never cuts it. */
  caption: ReactNode;
}) {
  return (
    <Table cellWidth="4rem" className="text-sm">
      <TCaption>{caption}</TCaption>
      <THead sticky>
        <TRow className="hover:bg-transparent">
          {LEDGER_COLUMNS.map((column) => {
            const sortable = isLedgerSort(column.key);
            const active = sortable && column.key === sort;
            return (
              <TH
                key={column.key}
                numeric={column.numeric}
                aria-sort={active ? "ascending" : undefined}
                className={cn(active && "text-fg")}
              >
                {sortable ? (
                  <NextLink
                    href={sortHref(column.key)}
                    className={cn(
                      "interactive inline-flex items-center gap-1 rounded-sm no-underline",
                      column.numeric && "flex-row-reverse",
                      "hover:text-fg",
                    )}
                  >
                    {column.label}
                    {active && <ArrowDown aria-hidden className="size-[11px] text-accent" />}
                  </NextLink>
                ) : (
                  column.label
                )}
              </TH>
            );
          })}
        </TRow>
      </THead>
      <tbody>
        {records.map((record) => (
          <LedgerRow key={record.id} record={record} />
        ))}
      </tbody>
    </Table>
  );
}
