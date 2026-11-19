import clsx from "clsx";

/**
 * The instrument self-test (docs/DESIGN-SYSTEM.md §8.2 §06): the trust section rendered as a POST
 * screen rather than as three reassuring sentences. Two mono columns, one row per publication
 * gate, each either `PASS` (accent — measured, cleared) or `HOLD` (flag — the instrument caught
 * a failure, which is the only thing `--flag` ever means, §2.6 rule 4).
 *
 * The rows are real data from `lib/api.ts` and `docs/05-failure-gates.md`; this component only
 * draws them, which is why it takes the gates rather than reading them.
 */
export type Gate = {
  /** Short machine name, e.g. `REPLICATION`. Set in `ident` so a slashed zero is possible. */
  code: string;
  label: string;
  passed: boolean;
};

export function GateList({ gates, className }: { gates: Gate[]; className?: string }) {
  return (
    <dl className={clsx("divide-y divide-rule-faint", className)}>
      {gates.map((gate) => (
        <div
          key={gate.code}
          className="grid grid-cols-[1fr_auto] items-baseline gap-4 py-2.5 first:pt-0 last:pb-0"
        >
          <dt className="min-w-0">
            <span className="ident text-rd text-fg-caption">{gate.code}</span>
            <span className="mt-0.5 block text-sm text-fg-secondary">{gate.label}</span>
          </dt>
          <dd className="readout text-rd whitespace-nowrap">
            <span className={gate.passed ? "text-accent" : "text-flag"}>
              {gate.passed ? "PASS" : "HOLD"}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
