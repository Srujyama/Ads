import type { Evaluation } from "@/lib/corpus/types";
import { LedgerRow } from "./LedgerCells";
import { toLedgerRecord } from "./project";

/**
 * One evaluation as a single line of the capture log.
 *
 * Kept as the entry point other surfaces already import (`/dashboard/decisions` renders it inside
 * its own table). It is now a two-line component: the row markup lives in `LedgerCells`, which the
 * live grid draws too, and the projection from an `Evaluation` lives in `project.ts`, which is the
 * server-only half of the module.
 */
export function RecordRow({ evaluation }: { evaluation: Evaluation }) {
  const record = toLedgerRecord(evaluation);
  return record ? <LedgerRow record={record} /> : null;
}

export { OutcomeBadge } from "./OutcomeBadge";
export {
  OUTCOME_CODE,
  OUTCOME_LABEL,
  OUTCOME_NOTE,
  ledgerOutcome,
  type LedgerOutcome,
} from "./record";
