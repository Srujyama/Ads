import { Figure } from "@/components/charts/Figure";
import { FunnelRail } from "@/components/charts/FunnelRail";
import { RankedBars } from "@/components/charts/RankedBars";
import { StabilityDist } from "@/components/charts/StabilityDist";
import { TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { Link } from "@/components/ui/Link";
import { count, pct, pts } from "@/lib/format";
import { getBenchmark, getCorpus, getExperiments } from "@/lib/metrics";
import { isValidDecision } from "@/lib/metrics/shares";
import type { FigureKey } from "@/lib/research";
import type { ReactNode } from "react";

/**
 * The figures inside a research article, as NUMBERED `<Figure>`s (§3.7, §7.3).
 *
 * ## Why this is here rather than in `components/research/`
 *
 * `ArticleFigure` draws the same seven figures in the legacy `ChartFrame`, which is `.chart__frame`
 * from the legacy data sheet — a filled, rimmed panel. §8.6 forbids a panel on an editorial route,
 * and §3.7 asks for the article's figures to be numbered `<Figure>`s so the piece can be cited:
 * *"Fig. 3"* in the rail, a `FigureRegister` at the foot, and one CSS counter behind both.
 *
 * So the mapping is route-local. It returns the `<Figure>` **and** the triple the register needs —
 * `{id, title, n}` — because there is no safe cross-component registry under streaming RSC: the
 * page that renders the figures is the thing that knows them.
 *
 * Every figure is still computed from the live corpus, never pasted in. An article that quotes a
 * number the benchmark no longer reports is how a research hub stops being evidence.
 *
 * ## The captions are not cut
 *
 * §14.2: the copy budget never cuts an uncertainty statement. Each caption states `n` and **the
 * method** — including, where it is the truth, that there is no interval at all. `note` is the one
 * line of prose a figure is allowed, and it is the article's own `figureNote`.
 */

export type ArticleFigureSpec = {
  id: string;
  title: string;
  /** Effective sample size, for the register. */
  n: number;
  node: ReactNode;
};

/** The repeat distribution, bucketed by cell. Reporting the shape rather than one averaged rate. */
function stabilityBuckets() {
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

  return [
    { label: "Same winner every time", note: `${count(unanimous)} cells`, value: unanimous },
    { label: "Usually the same winner", note: `${count(majority)} cells`, value: majority },
    { label: "No settled winner", note: `${count(split)} cells`, value: split },
  ];
}

export function articleFigure(key: FigureKey, note?: string): ArticleFigureSpec {
  const { meta, brands, platforms, funnel, funnelBrand, overall } = getBenchmark();
  const n = meta.effectiveN;

  switch (key) {
    case "funnel":
      return {
        id: "funnel",
        title: `${funnelBrand.name}: named, shortlisted, picked`,
        n,
        node: (
          <Figure
            id="funnel"
            title={`${funnelBrand.name}: named, shortlisted, picked`}
            caption={{
              n,
              uncertainty:
                "95% interval on the pick rate; named and shortlisted are counts over the same tests",
              note,
            }}
          >
            <FunnelRail stages={funnel} brandName={funnelBrand.name} />
          </Figure>
        ),
      };

    case "stability":
      return {
        id: "stability",
        title: "Repeat rate, by cell",
        n,
        node: (
          <Figure
            id="stability"
            title="Repeat rate, by cell"
            caption={{
              n,
              uncertainty: "no interval: a mean over cells, not a ratio estimate",
              note,
            }}
          >
            <StabilityDist buckets={stabilityBuckets()} overall={overall.stability} />
          </Figure>
        ),
      };

    case "index-table":
      return {
        id: "index",
        title: "Named, shortlisted, picked — and who converts",
        n,
        node: (
          <Figure
            id="index"
            title="Named, shortlisted, picked — and who converts"
            caption={{
              n,
              uncertainty: "95% interval on the pick rate; the other columns are counts",
              note,
            }}
          >
            <div className="max-md:scroll-aware-x max-md:overflow-x-auto">
              <Table className="text-sm">
                <THead>
                  <TRow>
                    <TH>Brand</TH>
                    <TH numeric>Named</TH>
                    <TH numeric>Shortlisted</TH>
                    <TH numeric>Picked</TH>
                    <TH numeric>Wins when shortlisted</TH>
                  </TRow>
                </THead>
                <tbody>
                  {brands.map((record) => (
                    <TRow key={record.brand.id}>
                      <TCell className="text-fg">
                        <Link href={`/brands/${record.brand.slug}`}>{record.brand.name}</Link>
                      </TCell>
                      <TCell className="text-right tabular-nums">
                        {pct(record.mention.share, 0)}
                      </TCell>
                      <TCell className="text-right tabular-nums">
                        {pct(record.consideration.share, 0)}
                      </TCell>
                      <TCell className="text-right tabular-nums text-fg">
                        {pct(record.choice.share)}
                      </TCell>
                      <TCell className="text-right tabular-nums">
                        {pct(record.conversion, 0)}
                      </TCell>
                    </TRow>
                  ))}
                </tbody>
              </Table>
            </div>
          </Figure>
        ),
      };

    case "platform-behaviour":
      return {
        id: "platform-behaviour",
        title: "How each assistant behaves",
        n,
        node: (
          <Figure
            id="platform-behaviour"
            title="How each assistant behaves"
            caption={{
              n,
              uncertainty: "no interval published for these rates at this method version",
              note,
            }}
          >
            <div className="max-md:scroll-aware-x max-md:overflow-x-auto">
              <Table className="text-sm">
                <THead>
                  <TRow>
                    <TH>Assistant</TH>
                    <TH numeric>No answer</TH>
                    <TH numeric>Bad picks</TH>
                    <TH numeric>Repeats</TH>
                  </TRow>
                </THead>
                <tbody>
                  {platforms.map((record) => (
                    <TRow key={record.platform.id}>
                      <TCell className="text-fg">
                        <Link href={`/platforms/${record.platform.slug}`}>
                          {record.platform.name}
                        </Link>
                      </TCell>
                      <TCell className="text-right tabular-nums">
                        {pct(record.noDecisionRate)}
                      </TCell>
                      <TCell className="text-right tabular-nums">{pct(record.invalidRate)}</TCell>
                      <TCell className="text-right tabular-nums">{pct(record.stability, 0)}</TCell>
                    </TRow>
                  ))}
                </tbody>
              </Table>
            </div>
          </Figure>
        ),
      };

    case "invalid-by-platform": {
      const rows = [...platforms]
        .sort((a, b) => b.invalidRate - a.invalidRate)
        .map((record, index) => ({
          key: record.platform.id,
          label: record.platform.name,
          href: `/platforms/${record.platform.slug}`,
          value: record.invalidRate,
          mark: index === 0,
          note: `${pct(record.noDecisionRate, 0)} no answer`,
        }));

      return {
        id: "invalid",
        title: "Picks that broke something the shopper asked for",
        n,
        node: (
          <Figure
            id="invalid"
            title="Picks that broke something the shopper asked for"
            caption={{
              n,
              uncertainty: "no interval published for these rates at this method version",
              note,
            }}
          >
            <RankedBars rows={rows} labelWidth="8rem" />
          </Figure>
        ),
      };
    }

    case "brand-blind":
    case "evidence-equalised": {
      const experiment = getExperiments().find((entry) => entry.id === key)!;
      const rows = experiment.effects.map((effect) => ({
        key: effect.brand.id,
        label: effect.brand.name,
        href: `/brands/${effect.brand.slug}`,
        value: Math.abs(effect.delta),
        mark: effect.delta < 0,
        note: `${effect.delta > 0 ? "+" : "−"}${pts(Math.abs(effect.delta))} pts${
          effect.significant ? "" : " · too close to call"
        }`,
      }));

      return {
        id: key,
        title: `${experiment.name}: what it did to the pick rate`,
        n,
        node: (
          <Figure
            id={key}
            title={`${experiment.name}: what it did to the pick rate`}
            aside={
              <span className="readout text-rd text-fg-caption">ONE THING CHANGED</span>
            }
            caption={{ n, uncertainty: "95% interval on the change itself", note }}
          >
            <RankedBars rows={rows} labelWidth="8rem" />
          </Figure>
        ),
      };
    }
  }
}
