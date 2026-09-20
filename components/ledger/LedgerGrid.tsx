"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { TCaption, TH, THead, TRow, Table } from "@/components/ui/Table";
import { cn } from "@/lib/cn";
import { LEDGER_COLUMNS, LedgerRow } from "./LedgerCells";
import { OUTCOME_LABEL, SORT_FN, type LedgerRecord, type LedgerSort } from "./record";

/**
 * The live view of the ledger — TanStack Table v9, in the one island on this route.
 *
 * ## Why the library is here at all
 *
 * The server already renders this table, sorted, with URL filters. What it cannot do is re-rank 60
 * records per keystroke without a round trip. That is the whole job, and it is the job a headless
 * table library is actually for: row models (filtered → sorted), sorting state, a global filter,
 * and no markup of its own. The markup stays ours — `LedgerCells`, the same component the server
 * stream draws — so the live table cannot drift from the crawled one.
 *
 * ## V9, not V8
 *
 * `useTable`, not `useReactTable`; features are registered explicitly with `tableFeatures` and row
 * models are slots inside it rather than table options. Nothing is global in v9: sorting state and
 * `getToggleSortingHandler` do not exist until `rowSortingFeature` is registered, which is also
 * what keeps the unregistered two-thirds of the library out of this chunk.
 *
 * `features`, `columns` and the data array are module-scope or prop-stable: a fresh array on every
 * render invalidates every memoized row model, which on a filter-as-you-type surface is the one
 * mistake that costs the feature its reason to exist.
 */
const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  /* One filter function, imported by name. The other twenty built-ins never enter the bundle. */
  filterFns: { includesString: filterFn_includesString },
});

const helper = createColumnHelper<typeof features, LedgerRecord>();

/**
 * Six columns, each one an accessor the filter can read and four of them ordered by the SAME
 * comparators the server sorts with (`SORT_FN`) — so a live re-sort and a `?sort=` URL can never
 * produce two different orders of the same rows.
 */
const columns = helper.columns([
  /* The accessor matches what the cell DRAWS — the scenario and the budget — not `record.asked`.
     The prompt clause left the row (POLISH §P1), and a global filter that matches text no row
     shows would return rows a reader cannot see the reason for. */
  helper.accessor((row) => `${row.situation} · ${row.budget}`, {
    id: "asked",
    header: "Asked",
    enableSorting: false,
  }),
  helper.accessor("platform", {
    id: "assistant",
    header: "Assistant",
    sortFn: (a, b) => SORT_FN.assistant(a.original, b.original),
  }),
  helper.accessor((row) => OUTCOME_LABEL[row.outcome], {
    id: "result",
    header: "Result",
    sortFn: (a, b) => SORT_FN.result(a.original, b.original),
  }),
  helper.accessor((row) => row.pick ?? "nothing picked", {
    id: "pick",
    header: "Pick",
    enableSorting: false,
  }),
  /* What the cell DRAWS, breach included: `0/1 Budget exceeded` is reachable by typing either
     half, and a global filter that matched text no row shows would return rows a reader cannot
     see the reason for. */
  helper.accessor(
    (row) =>
      row.checked === 0
        ? "not checked"
        : `${row.met}/${row.checked}${row.breach ? ` ${row.breach}` : ""}`,
    {
      id: "met",
      header: "Met",
      sortFn: (a, b) => SORT_FN.met(a.original, b.original),
    },
  ),
  /* `time`, not `date`: the date left the cell for the figure's caption (`LedgerCells`), and the
     accessor follows the mark. */
  helper.accessor("time", {
    id: "when",
    header: "When",
    sortFn: (a, b) => SORT_FN.when(a.original, b.original),
  }),
]);

/** Alignment belongs to the column, and the column list is shared with the server stream. */
const NUMERIC = new Set<string>(
  LEDGER_COLUMNS.filter((column) => column.numeric).map((column) => column.key),
);

export function LedgerGrid({
  records,
  query,
  sort,
  uncertainty,
  window: windowNote,
}: {
  records: LedgerRecord[];
  /** Owned by `LedgerBoard`, because the input that sets it is rendered before this chunk loads. */
  query: string;
  sort: LedgerSort;
  uncertainty: string;
  /** The capture window the rows came from — stated here too, so a screenshot of the live view
      carries it exactly as a screenshot of the server-rendered one does. */
  window: string;
}) {
  const table = useTable({
    features,
    columns,
    data: records,
    globalFilterFn: "includesString",
    /* The URL's ordering is where the live view starts, so activating the filter never silently
       re-orders the rows a reader was already looking at. */
    initialState: { sorting: [{ id: sort, desc: false }] },
    state: { globalFilter: query },
  });

  const rows = table.getRowModel().rows;

  return (
    <Table cellWidth="4rem" className="text-sm">
      <TCaption>
        {`N ${rows.length} of ${records.length} in view · ${windowNote} · live filter “${query.trim()}” · ${uncertainty}`}
      </TCaption>
      <THead sticky>
        {table.getHeaderGroups().map((group) => (
          <TRow key={group.id} className="hover:bg-transparent">
            {group.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              const numeric = NUMERIC.has(header.column.id);
              const toggle = header.column.getToggleSortingHandler();
              return (
                <TH
                  key={header.id}
                  numeric={numeric}
                  aria-sort={
                    sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
                  }
                  className={cn(sorted && "text-fg")}
                >
                  {header.isPlaceholder ? null : header.column.getCanSort() ? (
                    <button
                      type="button"
                      onClick={toggle}
                      className={cn(
                        "interactive inline-flex items-center gap-1 rounded-sm",
                        numeric && "flex-row-reverse",
                        "hover:text-fg",
                      )}
                    >
                      <table.FlexRender header={header} />
                      {sorted === "asc" && <ArrowDown aria-hidden className="size-[11px] text-accent" />}
                      {sorted === "desc" && <ArrowUp aria-hidden className="size-[11px] text-accent" />}
                    </button>
                  ) : (
                    <table.FlexRender header={header} />
                  )}
                </TH>
              );
            })}
          </TRow>
        ))}
      </THead>
      <tbody>
        {rows.length === 0 ? (
          <TRow className="hover:bg-transparent">
            <td colSpan={columns.length} className="readout px-3 py-8 text-rd">
              No record matches
            </td>
          </TRow>
        ) : (
          rows.map((row) => <LedgerRow key={row.id} record={row.original} />)
        )}
      </tbody>
    </Table>
  );
}
