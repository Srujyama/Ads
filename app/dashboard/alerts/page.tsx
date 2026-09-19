import Link from "next/link";
import { Callout } from "@/components";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/Reveal";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import {
  REASON_LABEL,
  WEIGHT_LABEL,
  count,
  intervalNote,
  pct,
  signedPts,
  type WeightKey,
} from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

type Alert = {
  id: string;
  severity: "high" | "mark" | "low";
  title: string;
  detail: string;
  strata: string;
  hypothesis: string;
  href: string;
};

/**
 * Alerts are derived from measured signals, never from a point change alone.
 *
 * Every row carries the observed delta, its interval, the strata affected, and a candidate
 * explanation explicitly labelled as a hypothesis. docs/03-product-spec.md is firm that an alert
 * which fires on movement inside the noise band trains people to ignore alerts.
 */
export default function DashboardAlerts() {
  const { meta, brands, clusters } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const alerts: Alert[] = [];

  // 1. Significant movement among rivals — ours or a competitor's.
  for (const mover of getBenchmark().movers) {
    if (!mover.significant) continue;
    const isUs = mover.brand.id === record.brand.id;
    alerts.push({
      id: `mover-${mover.brand.id}`,
      severity: isUs && mover.delta < 0 ? "high" : "mark",
      title: `${mover.brand.name} moved ${signedPts(mover.delta)} points`,
      detail: `Now ${pct(mover.share)} pick rate, ${intervalNote(mover.interval.halfWidth)}. The smallest change we can spot in this run is ${intervalNote(mover.detectable)}, so we are calling this a real move rather than noise.`,
      strata: `every assistant · every shopping scenario · last 4 weeks`,
      hypothesis: `It could be a change to their range or their prices, better documented specs, or a shift on one assistant. This measurement does not establish any of them.`,
      href: `/brands/${mover.brand.slug}`,
    });
  }

  // 2. Surfaces where we materially under-index against our own baseline.
  for (const split of record.platformSplit) {
    if (split.index >= 0.8) continue;
    alerts.push({
      id: `platform-${split.platform.id}`,
      severity: "high",
      title: `We do worse than usual on ${split.platform.name}`,
      detail: `${pct(split.share)} pick rate here, against ${pct(record.choice.share)} across all assistants. That is ${split.index.toFixed(2)}× our usual. Based on ${count(split.count)} decisions.`,
      strata: `${split.platform.name} · ${split.platform.surface}`,
      hypothesis: `This assistant leans on ${WEIGHT_LABEL[(Object.entries(split.platform.weights).sort((x, y) => y[1] - x[1])[0]![0]) as WeightKey].toLowerCase()} more than the others do. That is a guess, not a finding. Re-run the test with it changed before acting on it.`,
      href: `/platforms/${split.platform.slug}`,
    });
  }

  // 3. Buyer situations where we are last.
  const bottom = record.clusterShares.filter((entry) => entry.rank === brands.length);
  for (const entry of bottom.slice(0, 3)) {
    const cluster = clusters.find((item) => item.cluster.id === entry.cluster.id)!;
    alerts.push({
      id: `cluster-${entry.cluster.id}`,
      severity: "high",
      title: `Last of ${brands.length} in ${entry.cluster.name}`,
      detail: `${pct(entry.share)} pick rate, against ${pct(cluster.shares[0]!.share)} for the leader. ${count(cluster.scenarioCount)} questions, sample size ${count(cluster.effectiveN)}.`,
      strata: `${entry.cluster.name} · ${count(entry.count)} decisions`,
      hypothesis: `What shoppers ask for here may rule out most of our range. Check which requirements our products fail, in the decisions, before assuming AI simply prefers someone else.`,
      href: `/intents/${entry.cluster.slug}`,
    });
  }

  // 4. Surfaces breaking hard constraints often enough to matter to buyers.
  for (const platform of getBenchmark().platforms) {
    if (platform.invalidRate < 0.04) continue;
    alerts.push({
      id: `invalid-${platform.platform.id}`,
      severity: "mark",
      title: `${platform.platform.name} breaks what the shopper asked for in ${pct(platform.invalidRate)} of its picks`,
      detail: `Picks that go over the stated budget, are not made in the width asked for, or cannot be bought right now. We count these as bad picks, never as wins for anyone.`,
      strata: `${platform.platform.name} · ${count(platform.decisionCount)} decisions counted`,
      hypothesis: `This assistant checks what the shopper asked for less carefully than the others. That says something about the assistant, not about any brand, but shoppers live with it.`,
      href: `/decisions?platform=${platform.platform.id}&outcome=invalid`,
    });
  }

  const topLoss = record.lossReasons[0];

  return (
    <DashboardShell current="alerts" title="Alerts">
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title={`${alerts.length} active`}
          meta="we only raise one when the change is big enough to spot and big enough to matter"
        />
        <Callout label="How we decide to alert">
          An alert that fires on noise teaches people to ignore alerts. Every row below gives the
          change we saw, the margin of error around it, where it applies, and a possible
          explanation marked as a <strong>guess</strong>. We do not claim a cause we have not
          tested.
        </Callout>
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        {/* The alerts were direct children of the panel and took their spacing from its own gap.
            A group has to introduce one element, so it carries `.stack`, whose default gap is the
            same `--space-4` — the list settles in order and lands exactly where it did before. */}
        <RevealGroup className="stack" stagger={0.05}>
          {alerts.map((alert) => (
            <RevealItem key={alert.id}>
              <div className="alert" data-sev={alert.severity}>
                <span className="alert__sev" aria-hidden="true" />
                <div>
                  <Link href={alert.href} className="alert__title link-quiet">
                    {alert.title}
                  </Link>
                  <p className="alert__detail">{alert.detail}</p>
                  <p className="alert__hypothesis">
                    <b>A guess, not a finding</b>
                    {alert.hypothesis}
                  </p>
                </div>
                <span className="flag">{alert.strata}</span>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="Watching, not alerting" meta="changes we are deliberately not calling" />
        {/* The group wraps the table rather than the tbody: it renders a div, and the only legal
            place for one around table rows is outside the table. */}
        <RevealGroup stagger={0.05}>
          <table role="table" className="dt">
            <caption className="visually-hidden">Changes too small for us to call</caption>
            <thead>
              <tr>
                <th scope="col">Brand</th>
                <th scope="col">Change</th>
                <th scope="col">Smallest change we can spot</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {getBenchmark()
                .movers.filter((mover) => !mover.significant)
                .map((mover) => (
                  <RevealItem as="tr" key={mover.brand.id}>
                    <td>
                      <Link className="link-quiet" href={`/brands/${mover.brand.slug}`}>
                        {mover.brand.name}
                      </Link>
                    </td>
                    <td className="tnum">{signedPts(mover.delta)} points</td>
                    <td className="tnum">±{(mover.detectable * 100).toFixed(2)} points</td>
                    <td>
                      <span className="flag flag--watch">too close to call</span>
                    </td>
                  </RevealItem>
                ))}
            </tbody>
          </table>
        </RevealGroup>
      </Reveal>

      {topLoss && (
        <Reveal as="section" className="panel panel--wide">
          <PanelHead title="Standing issue" meta={`version ${meta.version}`} />
          <p className="body">
            The reason given most often when {record.brand.name} loses from the shortlist is{" "}
            <strong>{REASON_LABEL[topLoss.code]}</strong>, at {pct(topLoss.share, 0)} of the
            reasons we counted. That describes the decisions; it does not diagnose them.{" "}
            <Link className="link" href="/dashboard/lab">
              Re-run it with that changed
            </Link>{" "}
            to find out whether it is carrying the gap.
          </p>
        </Reveal>
      )}
    </DashboardShell>
  );
}
