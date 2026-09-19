import Link from "next/link";
import { Callout, ChartFrame, PlatformSplit, ShareBar } from "@/components";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/Reveal";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import { WEIGHT_LABEL, count, pct, type WeightKey } from "@/lib/format";
import { getBenchmark, getBrandRecord, getCorpus } from "@/lib/metrics";
import { isValidDecision } from "@/lib/metrics/shares";

/**
 * Surface behaviour and drift.
 *
 * Paraphrase sensitivity is computed here rather than asserted: variants A and B are semantically
 * equivalent renderings of the same buyer situation, so the difference between our share under each
 * is a direct measurement of how much a result depends on wording. A benchmark that cannot report
 * this number has not earned the right to publish a ranking.
 */
export default function DashboardModels() {
  const { meta, platforms } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const corpus = getCorpus();

  const variantShare = (variant: "a" | "b") => {
    const subset = corpus.evaluations.filter(
      (evaluation) => evaluation.variant === variant && isValidDecision(evaluation),
    );
    const total = subset.reduce((sum, evaluation) => sum + evaluation.weight, 0);
    const ours = subset
      .filter((evaluation) => evaluation.chosenBrandId === record.brand.id)
      .reduce((sum, evaluation) => sum + evaluation.weight, 0);
    return total === 0 ? 0 : ours / total;
  };

  const shareA = variantShare("a");
  const shareB = variantShare("b");
  const paraphraseGap = Math.abs(shareA - shareB);
  const withinInterval = paraphraseGap < record.choice.interval.halfWidth;

  return (
    <DashboardShell current="models" title="AI assistants">
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="Our pick rate on each assistant"
          meta="tick = our average across all of them"
        />
        <PlatformSplit splits={record.platformSplit} baseline={record.choice.share} />
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="How each assistant behaves"
          meta="three ways it can go wrong, each measured on its own"
        />
        {/* The group wraps the table rather than the tbody: a `RevealGroup` renders a div, and the
            only legal place for one around table rows is outside the table. */}
        <RevealGroup stagger={0.05}>
          <table role="table" className="dt">
            <caption className="visually-hidden">
              How each AI assistant behaves, and how we do on it
            </caption>
            <thead>
              <tr>
                <th scope="col">Assistant</th>
                <th scope="col">No answer</th>
                <th scope="col">Bad picks</th>
                <th scope="col">Consistency</th>
                <th scope="col">Cares most about</th>
                <th scope="col">Us vs our average</th>
              </tr>
            </thead>
            <tbody>
              {platforms.map((entry) => {
                const split = record.platformSplit.find(
                  (item) => item.platform.id === entry.platform.id,
                )!;
                const weights = (
                  Object.entries(entry.platform.weights) as Array<[WeightKey, number]>
                ).sort((a, b) => b[1] - a[1]);
                return (
                  <RevealItem as="tr" key={entry.platform.id}>
                    <td>
                      <Link className="dt__link" href={`/platforms/${entry.platform.slug}`}>
                        <strong>{entry.platform.name}</strong>
                      </Link>
                    </td>
                    <td className="tnum">{pct(entry.noDecisionRate)}</td>
                    <td className="tnum">{pct(entry.invalidRate)}</td>
                    <td className="tnum">{pct(entry.stability, 0)}</td>
                    <td className="body" style={{ textAlign: "right" }}>
                      {WEIGHT_LABEL[weights[0]![0]]} · {WEIGHT_LABEL[weights[1]![0]]}
                    </td>
                    <td className="tnum">{split.index.toFixed(2)}×</td>
                  </RevealItem>
                );
              })}
            </tbody>
          </table>
        </RevealGroup>
      </Reveal>

      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <Reveal as="section" className="panel">
          <PanelHead
            title="Does the wording change the answer?"
            meta="we asked every scenario two ways, same meaning"
          />
          <ChartFrame
            caption={{
              n: meta.effectiveN,
              interval: `our own margin of error is ±${(record.choice.interval.halfWidth * 100).toFixed(1)} points`,
              method: meta.version,
            }}
          >
            <ShareBar
              labelWidth="8rem"
              rows={[
                { key: "a", label: "Wording A", value: shareA },
                { key: "b", label: "Wording B", value: shareB, mark: true },
              ]}
            />
          </ChartFrame>
          <Callout label={withinInterval ? "Inside our margin of error" : "Watch this"} tone={withinInterval ? "default" : "warn"}>
            Asking the same shopping scenario in different words moves our pick rate by{" "}
            <strong>{(paraphraseGap * 100).toFixed(1)} points</strong>. That is{" "}
            {withinInterval ? "inside" : "outside"} our margin of error. Any conclusion that rests
            on one exact wording is{" "}
            {withinInterval ? "not doing any work here" : "not safe to publish"}.
          </Callout>
        </Reveal>

        <Reveal as="section" className="panel">
          <PanelHead title="Where these answers came from" meta="what we can and cannot claim" />
          <RevealGroup stagger={0.05}>
            <table role="table" className="dt">
              <caption className="visually-hidden">Where each assistant’s answers came from</caption>
              <thead>
                <tr>
                  <th scope="col">Assistant</th>
                  <th scope="col">Mode</th>
                  <th scope="col">Version we saw</th>
                </tr>
              </thead>
              <tbody>
                {platforms.map((entry) => (
                  <RevealItem as="tr" key={entry.platform.id}>
                    <td>{entry.platform.name}</td>
                    <td className="body" style={{ textAlign: "right" }}>{entry.platform.surface}</td>
                    <td className="mono">{entry.platform.modelSnapshot}</td>
                  </RevealItem>
                ))}
              </tbody>
            </table>
          </RevealGroup>
          <Callout label="What we cannot tell you" tone="limit">
            These are <strong>the assistants people actually use</strong>, not specific model
            versions. What we watched was a consumer product in one mode. Saying a result belongs
            to a particular model version would be a misrepresentation, and we do not say it. If
            the assistants start telling us more, we will report more.
          </Callout>
        </Reveal>
      </div>

      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="When we change how we measure"
          meta={`${count(meta.evaluationCount)} questions this run`}
        />
        <p className="body">
          When we change how we measure, we mark it on every chart instead of smoothing it away. A
          big change starts a new line rather than rewriting the old one. We are on version{" "}
          <strong>{meta.version}</strong>, and the switch from the last one shows as a marker on
          the twelve-week charts.
        </p>
      </Reveal>
    </DashboardShell>
  );
}
