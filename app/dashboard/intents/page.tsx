import Link from "next/link";
import { ChartFrame, IntentGrid, ShareBar } from "@/components";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import { count, pct } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

export default function DashboardIntents() {
  const { meta, brands, clusters } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  const ours = [...record.clusterShares].sort((a, b) => b.share - a.share);
  const overIndexed = ours.filter((entry) => entry.share > record.choice.share);
  const underIndexed = [...ours].reverse().filter((entry) => entry.share < record.choice.share);

  return (
    <DashboardShell current="intents" title="Shopping scenarios">
      <section className="panel panel--wide">
        <PanelHead
          title="Where we stand in each scenario"
          meta={`our average ${pct(record.choice.share)} · ${meta.scenarioCount} questions across ${clusters.length} scenarios`}
        />
        <p className="body">
          The headline number is an average over twelve different contests. {overIndexed.length} of
          them are above our average and {underIndexed.length} below it. That is the difference
          between a brand problem and a scenario problem.
        </p>
        <ShareBar
          labelWidth="12rem"
          rows={ours.map((entry) => ({
            key: entry.cluster.id,
            label: entry.cluster.name,
            href: `/intents/${entry.cluster.slug}`,
            value: entry.share,
            mark: entry.share > record.choice.share,
            note: `rank ${entry.rank} · ${count(entry.count)} decisions`,
          }))}
          digits={0}
        />
      </section>

      <section className="panel panel--wide">
        <PanelHead
          title="The whole category, scenario by scenario"
          meta="pick rate · no-answer rate at right"
        />
        <ChartFrame
          caption={{
            n: meta.effectiveN,
            interval: "each cell carries its own margin of error",
            method: meta.version,
          }}
        >
          <IntentGrid
            clusters={clusters}
            brands={brands.map((entry) => entry.brand)}
            highlightBrandId={record.brand.id}
          />
        </ChartFrame>
      </section>

      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <section className="panel">
          <PanelHead title="Where we are strongest" meta="above our own average" />
          <table role="table" className="dt">
            <caption className="visually-hidden">
              Scenarios where we do better than our average
            </caption>
            <thead>
              <tr>
                <th scope="col">Scenario</th>
                <th scope="col">Pick rate</th>
                <th scope="col">Rank</th>
              </tr>
            </thead>
            <tbody>
              {overIndexed.slice(0, 6).map((entry) => (
                <tr key={entry.cluster.id}>
                  <td>
                    <Link className="link-quiet" href={`/intents/${entry.cluster.slug}`}>
                      {entry.cluster.name}
                    </Link>
                  </td>
                  <td className="tnum">{pct(entry.share, 0)}</td>
                  <td className="tnum">{entry.rank}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <PanelHead title="Where we are weakest" meta="below our own average" />
          <table role="table" className="dt">
            <caption className="visually-hidden">
              Scenarios where we do worse than our average
            </caption>
            <thead>
              <tr>
                <th scope="col">Scenario</th>
                <th scope="col">Pick rate</th>
                <th scope="col">Leader</th>
              </tr>
            </thead>
            <tbody>
              {underIndexed.slice(0, 6).map((entry) => {
                const cluster = clusters.find((item) => item.cluster.id === entry.cluster.id)!;
                return (
                  <tr key={entry.cluster.id}>
                    <td>
                      <Link className="link-quiet" href={`/intents/${entry.cluster.slug}`}>
                        {entry.cluster.name}
                      </Link>
                    </td>
                    <td className="tnum">{pct(entry.share, 0)}</td>
                    <td className="body" style={{ textAlign: "right" }}>
                      {cluster.shares[0]!.brand.name} {pct(cluster.shares[0]!.share, 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
    </DashboardShell>
  );
}
