import { REASON_LABEL, REASON_OWNER } from "@/lib/format";
import type { ReasonCode } from "@/lib/corpus/types";

/** A reason code always travels with the function that owns the lever it implies. */
export function ReasonCodeTag({ code, showOwner = true }: { code: ReasonCode; showOwner?: boolean }) {
  return (
    <span className="reason">
      {REASON_LABEL[code]}
      {showOwner && <span className="reason__owner">{REASON_OWNER[code]}</span>}
    </span>
  );
}
