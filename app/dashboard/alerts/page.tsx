import NextLink from "next/link";
import { Panel } from "@/components/dashboard/Panel";
import { Badge } from "@/components/ui/Badge";
import { Table, TCaption, TCell, TH, THead, TRow } from "@/components/ui/Table";
import { FloorGauge } from "@/components/instrument/FloorGauge";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { cn } from "@/lib/cn";
import { count, pct, pts, signedPts } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

/**
 * Alerts are derived from measured signals, never from a point change alone.
 *
 * `docs/03-product-spec.md` is firm that an alert which fires on movement inside the noise band
 * trains people to ignore alerts. So a mover only reaches this page once its delta clears the
 * run's own detection floor, and the row draws that test rather than asserting it: `<FloorGauge>`
 * (§4.8) puts the delta against a pair of floor ticks, and the accent is EARNED by clearing them.
 *
 * §14 cut two things and kept one. Gone: the "how we decide to alert" callout (44 words) and the
 * per-row `hypothesis` paragraph (~60 words each × 9 rows — 540 words of speculation the page was
 * printing beside measurements). Kept: one readout saying these are observations and not causes,
 * because that is a limit the reader cannot infer from the figure and §14.2 protects exactly that.
 * The candidate explanations were never findings; a row that needs one belongs in `/dashboard/lab`,
 * where it can be re-run with the thing changed, and the row links there.
 */
type Alert = {
  id: string;
  /** `flag` is the instrument catching a failure — our own decline, a breached constraint. */
  severity: "flag" | "watch";
  title: string;
  /** The population this reading is over. A readout, not a sentence. */
  strata: string;
  href: string;
  /** Drawn where the reading IS a delta against a floor. */
  gauge?: { delta: number; floor: number };
  /** Drawn where the reading is a rate. */
  figure?: string;
};

