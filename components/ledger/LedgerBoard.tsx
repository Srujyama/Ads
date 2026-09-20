"use client";

import dynamic from "next/dynamic";
import { useDeferredValue, useId, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Link } from "@/components/ui/Link";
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
    <p className="readout py-8 text-center text-rd">LOADING LIVE VIEW</p>
  ),
});

/**
 * ONE FILTER REGION (POLISH, filter-regions), and the table underneath it.
 *
 * ## The defect this closes
 *
 * `/decisions` had two filter mechanisms 150px apart: an eleven-chip row in three chip shapes, and
 * then — past a specimen quote and two more hairlines — a free-text box with its own `FILTER`
 * label and its own `60 ROWS` readout. Five horizontal hairlines between the tally and the table.
 *
 * ## Promoted, not deleted — and why that was the choice
 *
 * The free-text box could have gone: it looks like a fifth facet, and four facets already exist.
 * It is not one. The four selects filter by result, assistant, situation and brand; the box
 * matches the text a row actually DRAWS, which is the only way to reach a **pick** — `hoka lumen`,
 * `ASICS Aether` — and the pick is the one column with no facet behind it, because a filter over
 * 40-odd product names is a list nobody scrolls. So it keeps its job and loses its region: it
 * moves onto the same line as the facets, as the last control, with the magnifier as its label
 * and no rule of its own.
 *
 * What DID go: the `FILTER` label (the placeholder and the icon say it), the visible `60 ROWS`
 * readout (the table's caption carries n, which is where a screenshot keeps it — the count survives
 * for a screen reader as a live region), and the four surplus hairlines. The region now draws
 * **one** rule, at its top.
 *
 * The children are a Server Component passed through the boundary, so the 60 rows are rendered on
 * the server and stay rendered until a reader types. There is no second copy of the row markup:
 * both halves draw `LedgerCells`.
 */
export function LedgerBoard({
  filters,
  clearHref,
  records,
  sort,
  uncertainty,
  window: windowNote,
  shown,
  children,
}: {
  /** The four facet controls, rendered on the server. */
  filters: ReactNode;
  /** Set when any facet is engaged: the region then carries its own Clear. */
  clearHref?: string;
  /** The window in view, already filtered and sorted by the URL. */
  records: LedgerRecord[];
  sort: LedgerSort;
  /** The figure's uncertainty statement, stated once by the page and carried into both views. */
  uncertainty: string;
  /** The window the rows were captured in, carried into the live view's caption too. */
  window: string;
  /** How many rows the server rendered, for the live region. */
  shown: number;
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  /* The grid re-sorts and re-filters 60 rows per keystroke; deferring keeps the input itself
     responsive while React works through the heavier tree behind it. */
  const deferred = useDeferredValue(query);
  /* An empty view has nothing to filter live, so typing must not swap a real answer about the
     data ("no test matches") for an empty grid. */
  const live = query.trim().length > 0 && records.length > 0;
  const inputId = useId();

  return (
    <>
      <nav
        aria-label="Filter the decisions"
        className="mt-12 flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-rule-faint pt-3"
      >
        {filters}

        {/* Last control on the line, and the only one that is not a link. `flex-1` rather than
            `ml-auto`: it takes whatever the facets leave on the row, down to 9rem, and wraps to a
            line of its own instead of pushing the region wider than the container. */}
        <div className="relative flex min-w-36 flex-1 items-center sm:max-w-72">
          <label htmlFor={inputId} className="sr-only">
            Filter these rows
          </label>
          <Search aria-hidden className="pointer-events-none absolute left-2.5 size-3.5 text-fg-faint" />
          <input
            id={inputId}
            type="search"
            value={query}
            autoComplete="off"
            spellCheck={false}
            placeholder="brand, assistant, pick"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            className="ident interactive h-7 w-full rounded-md border border-edge bg-card pr-2.5 pl-8 text-rd text-fg placeholder:text-fg-faint hover:border-edge-strong focus-visible:border-edge-strong"
          />
        </div>

        {clearHref && (
          <Link href={clearHref} className="readout text-rd whitespace-nowrap">
            <X aria-hidden className="mr-1 inline-block size-3 align-[-1px]" />
            Clear
          </Link>
        )}

        {/* The reading, for anyone who cannot see the caption change under them. §14 never cuts
            screen-reader text, and the visible count it replaces is still in the table's caption. */}
        <p className="sr-only" role="status">
          {live ? "Live filter on." : `${shown} rows shown.`}
        </p>
      </nav>

      <div className="mt-6">
        {live ? (
          <LedgerGrid
            records={records}
            query={deferred}
            sort={sort}
            uncertainty={uncertainty}
            window={windowNote}
          />
        ) : (
          children
        )}
      </div>
    </>
  );
}
