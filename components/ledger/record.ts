import type { Evaluation, PlatformId, ReasonCode } from "@/lib/corpus/types";

/**
 * The ledger's vocabulary, and the flat shape a row is drawn from.
 *
 * PURE ON PURPOSE. Nothing here imports `lib/metrics`, so this module is safe to pull into the
 * client island: the type imports erase, and what survives the bundler is four label maps and one
 * branch. The corpus stays on the server, where it is 1.2 MB of generated evaluations.
 */

/**
 * The four states a record can be in.
 *
 * `invalid` is not a value of `Evaluation["outcome"]` — a breaching recommendation is stored as a
 * decision with `invalid: true`. It is promoted to a peer of the other three here because that is
 * what these pages exist to make visible: a bad pick is a distinct result, never a win and never
 * quietly folded into one.
 */
export type LedgerOutcome = "decision" | "no-decision" | "invalid" | "provider-failure";

export function ledgerOutcome(evaluation: Evaluation): LedgerOutcome {
  if (evaluation.outcome === "provider-failure") return "provider-failure";
  if (evaluation.invalid) return "invalid";
  return evaluation.outcome;
}

export const OUTCOME_LABEL: Record<LedgerOutcome, string> = {
  decision: "Picked one",
  "no-decision": "No answer",
  invalid: "Bad pick",
  "provider-failure": "Failed run",
};

/** The same four, as the machine strings a column head and a chip are set in. */
export const OUTCOME_CODE: Record<LedgerOutcome, string> = {
  decision: "PICKED",
  "no-decision": "NO ANSWER",
  invalid: "BAD PICK",
  "provider-failure": "FAILED RUN",
};

/**
 * What each outcome means for the numbers we publish — a counting rule, not a description.
 *
 * §14.2 keeps prose only where it states "a limit the reader cannot infer from the figure", and
 * that is exactly what these are: the count on screen cannot tell you that a bad pick is excluded
 * from pick rate. Each was 25–40 words before the amendment and is now one clause.
 */
export const OUTCOME_NOTE: Record<LedgerOutcome, string> = {
  decision: "Counts toward pick rate.",
  "no-decision": "Never guessed into a winner.",
  invalid: "Breached a requirement. Never a win.",
  "provider-failure": "No usable answer. Outside every published number.",
};

/**
 * One evaluation, flattened to what a row draws.
 *
 * Every field is a string, a number or null — serialisable, so the same records feed the
 * server-rendered stream and the client grid without a second projection, and so the RSC payload
 * carries 60 rows rather than 60 evaluations with their mention lists and evidence arrays.
 *
 * `asked` — the opening clause of the shopper's question — is NOT here, and that is the point.
 * It left the row when the cell stopped printing it, and leaving the field behind would have kept
 * shipping the same 17-word sentence sixty times over the wire to a client component that never
 * draws it. The verbatim question lives on `/decisions/[id]`, in full.
 */
export type LedgerRecord = {
  id: string;
  situation: string;
  budget: string;
  platformId: PlatformId;
  platform: string;
  variant: "a" | "b";
  repeat: number;
  outcome: LedgerOutcome;
  /** `Brand Product`, or null where nothing was picked. */
  pick: string | null;
  price: number | null;
  met: number;
  checked: number;
  /** The first breached requirement, as its published label. Null when nothing failed. */
  breach: string | null;
  reasons: ReasonCode[];
  /** ISO 8601, for sorting. `date`/`time` are the rendered halves. */
  at: string;
  date: string;
  time: string;
};

/** The sort grammar of `/decisions`. These keys are the public URL vocabulary. */
export const SORT_LABEL = {
  when: "When",
  assistant: "Assistant",
  result: "Result",
  met: "Met",
} as const;

export type LedgerSort = keyof typeof SORT_LABEL;

export function isLedgerSort(value: string | undefined): value is LedgerSort {
  return value !== undefined && Object.hasOwn(SORT_LABEL, value);
}

/** Rank order of the outcomes when the stream is sorted by result: the exceptions first. */
const OUTCOME_RANK: Record<LedgerOutcome, number> = {
  invalid: 0,
  "no-decision": 1,
  decision: 2,
  "provider-failure": 3,
};

/**
 * One comparator, used by both halves of the stream.
 *
 * The server sorts with it for the `?sort=` view, and the island hands the same functions to
 * TanStack's `sortFn` so a live re-sort cannot disagree with the URL it was seeded from.
 */
export const SORT_FN: Record<LedgerSort, (a: LedgerRecord, b: LedgerRecord) => number> = {
  when: (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  assistant: (a, b) => a.platform.localeCompare(b.platform) || a.at.localeCompare(b.at),
  result: (a, b) => OUTCOME_RANK[a.outcome] - OUTCOME_RANK[b.outcome] || a.at.localeCompare(b.at),
  /* Fewest requirements met first: the rows worth reading are the ones that failed something. */
  met: (a, b) =>
    (a.checked === 0 ? 2 : a.met / a.checked) - (b.checked === 0 ? 2 : b.met / b.checked) ||
    a.at.localeCompare(b.at),
};

export function sortRecords(records: LedgerRecord[], sort: LedgerSort): LedgerRecord[] {
  return [...records].sort(SORT_FN[sort]);
}