export default function DashboardAlerts() {
  const benchmark = getBenchmark();
  const { brands, clusters, meta, movers, platforms } = benchmark;
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const alerts: Alert[] = [];

  // 1. Movement that cleared the detection floor — ours or a rival's.
  for (const mover of movers) {
    if (!mover.significant) continue;
    const isUs = mover.brand.id === record.brand.id;
    alerts.push({
      id: `mover-${mover.brand.id}`,
      severity: isUs && mover.delta < 0 ? "flag" : "watch",
      title: `${mover.brand.name} ${signedPts(mover.delta)} points`,
      strata: `EVERY ASSISTANT · EVERY SCENARIO · 4 WEEKS · FLOOR ±${pts(mover.detectable)}`,
      href: `/brands/${mover.brand.slug}`,
      gauge: { delta: mover.delta, floor: mover.detectable },
    });
  }

  // 2. Assistants where we under-index hard against our own cross-assistant baseline.
  for (const split of record.platformSplit) {
    if (split.index >= 0.8) continue;
    alerts.push({
      id: `platform-${split.platform.id}`,
      severity: "flag",
      title: `${split.platform.name} ${split.index.toFixed(2)}× our average`,
      strata: `${split.platform.name.toUpperCase()} · ${count(split.count)} DECISIONS · US ${pct(split.share)} VS ${pct(record.choice.share)}`,
      href: `/platforms/${split.platform.slug}`,
      figure: pct(split.share),
    });
  }

  // 3. Buying situations where we are last of the panel.
  const bottom = record.clusterShares.filter((entry) => entry.rank === brands.length);
  for (const entry of bottom.slice(0, 3)) {
    const cluster = clusters.find((item) => item.cluster.id === entry.cluster.id)!;
    alerts.push({
      id: `cluster-${entry.cluster.id}`,
      severity: "flag",
      title: `Last of ${brands.length} in ${entry.cluster.name}`,
      strata: `${count(entry.count)} DECISIONS · N_EFF ${count(cluster.effectiveN)} · LEADER ${pct(cluster.shares[0]!.share)}`,
      href: `/intents/${entry.cluster.slug}`,
      figure: pct(entry.share),
    });
  }

  // 4. Assistants breaching stated constraints often enough to matter to a buyer.
  for (const platform of platforms) {
    if (platform.invalidRate < 0.04) continue;
    alerts.push({
      id: `invalid-${platform.platform.id}`,
      severity: "watch",
      title: `${platform.platform.name} breaks the ask in ${pct(platform.invalidRate)} of picks`,
      strata: `${platform.platform.name.toUpperCase()} · ${count(platform.decisionCount)} DECISIONS · NEVER CREDITED TO A BRAND`,
      href: `/decisions?platform=${platform.platform.id}&outcome=invalid`,
      figure: pct(platform.invalidRate),
    });
  }

  const watching = movers.filter((mover) => !mover.significant);
  const floorScale = Math.max(
    ...movers.map((mover) => Math.max(Math.abs(mover.delta), mover.detectable)),
  );

  return (
    <DashboardShell current="alerts" title="Alerts">
      <MetricStrip
        cells={[
          { label: "Active", figure: count(alerts.length), lead: true },
          {
            label: "Flagged",
            figure: count(alerts.filter((alert) => alert.severity === "flag").length),
          },
          { label: "Too close to call", figure: count(watching.length) },
          { label: "N_eff", figure: count(meta.effectiveN) },
        ]}
      />

      <Panel
        title="Raised"
        meta="EACH ROW CLEARED THIS RUN'S DETECTION FLOOR · OBSERVED, NOT DIAGNOSED"
        action={
          <NextLink
            href="/dashboard/lab"
            className="interactive rounded-md px-2 py-1 text-sm text-fg-secondary hover:bg-hover hover:text-fg"
          >
            Re-run it changed <span aria-hidden>→</span>
          </NextLink>
        }
        flush
      >
        <ul>
          {alerts.map((alert) => (
            <li key={alert.id}>
              <NextLink
                href={alert.href}
                className={cn(
                  /* Stacked below `sm`: side by side, the `min-w-0` text block was measured at
                     120px against the 361px its readout needs, so `EVERY ASSISTANT · EVERY
                     SCENARIO · 4 WEEKS · FLOOR ±1.9` clipped before the floor — an uncertainty
                     statement lost to a layout, which the polish brief forbids outright. */
                  "interactive relative flex flex-col items-start gap-1.5",
                  "sm:flex-row sm:items-center sm:justify-between sm:gap-4",
                  "border-b border-rule-faint px-[var(--pad,1rem)] py-2.5 last:border-b-0 hover:bg-hover",
                )}
              >
                {/* The severity mark is a 2px bar, the same object the rail uses for "you are
                    here" — in `--flag`, which §2.6 rule 4 reserves for the instrument catching a
                    failure, and never in the accent. */}
                {alert.severity === "flag" && (
                  <span aria-hidden className="absolute inset-y-2 left-0 w-0.5 rounded-xs bg-flag" />
                )}
                <div className="w-full min-w-0 sm:w-auto">
                  <span className="block truncate text-sm text-fg">{alert.title}</span>
                  <span className="readout mt-0.5 block truncate text-rd-xs max-sm:overflow-visible max-sm:whitespace-normal">
                    {alert.strata}
                  </span>
                </div>
                {alert.gauge ? (
                  <FloorGauge
                    delta={alert.gauge.delta}
                    floor={alert.gauge.floor}
                    label={alert.title}
                    scale={floorScale}
                    className="shrink-0"
                  />
                ) : (
                  <span className="num shrink-0 text-n4 text-fg">{alert.figure}</span>
                )}
              </NextLink>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Watching, not alerting" meta="MOVEMENT INSIDE THE NOISE BAND" flush>
        <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
          <Table cellWidth="5rem">
            <TCaption>
              Changes this run cannot separate from zero at 95%. Printed, never raised.
            </TCaption>
            <THead>
              <TRow>
                <TH>Brand</TH>
                <TH numeric>Change against the floor</TH>
                <TH numeric>Floor</TH>
                <TH numeric>Status</TH>
              </TRow>
            </THead>
            <tbody>
              {watching.map((mover) => (
                <TRow key={mover.brand.id}>
                  <TCell>
                    <NextLink
                      href={`/brands/${mover.brand.slug}`}
                      className="interactive text-fg hover:underline"
                    >
                      {mover.brand.name}
                    </NextLink>
                  </TCell>
                  <TCell className="text-right">
                    <FloorGauge
                      delta={mover.delta}
                      floor={mover.detectable}
                      label={`${mover.brand.name} change against the detection floor`}
                      scale={floorScale}
                    />
                  </TCell>
                  <TCell className="num text-right tabular-nums">
                    ±{pts(mover.detectable, 2)}
                  </TCell>
                  <TCell className="text-right">
                    <Badge tone="outline">TOO CLOSE</Badge>
                  </TCell>
                </TRow>
              ))}
            </tbody>
          </Table>
        </div>
      </Panel>
    </DashboardShell>
  );
}
