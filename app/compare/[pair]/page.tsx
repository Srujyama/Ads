import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  DeltaFlag,
  MetricCell,
  PageShell,
  PlatformChip,
  ProvenanceStamp,
  SectionHead,
  ShareBar,
} from "@/components";
import { RecordCard } from "@/components/ledger/RecordCard";
import { Magnetic } from "@/components/motion/Magnetic";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, intervalNote, ordinal, pct, pts, signedPts } from "@/lib/format";
import {
  getBenchmark,
  getBrandRecord,
  getHeadToHead,
  lookupCluster,
  lookupPlatform,
  overlaps,
  pairSlug,
  parsePairSlug,
  type BrandRecord,
  type HeadToHead,
} from "@/lib/metrics";

/**
 * Every unordered pair, once.
 *
 * `pairSlug` sorts the two slugs, so this enumeration can only produce canonical URLs — there is no
 * `/compare/nike-vs-hoka` sitting beside `/compare/hoka-vs-nike` competing with itself for the same
 * query. The reversed order is still reachable; it redirects (see below).
 */
export function generateStaticParams() {
  const { brands } = getBenchmark();
  const pairs: Array<{ pair: string }> = [];

  for (let left = 0; left < brands.length; left += 1) {
    for (let right = left + 1; right < brands.length; right += 1) {
      pairs.push({ pair: pairSlug(brands[left]!.brand.slug, brands[right]!.brand.slug) });
    }
  }

  return pairs;
}

type Resolved = {
  a: BrandRecord;
  b: BrandRecord;
  h2h: HeadToHead;
  /** The one URL that owns this comparison. */
  canonical: string;
};

/**
 * Slug to records, always in canonical order, so `a` on the page is `h2h.a` in the data no matter
 * which way round the visitor typed it.
 */
function resolve(pair: string): Resolved | null {
  const parsed = parsePairSlug(pair);
  if (!parsed) return null;

  const canonical = pairSlug(parsed[0], parsed[1]);
  const ordered = parsePairSlug(canonical);
  if (!ordered) return null;

  const a = getBrandRecord(ordered[0]);
  const b = getBrandRecord(ordered[1]);
  if (!a || !b) return null;

  const h2h = getHeadToHead(a.brand.slug, b.brand.slug);
  if (!h2h) return null;

  return { a, b, h2h, canonical };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pair: string }>;
}): Promise<Metadata> {
  const { pair } = await params;
  const resolved = resolve(pair);
  if (!resolved) return { title: "Comparison not found" };

  const { a, b, h2h, canonical } = resolved;
  const separable = !overlaps(a.choice.interval, b.choice.interval);
  const { meta } = getBenchmark();

  return {
    title: `${a.brand.name} vs ${b.brand.name}—which one AI picks`,
    description: `AI picks ${a.brand.name} in ${pct(a.choice.share)} of ${meta.category.toLowerCase()} decisions and ${b.brand.name} in ${pct(b.choice.share)}${separable ? ", and that gap is bigger than the margin of error on either" : ", a gap too close to call because their margins of error overlap"}. ${count(h2h.contestedCount)} decisions had both on the same shortlist. Example data.`,
    alternates: { canonical: `/compare/${canonical}` },
  };
}

