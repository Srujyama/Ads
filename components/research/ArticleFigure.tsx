import Link from "next/link";
import {
  ChartFrame,
  FunnelRail,
  ReasonProfile,
  ShareBar,
  Sparkline,
  StabilityDist,
} from "@/components";
import { count, pct } from "@/lib/format";
import {
  getBenchmark,
  getCorpus,
  getExperiments,
} from "@/lib/metrics";
import { isValidDecision } from "@/lib/metrics/shares";
import type { FigureKey } from "@/lib/research";

/**
 * Figures inside research pieces are computed from the live corpus, not pasted in.
 *
 * An article that quotes a number the benchmark no longer reports is how a research hub stops being
 * evidence and starts being marketing. Binding each piece to a figure key means a published article
 * cannot silently drift from the instrument it describes.
 */
export function ArticleFigure({ figure, note }: { figure: FigureKey; note?: string }) {
  const { meta, brands, platforms, funnel, funnelBrand, overall } = getBenchmark();

  /*
   * Captions are per figure, not one object reused for all of them.
   *
   * A single shared caption asserted "95% cluster bootstrap" over the platform-behaviour and
   * stability figures — the exact rates `/platforms` spends a callout explaining have no published
   * interval. That is the site contradicting its own methodology on the page whose entire premise
   * is not doing that, so each key states what is actually true of its own figure.
   */
  const shareCaption = {
    n: meta.effectiveN,
    interval: "margin of error shown on the pick rate",
    method: meta.version,
  };

  const rateCaption = {
    n: meta.effectiveN,
    interval: "no margin of error published for these rates at this version",
    method: meta.version,
  };

  switch (figure) {
    case "funnel":
      return (
        <ChartFrame
          title={`${funnelBrand.name}: named, shortlisted, picked`}
          caption={{
            n: meta.effectiveN,
            interval:
              "margin of error shown on the pick rate; the other two are straight counts over the same set of tests",
            method: meta.version,
          }}
        >
          <FunnelRail stages={funnel} brandName={funnelBrand.name} />
          {note && <p className="body">{note}</p>}
        </ChartFrame>
      );

    case "index-table":
      return (
        <ChartFrame
          title="The index, plus how often each brand wins once it is shortlisted"
          caption={{
            n: meta.effectiveN,
            interval: "margin of error shown on the picked column only; named and shortlisted are straight counts over the same set of tests",
            method: meta.version,
          }}
        >
          <table role="table" className="dt">
            <caption className="visually-hidden">Pick rate, how often each brand is shortlisted, and how often it wins once shortlisted</caption>
            <thead>
              <tr>
                <th scope="col">Brand</th>
                <th scope="col">Named</th>
                <th scope="col">Shortlisted</th>
                <th scope="col">Picked</th>
                <th scope="col">Wins when shortlisted</th>
                <th scope="col">12 weeks</th>
              </tr>
            </thead>
            <tbody>
              {brands.map((record) => (
                <tr key={record.brand.id}>
                  <td>
                    <Link className="link-quiet" href={`/brands/${record.brand.slug}`}>
                      <strong>{record.brand.name}</strong>
                    </Link>
                  </td>
                  <td className="tnum">{pct(record.mention.share, 0)}</td>
                  <td className="tnum">{pct(record.consideration.share, 0)}</td>
                  <td className="tnum">{pct(record.choice.share)}</td>
                  <td className="tnum">{pct(record.conversion, 0)}</td>
                  <td>
                    <Sparkline
                      points={record.history.map((point) => point.value)}
                      label={`${record.brand.name} pick rate`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {note && <p className="body">{note}</p>}
        </ChartFrame>
      );

    case "platform-behaviour":
      return (
        <ChartFrame title="How each assistant behaves" caption={rateCaption}>
          <table role="table" className="dt">
            <caption className="visually-hidden">How often each assistant gives no answer, makes a bad pick, and repeats itself</caption>
            <thead>
              <tr>
                <th scope="col">AI assistant</th>
                <th scope="col">No answer</th>
                <th scope="col">Bad picks</th>
                <th scope="col">Consistency</th>
                <th scope="col">Usually picks</th>
              </tr>
            </thead>
            <tbody>
              {platforms.map((record) => (
                <tr key={record.platform.id}>
                  <td>
                    <Link className="link-quiet" href={`/platforms/${record.platform.slug}`}>
                      <strong>{record.platform.name}</strong>
                    </Link>
                  </td>
                  <td className="tnum">{pct(record.noDecisionRate)}</td>
                  <td className="tnum">{pct(record.invalidRate)}</td>
                  <td className="tnum">{pct(record.stability, 0)}</td>
                  <td className="body" style={{ textAlign: "right" }}>
                    {record.shares[0]!.brand.name} {pct(record.shares[0]!.share, 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {note && <p className="body">{note}</p>}
        </ChartFrame>
      );

    case "invalid-by-platform":
      return (
        <ChartFrame
          title="Picks that broke something the shopper asked for"
          caption={{ ...rateCaption, extra: ["out of every pick that assistant made"] }}
        >
          <ShareBar
            labelWidth="8rem"
            rows={[...platforms]
              .sort((a, b) => b.invalidRate - a.invalidRate)
              .map((record, index) => ({
                key: record.platform.id,
                label: record.platform.name,
                href: `/platforms/${record.platform.slug}`,
                value: record.invalidRate,
                mark: index === 0,
                note: `${pct(record.noDecisionRate, 0)} no answer`,
              }))}
          />
          {note && <p className="body">{note}</p>}
        </ChartFrame>
      );

    case "brand-blind":
    case "evidence-equalised": {
      const experiment = getExperiments().find((entry) => entry.id === figure)!;
      return (
        <ChartFrame
          title={`${experiment.name}: what it did to the pick rate`}
          aside={<span className="flag flag--sig">same questions, one thing changed</span>}
          caption={{
            ...shareCaption,
            interval: "margin of error shown on the change itself",
            extra: [experiment.treatment],
          }}
        >
          <ShareBar
            labelWidth="8rem"
            rows={experiment.effects.map((effect) => ({
              key: effect.brand.id,
              label: effect.brand.name,
              href: `/brands/${effect.brand.slug}`,
              value: Math.abs(effect.delta),
              mark: effect.delta < 0,
              note: `${effect.delta > 0 ? "+" : "−"}${(Math.abs(effect.delta) * 100).toFixed(1)} points${effect.significant ? "" : " · too close to call"}`,
            }))}
          />
          {note && <p className="body">{note}</p>}
        </ChartFrame>
      );
    }

    case "stability": {
      // Bucket every scenario x platform x variant cell by how often its modal winner repeats.
      // Reporting the shape rather than one averaged percentage is the whole argument of the piece.
      const cells = new Map<string, string[]>();
      for (const evaluation of getCorpus().evaluations) {
        if (!isValidDecision(evaluation)) continue;
        const key = `${evaluation.scenarioId}|${evaluation.platformId}|${evaluation.variant}`;
        const bucket = cells.get(key);
        if (bucket) bucket.push(evaluation.chosenBrandId!);
        else cells.set(key, [evaluation.chosenBrandId!]);
      }

      let unanimous = 0;
      let majority = 0;
      let split = 0;
      for (const winners of cells.values()) {
        if (winners.length < 2) continue;
        const tally = new Map<string, number>();
        for (const winner of winners) tally.set(winner, (tally.get(winner) ?? 0) + 1);
        const rate = Math.max(...tally.values()) / winners.length;
        if (rate === 1) unanimous += 1;
        else if (rate >= 0.6) majority += 1;
        else split += 1;
      }

      return (
        <ChartFrame
          title="How often asking again gets the same answer"
          caption={{
            n: overall.stabilityCells,
            interval: "no margin of error: this is an average across cells, not a rate",
            method: meta.version,
            extra: [`${count(overall.stabilityCells)} cells · mean ${pct(overall.stability, 0)}`],
          }}
        >
          <StabilityDist
            buckets={[
              { label: "Same winner every time", note: `${count(unanimous)} cells`, value: unanimous },
              { label: "Usually the same winner", note: `${count(majority)} cells`, value: majority },
              { label: "No settled winner", note: `${count(split)} cells`, value: split },
            ]}
          />
          {note && <p className="body">{note}</p>}
        </ChartFrame>
      );
    }

    default: {
      const record = brands[0]!;
      return (
        <ChartFrame
          title={`${record.brand.name}: the reasons it wins and loses`}
          caption={{
            n: record.ownEffectiveN,
            interval: "no margin of error: this is a breakdown of the reasons given, not an estimated rate",
            method: meta.version,
          }}
        >
          <ReasonProfile wins={record.winReasons} losses={record.lossReasons} />
        </ChartFrame>
      );
    }
  }
}
