import { count, shortDate } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

/**
 * The ILLUSTRATIVE mark.
 *
 * docs/05-failure-gates.md lists "illustrative UI data escaping into a public claim" as a
 * cross-cutting kill rule. This component is how that rule is enforced in the interface: it appears
 * on every page and inside every share image, so a screenshot cannot separate a figure from its
 * provenance.
 */
export function ProvenanceStamp({ variant = "inline" }: { variant?: "inline" | "block" }) {
  const { meta } = getBenchmark();

  if (variant === "block") {
    return (
      <div className="stamp stamp--block">
        <span>
          Example data: made up to show how this works, not real brand performance.
        </span>
        <span>
          {meta.version} · {meta.runId} · {count(meta.validDecisionCount)} decisions counted
        </span>
      </div>
    );
  }

  return (
    <span className="stamp">
      Example data · {meta.version} · {shortDate(`${meta.runDate}T00:00:00Z`)}
    </span>
  );
}
