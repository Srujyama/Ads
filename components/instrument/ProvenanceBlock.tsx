import clsx from "clsx";
import { count, shortDate } from "@/lib/format";
import type { Benchmark } from "@/lib/metrics";
import { Readout } from "./Readout";

/**
 * The edition, stated in full (DESIGN-SYSTEM.md §6.2, §8.1): method version, run id, run date,
 * the field, the panel it was measured over, and the counts behind it.
 *
 * Every line is `--fg-caption` and never `--fg-faint`. That is the caption inversion (§2.2):
 * `--fg-faint` is reserved for text that is duplicated somewhere stronger on the page, and
 * provenance is not duplicated anywhere — it IS the stronger thing.
 *
 * The run id is upper-cased in JS rather than with `uppercase`, because `ident` sets
 * `text-transform: none` and stacking the two on one element makes the result depend on
 * utility order.
 */
export function ProvenanceBlock({
  meta,
  className,
}: {
  meta: Benchmark["meta"];
  className?: string;
}) {
  return (
    <dl
      className={clsx(
        "grid gap-x-8 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      <Readout k="METHOD" v={meta.version} />
      <Readout k="RUN" v={<span className="ident">{meta.runId.toUpperCase()}</span>} />
      <Readout k="RUN DATE" v={shortDate(meta.runDate)} />
      <Readout k="FIELD" v={`${meta.category}, ${meta.market}`} />
      <Readout
        k="PANEL"
        v={`${count(meta.platformCount)} ASSISTANTS · ${count(meta.scenarioCount)} QUESTIONS`}
      />
      <Readout
        k="REPEATS"
        v={`${count(meta.repeatCount)} × ${count(meta.variantCount)} WORDINGS`}
      />
      <Readout k="EVALUATIONS" v={count(meta.evaluationCount)} />
      <Readout k="VALID DECISIONS" v={count(meta.validDecisionCount)} />
      <Readout k="N_EFF" v={count(meta.effectiveN)} />
    </dl>
  );
}
