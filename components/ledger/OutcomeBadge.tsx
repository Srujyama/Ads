import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { OUTCOME_CODE, type LedgerOutcome } from "./record";

/**
 * The outcome, as a tick on an instrument.
 *
 * THE ORDINARY RESULT IS THE QUIET ONE. `decision` is four rows in five, so an accent badge here
 * would make the Result column sixty of the brightest objects on the page, all saying the thing
 * you would have assumed anyway. Emphasis spent on the common case cannot be spent on the
 * exception, and the exceptions — a bad pick, a refusal — are the entire reason this stream is
 * published. So `decision` takes the plain outline badge, and the two that need reading carry a
 * signal that is not colour alone: `invalid` takes `--flag` (§2.6 rule 4: the instrument caught a
 * failure) *and* reads BAD PICK; a failed run is dashed *and* reads FAILED RUN. Nothing here takes
 * the accent — on this palette the accent means chosen/measured, and a refusal is neither.
 */
const TONE: Record<LedgerOutcome, BadgeTone> = {
  decision: "outline",
  "no-decision": "neutral",
  invalid: "flag",
  "provider-failure": "neutral",
};

export function OutcomeBadge({
  outcome,
  className,
}: {
  outcome: LedgerOutcome;
  className?: string;
}) {
  return (
    <Badge
      tone={TONE[outcome]}
      size="sm"
      className={cn(outcome === "provider-failure" && "border-dashed", className)}
    >
      {OUTCOME_CODE[outcome]}
    </Badge>
  );
}
