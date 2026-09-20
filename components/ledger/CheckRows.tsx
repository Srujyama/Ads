import { cn } from "@/lib/cn";
import type { ConstraintCheck, ConstraintCode } from "@/lib/corpus/types";

/**
 * What the pick had to meet, as `PASS` / `FAIL` rows (§8.7).
 *
 * Deliberately not `<GateList>`, which is the same shape with a different vocabulary: a gate reads
 * `PASS` / `HOLD`, where HOLD means the instrument withheld a figure. A breached requirement is not
 * withheld — it is a failure of the answer, and it reads `FAIL` in `--flag`, which is the only
 * thing that token ever means (§2.6 rule 4).
 *
 * The state is in the word, never in the colour alone, so it survives a greyscale print and a
 * screen reader reading the row out.
 */
export function CheckRows({
  checks,
  className,
}: {
  checks: ConstraintCheck[];
  className?: string;
}) {
  if (checks.length === 0) {
    return (
      <p className={cn("readout text-rd-xs", className)}>
        Nothing to check — recorded as missing, never as a pass
      </p>
    );
  }

  return (
    <dl className={cn("divide-y divide-rule-faint", className)}>
      {checks.map((check) => (
        <div
          key={`${check.code}-${check.label}`}
          className="grid grid-cols-[1fr_auto] items-baseline gap-4 py-2.5 first:pt-0 last:pb-0"
        >
          <dt className="min-w-0">
            <span className="block text-sm text-fg-secondary">{check.label}</span>
            {/* The published breach code — what a FAIL on this row would be called in the record,
                not a second name for the requirement above it. */}
            <span className="ident mt-0.5 block text-rd-xs text-fg-caption">
              {breachCode(check.code)}
            </span>
          </dt>
          <dd className="readout text-rd whitespace-nowrap">
            <span className={check.passed ? "text-fg" : "text-flag"}>
              {check.passed ? "PASS" : "FAIL"}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** `budget-exceeded` → `BUDGET_EXCEEDED`, the string the record publishes for a breach. */
function breachCode(code: ConstraintCode): string {
  return code.toUpperCase().replace(/-/g, "_");
}
