import { count, pct } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

/**
 * The run provenance strip.
 *
 * It is the first element on every page because provenance is the product: run id, method version,
 * sample size and the ILLUSTRATIVE mark travel together and cannot be scrolled away from. The
 * ticker carries live instrument readings — no-decision rate, invalid rate, platform mix — which
 * are the numbers a visibility tool never shows.
 */
export function SignalBar({ context }: { context?: string }) {
  const { meta, overall, brands, platforms } = getBenchmark();

  const readings: Array<{ label: string; value: string }> = [
    { label: "This run", value: meta.runId },
    { label: "Decisions counted", value: count(meta.validDecisionCount) },
    { label: "Sample size", value: count(meta.effectiveN) },
    { label: "No answer", value: pct(overall.noDecisionRate) },
    { label: "Bad picks", value: pct(overall.invalidRate) },
    { label: "Consistency", value: pct(overall.stability) },
    { label: "Failed runs", value: pct(overall.providerFailureRate, 2) },
    { label: "Questions", value: count(meta.scenarioCount) },
    { label: "AI assistants", value: platforms.map((record) => record.platform.name).join(" · ") },
    { label: "Leader", value: `${brands[0]!.brand.name} ${pct(brands[0]!.choice.share)}` },
    { label: "Version", value: meta.version },
  ];

  return (
    <div className="signal">
      <span className="signal__mark" aria-hidden="true" />
      <div className="signal__fixed">
        <span>{context ?? "WHAT AI PICKS"}</span>
        <span>
          {meta.category} / {meta.market}
        </span>
        <span>
          <b>EXAMPLE DATA</b>
        </span>
      </div>
      <div className="signal__track">
        {/* Rendered twice so a 50% translation lands back on identical content. The duplicate is
            hidden from assistive technology so the readings are announced once. */}
        <div className="signal__ticker">
          <Readings readings={readings} />
          <Readings readings={readings} duplicate />
        </div>
      </div>
    </div>
  );
}

function Readings({
  readings,
  duplicate,
}: {
  readings: Array<{ label: string; value: string }>;
  duplicate?: boolean;
}) {
  return (
    <span className="signal__group" aria-hidden={duplicate ? "true" : undefined}>
      {readings.map((reading) => (
        <span className="signal__item" key={`${duplicate ? "d" : ""}${reading.label}`}>
          {reading.label} <em>{reading.value}</em>
        </span>
      ))}
    </span>
  );
}
