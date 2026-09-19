import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  PageShell,
  PlatformChip,
  ProvenanceStamp,
  SectionHead,
  ShareBar,
} from "@/components";
import { Band, Grid, Split, Stack } from "@/components/layout";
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

  return (
    <PageShell inSection="index">
      {/* --- Headline -------------------------------------------------------- */}
      <Band pad="tight" gap={6}>
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: "Head to head", href: "/compare" },
            { label: `${a.brand.name} vs ${b.brand.name}` },
          ]}
        />

        <Split ratio="evidence">
          <Stack gap={5}>
            <h1 className="display-1">
              {a.brand.name}
              <br />
              <em>vs</em> {b.brand.name}
            </h1>
            <p className="lead measure">
              {a.brand.name} is {ordinal(a.rank)} in the index and {b.brand.name} is{" "}
              {ordinal(b.rank)}. That order is an average across every shopping scenario. This
              page is about the {count(h2h.contestedCount)} decisions where a shopper had both of
              them on the same shortlist.
            </p>
          </Stack>

          {/* The hero figure is the verdict, not the winner. On a pair whose intervals overlap the
              honest headline is "we cannot say", and it should be the largest thing on the page. */}
          <Stack gap={3}>
            <span className="metric__label">Can we call it?</span>
            <span className="figure figure--display">
              {separable ? "Yes" : "No"}
            </span>
            <span className={separable ? "flag flag--sig" : "flag flag--watch"}>
              gap {signedPts(gap)} points ·{" "}
              {separable ? "margins of error clear" : "margins of error overlap"}
            </span>
            <span className="mono mono--quiet">
              {a.brand.name} ±{pts(a.choice.interval.halfWidth)} points · {b.brand.name} ±
              {pts(b.choice.interval.halfWidth)} points
            </span>
            <ProvenanceStamp />
          </Stack>
        </Split>
      </Band>

      {/* --- The verdict ------------------------------------------------------

        Two sections used to answer this: the overall rates with their margins of error, and the
        subset where both were on the same shortlist. They are one answer — which of these two
        wins, and is the gap real — so they are one section, with a figure each, and the page's one
        surface change marks it as the thing you came for.

        A four-cell metric strip used to sit between this and the headline, printing both pick
        rates, both margins of error and the gap. The headline prints the gap and both margins of
        error; the left-hand figure below prints both rates, both margins of error and both ranks.
        It was the same four numbers, three times, inside one screen.
      */}
      <Band width="bleed" surface="dark" id="contest" gap={6}>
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
          deck={`The line through each bar on the left is the margin of error. On the right, only the ${count(h2h.contestedCount)} decisions where both were on the same shortlist — a third brand still took ${count(h2h.otherWins)} of them.`}
          note={`Sample size ${count(meta.effectiveN)} · margin of error from the spread across shopping scenarios · version ${meta.version}`}
        />

        <Grid cols={2} gap={7}>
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

          <ChartFrame
            title="Who took the decisions where they met"
            caption={{
              n: h2h.contestedCount,
              interval:
                "no margin of error: this is a straight count of the decisions where they met, not an estimate",
              method: meta.version,
              extra: [
                "the shares add up to 100%; the counts beside them are the plain number of decisions",
                "counting only these separates losing the choice from never being in it",
              ],
            }}
          >
            <ShareBar
              labelWidth="9rem"
              height="2.25rem"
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
        </Grid>

        {separable ? (
          <Callout label="Can we call it?">
            <strong>Yes—far enough apart to call.</strong> {leader.brand.name} is picked in{" "}
            {pct(leader.choice.share)} of decisions, give or take{" "}
            {pts(leader.choice.interval.halfWidth)} points, and {trailer.brand.name} in{" "}
            {pct(trailer.choice.share)}, give or take {pts(trailer.choice.interval.halfWidth)}{" "}
            points. Those two ranges do not meet, so the {pts(Math.abs(gap))}-point gap is bigger
            than the noise in this run. It holds for this version and this category, and for
            nothing else. This is the strict test: it leaves some real differences uncalled, and
            that is the bar we publish against. Showing a pair as a two-horse race is the easiest
            way to manufacture a win; the third bar on the right is the honest one.
          </Callout>
        ) : (
          <Callout label="Can we call it?" tone="limit">
            <strong>No—too close to call.</strong> {a.brand.name} is picked in{" "}
            {pct(a.choice.share)} of decisions, give or take {pts(a.choice.interval.halfWidth)}{" "}
            points, and {b.brand.name} in {pct(b.choice.share)}, give or take{" "}
            {pts(b.choice.interval.halfWidth)} points. Those two ranges overlap, so the{" "}
            {pts(Math.abs(gap))}-point gap is inside the noise of this run. We are not calling a
            winner. Treat them as tied. This is the strict test: it leaves some real differences
            uncalled, and a ranking that can never say “too close to call” is not a measurement.
            Showing a pair as a two-horse race is the easiest way to manufacture a win; the third
            bar on the right is the honest one.
          </Callout>
        )}
      </Band>

      {/* --- Where the gap comes from ----------------------------------------

        Two sections, one head. The scenario table and the assistant table have the same five
        columns and answer the same follow-up — where does the headline gap come from — so they
        were paying for two section heads and two decks to say it twice.
      */}
      <Band gap={7}>
        <SectionHead
          title={
            <>
              Where the gap <em>comes from</em>
            </>
          }
          deck={`The headline is an average over ${meta.scenarioCount} shopping questions and ${meta.platformCount} assistants. Underneath it the two trade places: ${a.brand.name}'s ground at the top of each table, ${b.brand.name}'s at the bottom.`}
          note={`These shares split only the decisions one of these two took. The ${count(h2h.otherWins)} a third brand took are counted in the times-they-met column and left out of the split.`}
        />

        <ChartFrame
          title="By shopping scenario"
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

        <ChartFrame
          title="By AI assistant"
          caption={{
            n: h2h.contestedCount,
            interval:
              "no margin of error: one assistant holds too few decisions to put one on",
            method: meta.version,
            extra: [
              "sorted by the gap, not by how often they met",
              "the name is the assistant we asked, not a claim about the model version behind it",
            ],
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
      </Band>

      {/* --- Where to go next -------------------------------------------------

        Three sections used to sit here: who takes each brand's losses (that is the brand page's
        job, and it is on both of them), two decision records in full (`/decisions` owns what a
        record is, and they cost 2.5 screens), and a private-product pitch under a display heading
        (`/partners`). All three are one click away, so they are one line each.
      */}
      <Band pad="tight" gap={4}>
        <div className="row row--between row--wrap">
          <p className="body measure">
            Every number on this page opens into the decisions behind it. A number you cannot open
            is a claim, not a measurement.
          </p>
          <div className="row row--wrap" style={{ "--row-gap": "var(--space-5)" } as React.CSSProperties}>
            <Link className="link" href={`/brands/${a.brand.slug}`}>
              {a.brand.name} record →
            </Link>
            <Link className="link" href={`/brands/${b.brand.slug}`}>
              {b.brand.name} record →
            </Link>
            <Link className="link" href={`/decisions?brand=${a.brand.id}`}>
              Every decision involving {a.brand.name} →
            </Link>
          </div>
        </div>
      </Band>

      {/* --- Provenance ------------------------------------------------------ */}
      <Band pad="tight" gap={4}>
        <ProvenanceStamp variant="block" />
        <p className="body body--note">
          {PRODUCT_NAMING_NOTE} This page shows what the public head-to-head record will look like.
          It is example data and does not say how {a.brand.name} or {b.brand.name} actually do.
        </p>
      </Band>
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
