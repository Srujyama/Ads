import Link from "next/link";
import { Callout, ChartFrame, ReasonProfile, ShareBar } from "@/components";
import { RecordCard } from "@/components/ledger/RecordCard";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import { REASON_LABEL, REASON_OWNER, count, pct } from "@/lib/format";
import {
  getBenchmark,
  getBrandRecord,
  getHeadToHead,
  getLedger,
  lookupCluster,
  lookupPlatform,
  pairSlug,
} from "@/lib/metrics";

/**
 * The screen the private product exists for.
 *
 * A visibility dashboard can say a brand is mentioned less. This answers the question a brand team
 * actually asks — which competitor is taking our decisions, in which buying situations, on which
 * surfaces, for which stated reason, and what would we change. The competitor selector is a plain
 * link so the whole diagnosis stays server-rendered.
 */
export default async function WhyWeLose({
  searchParams,
}: {
  searchParams: Promise<{ vs?: string }>;
}) {
  const { vs } = await searchParams;
  const { brands } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  const rivals = brands.filter((item) => item.brand.id !== record.brand.id);
  const defaultRival = brands.find(
    (item) => item.brand.id === record.substitution.cells[0]?.winnerId,
  )!;
  const rival = rivals.find((item) => item.brand.slug === vs) ?? defaultRival;

  const pair = getHeadToHead(record.brand.slug, rival.brand.slug)!;
  // getHeadToHead orders by the slugs given, so establish which side of the pair we are.
  const weAreA = pair.a === record.brand.id;
  const ourShare = weAreA ? pair.aShare : pair.bShare;
  const theirShare = weAreA ? pair.bShare : pair.aShare;

  const clusterGaps = pair.byCluster
    .map((entry) => {
      const cluster = lookupCluster(entry.key)!;
      const ours = weAreA ? entry.aShare : entry.bShare;
      const theirs = weAreA ? entry.bShare : entry.aShare;
      return { cluster, ours, theirs, gap: ours - theirs, count: entry.count };
    })
    .sort((a, b) => a.gap - b.gap);

  const platformGaps = pair.byPlatform
    .map((entry) => {
      const ours = weAreA ? entry.aShare : entry.bShare;
      const theirs = weAreA ? entry.bShare : entry.aShare;
      return { key: entry.key, ours, theirs, gap: ours - theirs, count: entry.count };
    })
    .sort((a, b) => a.gap - b.gap);

  // The reasons cited for the winner, over contested decisions this rival took.
  const losses = getLedger({ brand: record.brand.id, outcome: "decision" }, 600).filter(
    (evaluation) =>
      evaluation.chosenBrandId === rival.brand.id &&
      evaluation.considered.some((item) => item.brandId === record.brand.id),
  );

  const reasonTally = new Map<string, number>();
  for (const evaluation of losses) {
    for (const code of evaluation.reasons) {
      reasonTally.set(code, (reasonTally.get(code) ?? 0) + evaluation.weight);
    }
  }
  const reasonTotal = [...reasonTally.values()].reduce((sum, value) => sum + value, 0) || 1;
  const topReasons = [...reasonTally]
    .map(([code, weight]) => ({ code, share: weight / reasonTotal }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 6);

  const worstCluster = clusterGaps[0];
  const worstPlatform = platformGaps[0];

  return (
    <DashboardShell current="why" title={`Why we lose to ${rival.brand.name}`}>
      {/* --- Rival selector --------------------------------------------------- */}
      <section className="panel panel--wide">
        <PanelHead title="Compare against" meta="every view has its own link you can paste" />
        <div className="chip-group">
          {rivals.map((item) => {
            const active = item.brand.id === rival.brand.id;
            const cell = record.substitution.cells.find((entry) => entry.winnerId === item.brand.id);
            return (
              <Link
                key={item.brand.id}
                href={`/dashboard/why?vs=${item.brand.slug}`}
                className={active ? "flag flag--sig" : "flag"}
                aria-current={active ? "true" : undefined}
              >
                {item.brand.name}
                {cell ? ` · ${pct(cell.share, 0)} of our losses` : ""}
              </Link>
            );
          })}
        </div>
      </section>

      {/* --- The contest ------------------------------------------------------ */}
      <section className="panel panel--wide">
        <PanelHead
          title="Head to head"
          meta={`${count(pair.contestedCount)} decisions where we both made the shortlist`}
        />
        <div className="score">
          <div className="score__cell">
            <span className="score__label">{record.brand.name}</span>
            <span className="score__value">{pct(ourShare)}</span>
            <span className="score__note">{count(weAreA ? pair.aWins : pair.bWins)} won</span>
          </div>
          <div className="score__cell">
            <span className="score__label">{rival.brand.name}</span>
            <span className="score__value">{pct(theirShare)}</span>
            <span className="score__note">{count(weAreA ? pair.bWins : pair.aWins)} won</span>
          </div>
          <div className="score__cell">
            <span className="score__label">A third brand</span>
            <span className="score__value">{pct(pair.otherWins / pair.contestedCount)}</span>
            <span className="score__note">{count(pair.otherWins)} won by someone else</span>
          </div>
        </div>
        <Callout label="Read this honestly">
          These are only the decisions where we both made the shortlist. A third brand won{" "}
          {count(pair.otherWins)} of them, so this is not a two-horse race. Decisions we never got
          into are a different problem: nobody is choosing between us there.
        </Callout>
      </section>

      {/* --- Where -------------------------------------------------------------*/}
      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <section className="panel">
          <PanelHead title="Where the gap is widest" meta="who wins, by shopping scenario" />
          <ShareBar
            labelWidth="11rem"
            /* `mark` was `true` on every row, which painted all six bars the accent and left the
               mark meaning nothing — the panel beside this one marks exactly the one row its
               sentence names, and so does this one now: the widest gap, which the note below
               calls our worst scenario. */
            rows={clusterGaps.slice(0, 6).map((entry, index) => ({
              key: entry.cluster.id,
              label: entry.cluster.name,
              href: `/intents/${entry.cluster.slug}`,
              value: entry.theirs,
              mark: index === 0,
              note: `we win ${pct(entry.ours, 0)}`,
            }))}
            digits={0}
          />
          {worstCluster && (
            <p className="body body--note">
              Our worst scenario is <strong>{worstCluster.cluster.name}</strong>.{" "}
              {rival.brand.name} wins {pct(worstCluster.theirs, 0)} of the decisions we both reach
              here, against our {pct(worstCluster.ours, 0)}, over {count(worstCluster.count)}{" "}
              decisions.
            </p>
          )}
        </section>

        <section className="panel">
          <PanelHead title="Where the gap is worst, by assistant" meta="who wins, by AI assistant" />
          <ShareBar
            labelWidth="8rem"
            rows={platformGaps.map((entry) => ({
              key: entry.key,
              label: lookupPlatform(entry.key)?.name ?? entry.key,
              href: `/platforms/${entry.key}`,
              value: entry.theirs,
              mark: entry.key === worstPlatform?.key,
              note: `we win ${pct(entry.ours, 0)}`,
            }))}
            digits={0}
          />
          {worstPlatform && (
            <p className="body body--note">
              The gap is not the same everywhere. It is widest on <strong>{lookupPlatform(worstPlatform.key)?.name ?? worstPlatform.key}</strong>, which
              makes this one assistant’s problem rather than a general one.
            </p>
          )}
        </section>
      </div>

      {/* --- Why --------------------------------------------------------------- */}
      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <section className="panel">
          <PanelHead
            title={`Reasons given when ${rival.brand.name} beats us`}
            meta={`${count(losses.length)} decisions`}
          />
          <table role="table" className="dt">
            <caption className="visually-hidden">
              Reasons given when the rival won, and the team that owns each one
            </caption>
            <thead>
              <tr>
                <th scope="col">Reason</th>
                <th scope="col">Owner</th>
                <th scope="col">Share</th>
              </tr>
            </thead>
            <tbody>
              {topReasons.map((entry) => (
                <tr key={entry.code}>
                  <td>{REASON_LABEL[entry.code as keyof typeof REASON_LABEL]}</td>
                  <td className="mono" style={{ textAlign: "right" }}>
                    {REASON_OWNER[entry.code as keyof typeof REASON_OWNER]}
                  </td>
                  <td className="tnum">{pct(entry.share, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <PanelHead title="Why we win, why we lose" meta="every decision we were in" />
          <ChartFrame
            title={`${record.brand.name}: reasons given when we win, against reasons given when we lose`}
            caption={{
              n: record.ownEffectiveN,
              interval:
                "no margin of error: this splits up the reasons given, it is not a rate we estimated",
            }}
          >
            <ReasonProfile wins={record.winReasons} losses={record.lossReasons} limit={6} />
          </ChartFrame>
        </section>
      </div>

      {/* --- Evidence ----------------------------------------------------------*/}
      {losses[0] && (
        <section className="panel panel--wide">
          <PanelHead
            title="A decision we lost, in full"
            meta="every number on this screen comes from decisions like this one"
          />
          <RecordCard evaluation={losses[0]} compact />
          <Link className="link" href={`/compare/${pairSlug(record.brand.slug, rival.brand.slug)}`}>
            See the public head-to-head →
          </Link>
        </section>
      )}

      {/* --- Next -------------------------------------------------------------- */}
      <section className="panel panel--wide">
        <PanelHead title="Turn this into a test" meta="a guess is not a finding" />
        <p className="body">
          These reasons describe what happened. They do not prove what caused it. To find out
          whether{" "}
          {topReasons[0] ? REASON_LABEL[topReasons[0].code as keyof typeof REASON_LABEL].toLowerCase() : "the leading reason"}{" "}
          is really carrying the gap, re-run the test with that one thing changed.
        </p>
        <Link className="button button--ghost" href="/dashboard/lab">
          Run the test <span aria-hidden="true">→</span>
        </Link>
      </section>
    </DashboardShell>
  );
}