export default async function ComparePage({ params }: { params: Promise<{ pair: string }> }) {
  const { pair } = await params;
  const resolved = resolve(pair);
  if (!resolved) notFound();

  // `/compare/nike-vs-hoka` is the same measurement as `/compare/hoka-vs-nike`. One URL owns it and
  // the reversed order is a permanent redirect, not a second page splitting the same signal.
  if (resolved.canonical !== pair) permanentRedirect(`/compare/${resolved.canonical}`);

  const { a, b, h2h } = resolved;
  const benchmark = getBenchmark();
  const { meta, brands } = benchmark;

  const gap = a.choice.share - b.choice.share;

  // The published verdict. Interval overlap is deliberately the conservative test: it declines to
  // call differences a two-sample test would accept, and this benchmark publishes against the
  // stricter bar rather than the flattering one.
  const separable = !overlaps(a.choice.interval, b.choice.interval);
  const leader = gap >= 0 ? a : b;
  const trailer = gap >= 0 ? b : a;

  // Within the contest the two do not have to add up: a third brand can still take the decision,
  // and that residual is the number this page exists to keep visible.
  const otherShare = Math.max(0, 1 - h2h.aShare - h2h.bShare);

  const clusterRows = orderByMargin(h2h.byCluster);
  const platformRows = orderByMargin(h2h.byPlatform);

  // One decision each way, both drawn from the contested set so the pair is genuinely comparable.
  const samples = [
    { evaluation: h2h.aSamples[0], winner: a, loser: b },
    { evaluation: h2h.bSamples[0], winner: b, loser: a },
  ].flatMap((entry) => (entry.evaluation ? [{ ...entry, evaluation: entry.evaluation }] : []));

  return (
    <PageShell inSection="index" context="HEAD TO HEAD">
      {/* --- Headline -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: "Head to head", href: "/compare" },
            { label: `${a.brand.name} vs ${b.brand.name}` },
          ]}
        />

        <div
          className="split"
          style={{ "--split-a": "1.1fr", "--split-b": "0.9fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <div>
            <h1 className="display-1">
              {a.brand.name}
              <br />
              <em>vs</em> {b.brand.name}
            </h1>
            <p className="lead measure" style={{ marginBlockStart: "var(--space-5)" }}>
              {a.brand.name} is {ordinal(a.rank)} in the index and {b.brand.name} is{" "}
              {ordinal(b.rank)}. That order is an average across every shopping scenario. This
              page is about the {count(h2h.contestedCount)} decisions where a shopper had both of
              them on the same shortlist.
            </p>
          </div>

          {/* The hero figure is the verdict, not the winner. On a pair whose intervals overlap the
              honest headline is "we cannot say", and it should be the largest thing on the page. */}
          <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
            <span className="metric__label">Can we call it?</span>
            <span className="figure" style={{ fontSize: "var(--step-6)" }}>
              {separable ? "Yes" : "No"}
            </span>
            <span className={separable ? "flag flag--sig" : "flag flag--watch"}>
              gap {signedPts(gap)} points ·{" "}
              {separable ? "margins of error clear" : "margins of error overlap"}
            </span>
            <span className="mono" style={{ color: "var(--fg-subtle)" }}>
              {a.brand.name} ±{pts(a.choice.interval.halfWidth)} points · {b.brand.name} ±
              {pts(b.choice.interval.halfWidth)} points
            </span>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Metric strip ---------------------------------------------------- */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label={`${a.brand.name} pick rate`}
            value={pct(a.choice.share)}
            note={`Rank ${a.rank} of ${brands.length}`}
            interval={`±${pts(a.choice.interval.halfWidth)} points`}
          />
          <MetricCell
            label={`${b.brand.name} pick rate`}
            value={pct(b.choice.share)}
            note={`Rank ${b.rank} of ${brands.length}`}
            interval={`±${pts(b.choice.interval.halfWidth)} points`}
          />
          <MetricCell
            label="Gap"
            value={`${signedPts(gap)} points`}
            note={`${a.brand.name} minus ${b.brand.name}`}
            interval={`against margins of error of ±${pts(a.choice.interval.halfWidth)} and ±${pts(b.choice.interval.halfWidth)} points`}
          />
          <MetricCell
            label="Can we call it?"
            value={separable ? "Yes" : "No"}
            note={separable ? "Their margins of error do not overlap" : "Their margins of error overlap"}
            interval="we only call a gap when the two clear each other"
          />
        </div>
      </section>

      {/* --- Side by side ---------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={
            separable ? (
              <>
                {leader.brand.name} is ahead. <em>By this much.</em>
              </>
            ) : (
              <>
                A gap that is <em>too close to call.</em>
              </>
            )
          }
          deck={`Both numbers come from the same ${meta.scenarioCount} shopping questions, asked on ${meta.platformCount} AI assistants, in ${meta.variantCount} wordings, ${meta.repeatCount} times each. The line through each bar is the margin of error.`}
          note={`Sample size ${count(meta.effectiveN)} · margin of error from the spread across shopping scenarios · version ${meta.version}`}
        />

        <ChartFrame
          title="Pick rate, with the margin of error on each"
          aside={
            <span className={separable ? "flag flag--sig" : "flag flag--watch"}>
              {separable ? "far enough apart to call" : "too close to call"}
            </span>
          }
          caption={{
            n: meta.effectiveN,
            interval: `margin of error from the spread across shopping scenarios · ${a.brand.name} ${intervalNote(a.choice.interval.halfWidth)} · ${b.brand.name} ${intervalNote(b.choice.interval.halfWidth)}`,
            method: meta.version,
            extra: ["share of every decision counted, not just the ones these two both made"],
          }}
        >
          <ShareBar
            labelWidth="9rem"
            height="2.25rem"
            rows={[a, b].map((record) => ({
              key: record.brand.id,
              label: record.brand.name,
              href: `/brands/${record.brand.slug}`,
              value: record.choice.share,
              interval: record.choice.interval,
              // The mark asserts a measured winner. When the intervals overlap there is no winner
              // to assert, so nothing on this figure is marked.
              mark: separable && record.brand.id === leader.brand.id,
              note: `rank ${record.rank} of ${brands.length}`,
            }))}
          />
        </ChartFrame>

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-5)" } as React.CSSProperties}
        >
          {[a, b].map((record) => (
            <div
              className="row row--baseline"
              key={record.brand.id}
              style={{ "--row-gap": "var(--space-3)" } as React.CSSProperties}
            >
              <span className="micro">{record.brand.name} · last 30 days</span>
              <DeltaFlag
                value={record.delta}
                significant={record.significant}
                halfWidth={record.choice.interval.halfWidth}
              />
            </div>
          ))}
        </div>

        <div style={{ marginBlockStart: "var(--space-6)" }}>
          {separable ? (
            <Callout label="Can we call it?">
              <strong>Yes—far enough apart to call.</strong> {leader.brand.name} is picked in{" "}
              {pct(leader.choice.share)} of decisions, give or take{" "}
              {pts(leader.choice.interval.halfWidth)} points, and {trailer.brand.name} in{" "}
              {pct(trailer.choice.share)}, give or take {pts(trailer.choice.interval.halfWidth)}{" "}
              points. Those two ranges do not meet, so the {pts(Math.abs(gap))}-point gap is
              bigger than the noise in this run. It holds for this version and this category, and
              for nothing else.
            </Callout>
          ) : (
            <Callout label="Can we call it?" tone="limit">
              <strong>No—too close to call.</strong> {a.brand.name} is picked in{" "}
              {pct(a.choice.share)} of decisions, give or take {pts(a.choice.interval.halfWidth)}{" "}
              points, and {b.brand.name} in {pct(b.choice.share)}, give or take{" "}
              {pts(b.choice.interval.halfWidth)} points. Those two ranges overlap, so the{" "}
              {pts(Math.abs(gap))}-point gap is inside the noise of this run. We are not calling a
              winner. Treat them as tied, and read on for where they really differ.
            </Callout>
          )}
          <p
            className="body measure"
            style={{ marginBlockStart: "var(--space-4)" } as React.CSSProperties}
          >
            This is the strict test. It leaves some real differences uncalled, and that is the bar
            we publish against. A ranking that can never say “too close to call” is not a
            measurement.
          </p>
        </div>
      </section>

      {/* --- The contest ----------------------------------------------------- */}
      <section className="band" data-surface="dark" id="contest">
        <SectionHead
          title={
            <>
              Not every decision is a <em>two-horse race.</em>
            </>
          }
          deck={`${count(h2h.contestedCount)} decisions had ${a.brand.name} and ${b.brand.name} on the same shortlist. Both were in front of the shopper, so all that is left is the choice. A third brand still took ${count(h2h.otherWins)} of them.`}
          note="These are the decisions where both brands made the shortlist. Counting only those separates losing the choice from never being in it."
        />

        <div className="metrics">
          <MetricCell
            label="Times they met"
            value={count(h2h.contestedCount)}
            note="Both on the same shortlist"
            interval={`of ${count(meta.validDecisionCount)} decisions counted`}
          />
          {/* The published quantity is the stratum-weighted share, so it leads; the record count
              sits underneath it. The two can point different ways — a brand can win more records
              while winning less weight — and conflating them would be the error. */}
          <MetricCell
            label={`${a.brand.name} took`}
            value={pct(h2h.aShare)}
            note={`${count(h2h.aWins)} of those decisions`}
            interval="share of the times they met"
          />
          <MetricCell
            label={`${b.brand.name} took`}
            value={pct(h2h.bShare)}
            note={`${count(h2h.bWins)} of those decisions`}
            interval="share of the times they met"
          />
          <MetricCell
            label="A third brand took"
            value={pct(otherShare)}
            note={`${count(h2h.otherWins)} of those decisions`}
            interval="not counted for either of these two"
          />
        </div>

        <div style={{ marginBlockStart: "var(--space-7)" }}>
          <ChartFrame
            title="Who took the decisions where they met"
            caption={{
              n: h2h.contestedCount,
              interval:
                "no margin of error: this is a straight count of the decisions where they met, not an estimate",
              method: meta.version,
              extra: [
                "the shares add up to 100%; the counts beside them are the plain number of decisions",
              ],
            }}
          >
            <ShareBar
              labelWidth="11rem"
              max={1}
              rows={[
                {
                  key: a.brand.id,
                  label: a.brand.name,
                  href: `/brands/${a.brand.slug}`,
                  value: h2h.aShare,
                  note: `${count(h2h.aWins)} decisions`,
                },
                {
                  key: b.brand.id,
                  label: b.brand.name,
                  href: `/brands/${b.brand.slug}`,
                  value: h2h.bShare,
                  note: `${count(h2h.bWins)} decisions`,
                },
                {
                  key: "other",
                  label: "Another brand entirely",
                  value: otherShare,
                  note: `${count(h2h.otherWins)} decisions`,
                },
              ]}
            />
          </ChartFrame>
        </div>

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <p className="body measure">
            Showing a pair as a two-horse race is the easiest way to manufacture a win. The third
            bar is the honest one: shoppers with both of these on the shortlist often left with
            neither.
          </p>
          <Link className="link" href="/decisions">
            See every decision where they met →
          </Link>
        </div>
      </section>

      {/* --- Buyer situations ------------------------------------------------ */}
      <section className="band frame">
        <SectionHead
          title={
            <>
              Who owns <em>which situation</em>
            </>
          }
          deck={`The headline gap is an average over ${meta.scenarioCount} shopping questions. Underneath it the two trade places, and they met in ${h2h.byCluster.length} of the ${benchmark.clusters.length} situations. ${a.brand.name}'s best situations sit at the top of the table and ${b.brand.name}'s at the bottom.`}
          note={`These shares split only the decisions one of these two took. The ${count(h2h.otherWins)} a third brand took are counted in the times-they-met column and left out of the split.`}
        />

        <ChartFrame
          title="Head to head by shopping scenario"
          caption={{
            n: h2h.contestedCount,
            interval:
              "no margin of error: one situation holds too few decisions to put one on",
            method: meta.version,
            extra: ["sorted by the gap, not by how often they met"],
          }}
        >
          <table role="table" className="dt">
            <caption className="visually-hidden">
              For each shopping scenario: each brand&apos;s share of the decisions one of the two
              took, the gap between them, and how many times they met
            </caption>
            <thead>
              <tr>
                <th scope="col">Shopping scenario</th>
                <th scope="col">{a.brand.name}</th>
                <th scope="col">{b.brand.name}</th>
                <th scope="col">Decided by</th>
                <th scope="col">Times they met</th>
              </tr>
            </thead>
            <tbody>
              {clusterRows.map((row) => {
                const cluster = lookupCluster(row.key);
                if (!cluster) return null;
                return (
                  <tr key={row.key}>
                    <td>
                      <Link className="dt__link" href={`/intents/${cluster.slug}`}>
                        <strong>{cluster.name}</strong>
                      </Link>
                    </td>
                    <PairCells row={row} aName={a.brand.name} bName={b.brand.name} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ChartFrame>
      </section>

      {/* --- Platforms ------------------------------------------------------- */}
      {/* The alternation ground is re-pointed as well as painted, so the table's sticky header
          (which paints itself with --bg) travels on the same tone as the band it sits in. */}
      <section
        className="band"
        style={{ background: "var(--bg-alt)", "--bg": "var(--bg-alt)" } as React.CSSProperties}
      >
        <SectionHead
          title={
            <>
              The same shortlist, <em>judged differently</em>
            </>
          }
          deck="Assistants differ in what they care about and in how readily they commit to a pick. Where a pair flips from one assistant to another, the headline gap is an average over disagreement, not agreement. A brand can win on paper and still lose where it matters."
          note="The name here is the assistant we asked. It is not a claim about which model version we saw behind it."
        />

        <ChartFrame
          title="Head to head by AI assistant"
          caption={{
            n: h2h.contestedCount,
            interval:
              "no margin of error: one assistant holds too few decisions to put one on",
            method: meta.version,
            extra: ["sorted by the gap, not by how often they met"],
          }}
        >
          <table role="table" className="dt">
            <caption className="visually-hidden">
              For each AI assistant: each brand&apos;s share of the decisions one of the two took,
              the gap between them, and how many times they met
            </caption>
            <thead>
              <tr>
                <th scope="col">AI assistant</th>
                <th scope="col">{a.brand.name}</th>
                <th scope="col">{b.brand.name}</th>
                <th scope="col">Decided by</th>
                <th scope="col">Times they met</th>
              </tr>
            </thead>
            <tbody>
              {platformRows.map((row) => {
                const platform = lookupPlatform(row.key);
                if (!platform) return null;
                return (
                  <tr key={row.key}>
                    <td>
                      <Link className="link-quiet" href={`/platforms/${platform.slug}`}>
                        <PlatformChip id={platform.id} name={platform.name} />
                      </Link>
                      <span className="dt__sub">{platform.surface}</span>
                    </td>
                    <PairCells row={row} aName={a.brand.name} bName={b.brand.name} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ChartFrame>
      </section>

      {/* --- Substitution ---------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={
            <>
              When each of them loses, <em>who takes it</em>
            </>
          }
          deck="Only decisions where the brand made the shortlist and lost anyway. The other half of this pair is marked on each chart. Everything else on it is a rival this page does not cover."
          note="Losing a decision you were never in is a different problem. Mixing the two turns a measure of what gets picked back into a measure of what gets mentioned."
        />

        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          {[
            { record: a, rival: b },
            { record: b, rival: a },
          ].map(({ record, rival }) => (
            <ChartFrame
              key={record.brand.id}
              title={`When ${record.brand.name} loses, who gets picked instead`}
              caption={{
                n: record.substitution.lostCount,
                interval: "no margin of error: these are shares of the decisions this brand lost",
                method: meta.version,
                extra: [`the marked bar is ${rival.brand.name}`],
              }}
            >
              <ShareBar
                labelWidth="8rem"
                rows={record.substitution.cells.slice(0, 5).map((cell) => {
                  const winner = brands.find((item) => item.brand.id === cell.winnerId)!;
                  const isRival = cell.winnerId === rival.brand.id;
                  return {
                    key: cell.winnerId,
                    label: winner.brand.name,
                    // The other half of this pair is the page you are already on, so it is marked
                    // rather than linked.
                    href: isRival
                      ? undefined
                      : `/compare/${pairSlug(record.brand.slug, winner.brand.slug)}`,
                    value: cell.share,
                    mark: isRival,
                    note: `${count(cell.count)} decisions`,
                  };
                })}
              />
            </ChartFrame>
          ))}
        </div>
      </section>

      {/* --- Records --------------------------------------------------------- */}
      {samples.length > 0 && (
        <section className="band" style={{ background: "var(--bg-alt)" } as React.CSSProperties}>
          <SectionHead
            title={
              samples.length > 1 ? (
                <>Two of those decisions, in full</>
              ) : (
                <>One of those decisions, in full</>
              )
            }
            deck="Both brands were on the shortlist in each of these, so the choice was genuinely between them. The reasons listed beside each product are what separated them. Every number above comes from records like these."
            note="Every number on this page opens into the decisions behind it. A number you cannot open is a claim, not a measurement."
          />

          <div className="stack" style={{ "--stack-gap": "var(--space-7)" } as React.CSSProperties}>
            {samples.map((entry) => (
              <div
                className="stack"
                key={entry.evaluation.id}
                style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}
              >
                <div
                  className="row row--between row--wrap"
                  style={{ "--row-gap": "var(--space-3)" } as React.CSSProperties}
                >
                  <span className="mono" style={{ color: "var(--fg-subtle)" }}>
                    they met here · {entry.loser.brand.name} was on the same shortlist
                  </span>
                </div>
                <RecordCard evaluation={entry.evaluation} compact />
              </div>
            ))}
          </div>

          <div style={{ marginBlockStart: "var(--space-6)" }}>
            <Link className="link" href={`/decisions?brand=${a.brand.id}`}>
              Every decision involving {a.brand.name} →
            </Link>
          </div>
        </section>
      )}

      {/* --- Private intelligence -------------------------------------------- */}
      <section className="band" data-surface="dark">
        <div className="split" style={{ "--split-a": "1fr", "--split-b": "0.75fr" } as React.CSSProperties}>
          <h2 className="display-2">
            Which situations
            <br />
            <em>would flip?</em>
          </h2>
          <div className="stack">
            <p className="lead">
              This page shows where {a.brand.name} and {b.brand.name} separate in public. The
              private version shows the evidence behind every decision the two both made, and the
              assistants where the gap is widest. It also re-runs the test with one thing changed:
              price, documentation or width coverage. We decide what to change before we look.
            </p>
            <Magnetic>
              <a
                className="button button--ghost"
                href={`mailto:research@chosen.ai?subject=${encodeURIComponent(`${a.brand.name} vs ${b.brand.name} pair briefing`)}`}
              >
                Request the pair briefing <span aria-hidden="true">↗</span>
              </a>
            </Magnetic>
            <div className="row row--wrap" style={{ "--row-gap": "var(--space-5)" } as React.CSSProperties}>
              <Link className="link" href={`/brands/${a.brand.slug}`}>
                {a.brand.name} record →
              </Link>
              <Link className="link" href={`/brands/${b.brand.slug}`}>
                {b.brand.name} record →
              </Link>
              <Link className="link" href="/dashboard/competitors">
                Head to head in the dashboard ↗
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* --- Provenance ------------------------------------------------------ */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p className="body" style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}>
          {PRODUCT_NAMING_NOTE} This page shows what the public head-to-head record will look like.
          It is example data and does not say how {a.brand.name} or {b.brand.name} actually do.
        </p>
      </section>
    </PageShell>
  );
}

/** One row of either breakdown table. The two differ only in what sits in the first cell. */
type PairSplit = HeadToHead["byCluster"][number] | HeadToHead["byPlatform"][number];

/**
 * Read either table as a gradient: the situations the first brand owns at the top, the ones the
 * second owns at the bottom, and the rows neither of them decided pushed to the end, where a zero
 * margin cannot be mistaken for a tie.
 */
function orderByMargin<T extends PairSplit>(rows: T[]): T[] {
  const decidedByPair = rows.filter((row) => row.aWeight + row.bWeight > 0);
  const takenByOthers = rows.filter((row) => row.aWeight + row.bWeight === 0);

  return [
    ...decidedByPair.sort((x, y) => y.aShare - y.bShare - (x.aShare - x.bShare)),
    ...takenByOthers.sort((x, y) => y.count - x.count),
  ];
}

/**
 * The four numeric cells shared by the intent and platform tables.
 *
 * The winner is named in words and the margin carries its own sign, so the column is readable
 * without colour and without cross-referencing the header.
 */
function PairCells({ row, aName, bName }: { row: PairSplit; aName: string; bName: string }) {
  const decidedByPair = row.aWeight + row.bWeight > 0;
  const margin = row.aShare - row.bShare;

  return (
    <>
      <td className="tnum">{decidedByPair ? pct(row.aShare) : "—"}</td>
      <td className="tnum">{decidedByPair ? pct(row.bShare) : "—"}</td>
      <td>
        {!decidedByPair ? (
          <span className="mono">neither: a third brand took all {row.count}</span>
        ) : Math.abs(margin) < 0.005 ? (
          <span className="mono">level</span>
        ) : (
          <span>
            <strong>{margin > 0 ? aName : bName}</strong>{" "}
            <span className="mono no-wrap">+{pts(Math.abs(margin))} points</span>
          </span>
        )}
      </td>
      <td className="tnum">{count(row.count)}</td>
    </>
  );
}
