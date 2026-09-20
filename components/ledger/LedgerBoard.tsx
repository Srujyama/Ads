"use client";

import dynamic from "next/dynamic";
import { useDeferredValue, useId, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import type { LedgerRecord, LedgerSort } from "./record";

/**
 * The TanStack grid, fetched only when a reader asks for it.
 *
 * `ssr: false` plus a dynamic import means `@tanstack/react-table` is in a chunk of its own that
 * the route does not request on load: `/decisions` renders a complete, sorted, filtered table on
 * the server, and the library arrives on the first keystroke in the filter box. That is the whole
 * reason the island exists — §10.3c gives this route 18 KB gz of client JavaScript, and a headless
 * table library is most of that budget for a feature nobody has asked for yet.
 */
const LedgerGrid = dynamic(() => import("./LedgerGrid").then((module) => module.LedgerGrid), {
  ssr: false,
  loading: () => (
    <p className="readout border-t border-rule-faint py-8 text-center text-rd">LOADING LIVE VIEW</p>
  ),
});

/**
 * The stream's front panel: one control, and the server-rendered table underneath it.
 *
 * The table is `children` — a Server Component passed through the boundary — so the 60 rows are
 * rendered on the server and stay rendered until the reader types. There is no second copy of the
 * row markup: both halves draw `LedgerCells`.
 */
export function LedgerBoard({
  records,
  sort,
  uncertainty,
  shown,
  children,
}: {
  /** The window in view, already filtered and sorted by the URL. */
  records: LedgerRecord[];
  sort: LedgerSort;
  /** The figure's uncertainty statement, stated once by the page and carried into both views. */
  uncertainty: string;
  /** How many rows the server rendered, for the resting readout. */
  shown: number;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  /* The grid re-sorts and re-filters 60 rows per keystroke; deferring keeps the input itself
     responsive while React works through the heavier tree behind it. */
  const deferred = useDeferredValue(query);
  const live = query.trim().length > 0;
  const inputId = useId();

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-rule-faint py-2.5">
        <label htmlFor={inputId} className="readout text-rd-sm">
          Filter
        </label>
        <div className="relative flex min-w-0 flex-1 items-center sm:max-w-80">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-2.5 size-3.5 text-fg-faint"
          />
          <input
            id={inputId}
            type="search"
            value={query}
            autoComplete="off"
            spellCheck={false}
            placeholder="brand, assistant, situation"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            className="ident interactive h-8 w-full rounded-md border border-edge bg-card pr-2.5 pl-8 text-sm text-fg placeholder:text-fg-faint hover:border-edge-strong focus-visible:border-edge-strong"
          />
        </div>
        {/* The resting reading. Live, the grid states its own count in the table's caption, which
            is where a screenshot keeps it. */}
        <p className="readout text-rd-xs" role="status">
          {live ? "LIVE" : `${shown} ROWS`}
        </p>
      </div>

      {live ? (
        <LedgerGrid records={records} query={deferred} sort={sort} uncertainty={uncertainty} />
      ) : (
        children
      )}
    </>
  );
}
