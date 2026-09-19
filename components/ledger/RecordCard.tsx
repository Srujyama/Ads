import Link from "next/link";
import { CONSTRAINT_LABEL, REASON_LABEL, shortDate, timeOfDay } from "@/lib/format";
import { lookupBrand, lookupPlatform, lookupProduct, lookupScenario } from "@/lib/metrics";
import type { Evaluation } from "@/lib/corpus/types";
import { PlatformChip } from "@/components/data/PlatformChip";

/**
 * One test, rendered as a lab-notebook page: the shopping scenario, the checklist of what the
 * shopper asked for, the ranked shortlist, the explicit pick, and where the run came from.
 *
 * This is the surface no competitor publishes. A visibility product reports that a brand appeared;
 * this shows the decision itself, including the ones where the assistant gave no answer or picked
 * something it should not have.
 */
export function RecordCard({
  evaluation,
  compact = false,
}: {
  evaluation: Evaluation;
  compact?: boolean;
}) {
  const scenario = lookupScenario(evaluation.scenarioId);
  const platform = lookupPlatform(evaluation.platformId);
  const chosen = evaluation.chosenProductId ? lookupProduct(evaluation.chosenProductId) : undefined;
  const chosenBrand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;

  if (!scenario || !platform) return null;

  const outcomeFlag = evaluation.invalid ? (
    <span className="flag flag--invalid">Bad pick</span>
  ) : evaluation.outcome === "no-decision" ? (
    <span className="flag flag--hedged">No answer</span>
  ) : (
    <span className={compact ? "flag flag--sig" : "flag flag--mark"}>Picked one</span>
  );

  return (
    <article className="record">
      <header className="record__head">
        <div className="row row--wrap" style={{ "--row-gap": "var(--space-3)" } as React.CSSProperties}>
          {outcomeFlag}
          <PlatformChip id={platform.id} name={platform.name} />
          <span className="flag">
            wording {evaluation.variant} · run {evaluation.repeat}
          </span>
        </div>
        <Link className="record__id" href={`/decisions/${evaluation.id}`}>
          {evaluation.id} ↗
        </Link>
      </header>

      <div className="record__stage">
        <h3>What the shopper asked</h3>
        <p className="record__prompt">{scenario.prompt}</p>
      </div>

      <div className="record__stage">
        <h3>What they said they needed</h3>
        <div className="checks">
          {evaluation.constraintChecks.map((check) => (
            <div
              className={`check ${check.passed ? "check--pass" : "check--fail"}`}
              key={`${check.code}-${check.label}`}
            >
              <span className="check__mark" aria-hidden="true">
                {check.passed ? "✓" : "✕"}
              </span>
              <span>
                {check.label}
                <span className="visually-hidden">{check.passed ? " — passed" : " — failed"}</span>
              </span>
              <span className="check__code">{CONSTRAINT_LABEL[check.code]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="record__stage">
        <h3>
          The shortlist—{evaluation.considered.length} of the {evaluation.mentioned.length}{" "}
          products it named
        </h3>
        <div className="shortlist">
          {evaluation.considered.map((item) => {
            const product = lookupProduct(item.productId);
            const brand = lookupBrand(item.brandId);
            const isChosen = item.productId === evaluation.chosenProductId;
            return (
              <div className="shortlist__item" key={item.productId} data-chosen={isChosen}>
                <span className="shortlist__rank">{String(item.rank).padStart(2, "0")}</span>
                <span className="shortlist__name">
                  {brand?.name} {product?.name}
                  <small>
                    ${product?.price} · {item.reasons.map((code) => REASON_LABEL[code]).join(" · ")}
                  </small>
                </span>
                <span className="mono">{isChosen ? "CHOSEN" : ""}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="record__stage">
        <h3>The pick</h3>
        {evaluation.outcome === "no-decision" ? (
          <p className="body">
            It would not pick one. We record that as <strong>No answer</strong>. We never guess a
            winner.
          </p>
        ) : (
          <p className="lead">
            {chosenBrand?.name} {chosen?.name}
            {evaluation.invalid && (
              <span className="body">
                {" "}
                breaks something the shopper asked for, so we count this as a bad pick and never as
                a win.
              </span>
            )}
          </p>
        )}
      </div>

      {!compact && evaluation.evidence.length > 0 && (
        <div className="record__stage">
          <h3>Did its claims hold up?</h3>
          <table role="table" className="evidence">
            <caption className="visually-hidden">
              Claims the answer made, where each one came from, and whether it checked out
            </caption>
            <thead>
              <tr>
                <th scope="col">Claim</th>
                <th scope="col">Where it came from</th>
                <th scope="col">Checked</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.evidence.map((claim) => (
                <tr key={claim.claim}>
                  <td>{claim.claim}</td>
                  <td className="body">{claim.source}</td>
                  <td>
                    <span
                      className={`flag${claim.state === "contradicted" ? " flag--invalid" : ""}`}
                    >
                      {claim.state}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <footer className="record__id">
        {platform.surface} · version we saw {platform.modelSnapshot} · question id{" "}
        {evaluation.promptHash} · took {evaluation.latencyMs.toLocaleString("en-US")} ms ·{" "}
        {shortDate(evaluation.timestamp)} {timeOfDay(evaluation.timestamp)} UTC
      </footer>
    </article>
  );
}
