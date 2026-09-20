import NextLink from "next/link";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { TCell, TRow } from "@/components/ui/Table";
import { OutcomeBadge } from "./OutcomeBadge";
import type { LedgerRecord } from "./record";

/**
 * One row of the ledger, drawn from flat data.
 *
 * Shared by both halves of `/decisions`: the server-rendered stream (zero client JS) and the
 * TanStack island that takes over when a reader starts filtering. One definition of a row means
 * the live view cannot quietly render a different table from the one that was crawled.
 *
 * SIX COLUMNS, AND EACH IS A FACT: what the shopper asked, which assistant answered, what the
 * result was, what it picked, how many stated requirements that pick met, and when we ran it.
 *
 * ## ONE LINE PER CELL (POLISH, filter-regions)
 *
 * Measured on the running page at 1440: the `<tbody>` was **899 of the route's 967 text nodes and
 * 1,442 of its 1,606 words** — 15 nodes and 24 words per row, because four of the six cells stacked
 * a second line under the first. Every one of those second lines was tested against what the row
 * already showed, and three of the four said nothing:
 *
 * | second line | 60 rows of it | why it is gone |
 * |---|---|---|
 * | `A/1` — prompt variant and repeat | 180 nodes | machine provenance, and the record page prints both in full (`a · verbatim`, `Repeat 1 of 3`) |
 * | `06:00Z` under the date | — | the date is the line that went; see below |
 * | `Sep 17, 2026` | 60 nodes, 180 words | **identical on all 60 rows of every view** — checked across `?brand=`, `?platform=`, `?outcome=`, `?cluster=` and `?sort=`. A column of the same nine characters sixty times is the "slop text" the owner has flagged three times. The date is stated once now, in the figure's caption, as the window the rows were captured in; the cell keeps the part that varies and orders the table. |
 * | `$95` under the pick | — | still here, moved onto the pick's own line |
 *
 * The breach label is the one second line that stays, because it is the only one carrying
 * something its own first line cannot: `0/1` says a requirement failed, `Budget exceeded` says
 * which. It now sits to the LEFT of the numeral rather than under it (POLISH §P5.2), so the
 * numeric column is still read down one right edge. `NOT CHECKED` and `NOTHING PICKED` stay for
 * the same reason they always have: an absence of measurement is never drawn as a blank.
 *
 * Also gone: the `—` glyphs. They were `aria-hidden` decoration in front of a readout that was
 * already saying it, so they cost a text node each and carried nothing.
 *
 * `{record.met}/{record.checked}` is one template string, not three JSX children. Three children
 * are three text nodes in the DOM — 180 of them across the table, for one reading.
 */
export function LedgerCells({ record }: { record: LedgerRecord }) {
  return (
    <>
      {/* THE SCENARIO LABEL, NOT THE PROMPT (POLISH §P1 / owner review).
          This cell used to print `record.asked` — the opening clause of the shopper's question —
          on every row. Sixty rows of a window that covers two or three scenarios meant the SAME
          17-word sentence 54 times: 1,062 words, the largest single block of text on the site, and
          every repetition after the first carried no information. The row carries the scenario and
          the budget, and links to the verbatim question on its own record. */}
      <TCell className="max-w-[26rem] min-w-[14rem]">
        <NextLink
          href={`/decisions/${record.id}`}
          className="interactive block truncate text-fg no-underline hover:underline"
        >
          {`${record.situation} · ${record.budget}`}
        </NextLink>
      </TCell>

      <TCell className="whitespace-nowrap">
        <span className="flex items-center gap-2 text-fg">
          <PlatformDot id={record.platformId} />
          {record.platform}
        </span>
      </TCell>

      <TCell className="whitespace-nowrap">
        <OutcomeBadge outcome={record.outcome} />
      </TCell>

      <TCell className="max-w-[18rem]">
        {record.pick ? (
          <span className="flex items-baseline gap-2">
            <span className="truncate text-fg">{record.pick}</span>
            {record.price !== null && (
              <span className="num shrink-0 text-rd-xs text-fg-caption">{`$${record.price}`}</span>
            )}
          </span>
        ) : (
          /* A pick that does not exist is drawn as absent, never as an empty string a reader has
             to interpret. */
          <span className="readout block text-rd-xs">NOTHING PICKED</span>
        )}
      </TCell>

      <TCell numeric className="whitespace-nowrap">
        {record.checked === 0 ? (
          <span className="readout block text-rd-xs">NOT CHECKED</span>
        ) : (
          <span className="inline-flex items-baseline justify-end gap-2">
            {/* The breach is printed; `ALL MET` is not. `3/3` already says all three were met.
                A failure still gets its label, in the flag colour, and it sits BEFORE the numeral
                so the one row that breached ends on the same pixel as the fifty-nine that did
                not (POLISH §P5.2). */}
            {record.breach !== null && (
              <span className="readout text-rd-xs text-flag">{record.breach}</span>
            )}
            <span className="num text-fg">{`${record.met}/${record.checked}`}</span>
          </span>
        )}
      </TCell>

      <TCell numeric className="whitespace-nowrap">
        <span className="num text-fg-caption">{`${record.time}Z`}</span>
      </TCell>
    </>
  );
}

/** The row itself, for a caller that is not composing cells of its own. */
export function LedgerRow({ record }: { record: LedgerRecord }) {
  return (
    <TRow>
      <LedgerCells record={record} />
    </TRow>
  );
}

/** The six column heads, in the order `LedgerCells` draws them. */
export const LEDGER_COLUMNS = [
  { key: "asked", label: "Asked", numeric: false },
  { key: "assistant", label: "Assistant", numeric: false },
  { key: "result", label: "Result", numeric: false },
  { key: "pick", label: "Pick", numeric: false },
  { key: "met", label: "Met", numeric: true },
  { key: "when", label: "When", numeric: true },
] as const;
