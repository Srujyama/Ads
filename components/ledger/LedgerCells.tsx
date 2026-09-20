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
 * Under §14 the row's second line is machine voice — situation, budget, wording, repeat — never a
 * sentence about the row.
 */
export function LedgerCells({ record }: { record: LedgerRecord }) {
  return (
    <>
      <TCell className="max-w-[26rem] min-w-[14rem]">
        <NextLink
          href={`/decisions/${record.id}`}
          className="interactive block truncate text-fg no-underline hover:underline"
        >
          {record.asked}
        </NextLink>
        <span className="readout mt-0.5 block truncate text-rd-xs">
          {record.situation} · {record.budget}
        </span>
      </TCell>

      <TCell className="whitespace-nowrap">
        <span className="flex items-center gap-2 text-fg">
          <PlatformDot id={record.platformId} />
          {record.platform}
        </span>
        <span className="ident mt-0.5 block text-rd-xs text-fg-caption">
          {record.variant.toUpperCase()}/{record.repeat}
        </span>
      </TCell>

      <TCell className="whitespace-nowrap">
        <OutcomeBadge outcome={record.outcome} />
      </TCell>

      <TCell className="max-w-[16rem]">
        {record.pick ? (
          <>
            <span className="block truncate text-fg">{record.pick}</span>
            {record.price !== null && (
              <span className="num mt-0.5 block text-rd-xs text-fg-caption">${record.price}</span>
            )}
          </>
        ) : (
          /* A pick that does not exist is drawn as absent, never as an empty string a reader has
             to interpret. The em dash is decorative; the readout under it carries the reading. */
          <>
            <span aria-hidden className="block text-fg-faint">
              —
            </span>
            <span className="readout block text-rd-xs">NOTHING PICKED</span>
          </>
        )}
      </TCell>

      <TCell className="text-right whitespace-nowrap">
        {record.checked === 0 ? (
          <>
            <span aria-hidden className="block text-fg-faint">
              —
            </span>
            <span className="readout block text-rd-xs">NOT CHECKED</span>
          </>
        ) : (
          <>
            <span className="num block text-fg">
              {record.met}/{record.checked}
            </span>
            <span
              className="readout mt-0.5 block text-rd-xs data-[breach=true]:text-flag"
              data-breach={record.breach !== null}
            >
              {record.breach ?? "ALL MET"}
            </span>
          </>
        )}
      </TCell>

      <TCell className="text-right whitespace-nowrap">
        <span className="num block text-fg-secondary">{record.date}</span>
        <span className="ident mt-0.5 block text-rd-xs text-fg-caption">{record.time}Z</span>
      </TCell>
    </>
  );
}

/** The row itself, for a caller that is not composing cells of its own. */
export function LedgerRow({ record }: { record: LedgerRecord }) {
  return (
    <TRow className="h-auto align-top [&>td]:py-2">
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
