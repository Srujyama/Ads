import { pct } from "@/lib/format";
import type { FunnelStage } from "@/lib/metrics";

/**
 * Mentioned → Considered → Chosen → Purchased, for one brand.
 *
 * This single figure carries the category argument: a brand named in four answers out of five can
 * still win fewer than one decision in five. "Purchased" is rendered as explicitly unmeasured
 * rather than estimated — inventing it is the exact overreach docs/05-failure-gates.md forbids.
 */
export function FunnelRail({ stages, brandName }: { stages: FunnelStage[]; brandName: string }) {
  const scale = Math.max(...stages.map((stage) => stage.value ?? 0), 0.0001);

  return (
    <div className="funnel">
      {stages.map((stage) => {
        const measured = stage.value !== null;
        const isChoice = stage.id === "chosen";
        return (
          <div
            className="funnel__step"
            key={stage.id}
            data-mark={isChoice ? "true" : undefined}
            data-unmeasured={measured ? undefined : "true"}
          >
            <div
              className="funnel__bar"
              style={{ "--v": `${((stage.value ?? 0) / scale) * 100}%` } as React.CSSProperties}
              aria-hidden="true"
            />
            <div className="funnel__text">
              <span className="funnel__label">{stage.label}</span>
              <span className="funnel__note">{stage.note}</span>
            </div>
            <div className="funnel__value" data-unmeasured={measured ? undefined : "true"}>
              {measured ? (
                pct(stage.value!)
              ) : (
                <>
                  Not measured
                  <span className="visually-hidden">
                    {`—we cannot see whether anyone actually bought a ${brandName} shoe`}
                  </span>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
