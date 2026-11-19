import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { room } from "@/app/platforms/_room";
import { Figure } from "@/components/charts/Figure";
import { RankedBars } from "@/components/charts/RankedBars";
import { StackedPair } from "@/components/charts/StackedPair";
import { Breadcrumb } from "@/components/chrome/Breadcrumb";
import { PageShell } from "@/components/chrome/PageShell";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { Readout } from "@/components/instrument/Readout";
import { TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { count, pct, pts } from "@/lib/format";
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
import { SHEET, RIGHT_CELL } from "@/app/platforms/_sheet";

/**
 * Every unordered pair, once.
 *
 * `pairSlug` sorts the two slugs, so this enumeration can only produce canonical URLs — there is no
 * `/compare/nike-vs-hoka` sitting beside `/compare/hoka-vs-nike` competing with itself. The
 * reversed order stays reachable and redirects, below.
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

/** Slug to records, always in canonical order, so `a` here is `h2h.a` in the data either way round. */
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
    description: `AI picks ${a.brand.name} in ${pct(a.choice.share)} of ${meta.category.toLowerCase()} decisions and ${b.brand.name} in ${pct(b.choice.share)}${separable ? ", and that gap is bigger than the margin of error on either" : ", a gap too close to call because their margins of error overlap"}. ${count(h2h.contestedCount)} decisions had both on the same shortlist, and ${count(h2h.otherWins)} of those went to a third brand. Example data.`,
    alternates: { canonical: `/compare/${canonical}` },
  };
}

/**
 * ARCHETYPE E — the comparison (docs/DESIGN-SYSTEM.md §8.7), at the §14 budget.
 *
 * Two figures, as §8.7 specifies. The first is the two brands across the whole panel, with their
 * intervals, and the verdict it supports is printed as a word rather than implied by bar length.
 * The second is the contest itself — and the point of the second figure is its THIRD segment:
 * `otherWins` is never rolled into the pair, so a page about two brands cannot quietly become a
 * claim that one of them won a majority of the decisions they were both in.
 *
 * The room is lit from the assistant that decided the most of those meetings. It is the only
 * platform fact a pair page has, and the table below prints the same counts.
 *
 * `residue` is the whole corpus here, deliberately. `ResidueScope` has a brand slice, a platform
 * slice and a cluster slice, and this page is none of them: drawing one brand's wins under a page
 * about two would be the strip asserting a subject the page does not have.
 */
export default async function ComparePage({ params }: { params: Promise<{ pair: string }> }) {
  const { pair } = await params;
  const resolved = resolve(pair);
  if (!resolved) notFound();

  // One URL owns this measurement; the reversed order is a permanent redirect, not a second page
  // splitting the same signal.
  if (resolved.canonical !== pair) permanentRedirect(`/compare/${resolved.canonical}`);

  const { a, b, h2h } = resolved;
  const { meta } = getBenchmark();

  const gap = a.choice.share - b.choice.share;
  /* Interval overlap is the conservative test: it declines calls a two-sample test would accept,
     and this benchmark publishes against the stricter bar rather than the flattering one. */
  const separable = !overlaps(a.choice.interval, b.choice.interval);
  const leader = gap >= 0 ? a : b;

  const otherShare = Math.max(0, 1 - h2h.aShare - h2h.bShare);

  /* The assistant that took the most of these meetings — the page's one platform fact, and the
     hue the room is lit from. */
  const busiest = h2h.byPlatform[0];
  const busiestPlatform = busiest ? lookupPlatform(busiest.key) : undefined;

  return (
    <PageShell inSection="index" residue={{ kind: "corpus" }}>
      <div
        {...(busiestPlatform ? room(busiestPlatform.id) : {})}
        className={SHEET}
      >

        <Breadcrumb
          trail={[
            { label: "Head to head", href: "/compare" },
            { label: `${a.brand.name} vs ${b.brand.name}` },
          ]}
        />

        <header className="mt-8 grid grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div>
            <p className="readout flex flex-wrap items-center gap-x-3 gap-y-1 text-rd-sm">
              <span className={separable ? "text-accent" : undefined}>
                {separable ? `${leader.brand.name} leads` : "Too close to call"}
              </span>
              {busiestPlatform && (
                <>
                  <PlatformDot id={busiestPlatform.id} size={6} />
                  <span>{busiestPlatform.name} decided most</span>
                </>
              )}
            </p>

            <h1 className="mt-3 text-d2 text-fg">
              {a.brand.name} <span className="text-fg-faint">vs</span> {b.brand.name}
            </h1>
          </div>

          {/* Hairline, no fill, 8px (POLISH P5 and P3). It was `bezel rounded-2xl`: a filled,
              gradient-veiled, shadow-cast card at a radius (`--radius-2xl`) the system has since
              DELETED, standing beside type already stripped back to rules and air - two grammars
              on one screen. The reasoning is written out once, at the same panel in
              `app/brands/[slug]/page.tsx`. Every row and every number below is unchanged. */}
          <dl className="rounded-lg border border-rule px-5 py-4">
            <div className="flex items-baseline justify-between gap-3 border-b border-rule-faint pb-3">
              <dt className="readout text-rd-sm">Gap</dt>
              <dd className="num text-n2 text-fg">{pts(Math.abs(gap))} pts</dd>
            </div>
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k={a.brand.name}
              v={`${pct(a.choice.share)} ±${pts(a.choice.interval.halfWidth)}`}
            />
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k={b.brand.name}
              v={`${pct(b.choice.share)} ±${pts(b.choice.interval.halfWidth)}`}
            />
            <Readout
              className="justify-between pt-2.5"
              k="Called"
              tone={separable ? "accent" : "neutral"}
              v={separable ? "Yes" : "No, intervals overlap"}
            />
          </dl>
        </header>

        <hr className="mt-12 border-0 border-t border-rule" />

        {/* --- Fig. 1 — the whole panel --------------------------------------- */}
        <div className="mt-px grid grid-cols-1 gap-px bg-rule lg:grid-cols-2">
          <div className="bg-page py-8 lg:pr-8">
            <Figure
              id="panel"
              title="Pick rate across the whole panel"
              caption={{
                n: meta.effectiveN,
                uncertainty: "95% interval",
                /* The figure note said what the `Called — No, intervals overlap` readout in this
                   page's own header already says, on the same screen. One statement of it, not
                   two: rule 6 protects the uncertainty, not a second printing of it. */
              }}
            >
              <RankedBars
                labelWidth="7rem"
                /* Ranked, unlike the heading. The heading keeps the canonical URL order so a
                   reader arriving from `/compare` finds the two names where the link put them;
                   a bar chart that printed 17.3% above 19.3% would just look broken. */
                rows={[a, b]
                  .sort((x, y) => y.choice.share - x.choice.share)
                  .map((record) => ({
                    key: record.brand.id,
                    label: record.brand.name,
                    href: `/brands/${record.brand.slug}`,
                    value: record.choice.share,
                    interval: record.choice.interval,
                    mark: separable && record.brand.id === leader.brand.id,
                    note: count(record.choice.count),
                  }))}
              />
            </Figure>
          </div>

          {/* --- Fig. 2 — who took the decisions where they met ---------------- */}
          <div className={`bg-page py-8 ${RIGHT_CELL}`}>
            <Figure
              id="contested"
              title="Where they met"
              caption={{
                n: h2h.contestedCount,
                uncertainty: "no interval",
                /* The note that keyed the colours is gone: `StackedPair` labels every segment
                   with its own brand name and share — ASICS, Hoka, Another brand — so the key
                   was describing what the reader is already reading off the figure. */
              }}
            >
              <StackedPair
                a={{
                  name: a.brand.name,
                  share: h2h.aShare,
                  count: h2h.aWins,
                  href: `/brands/${a.brand.slug}`,
                }}
                b={{
                  name: b.brand.name,
                  share: h2h.bShare,
                  count: h2h.bWins,
                  href: `/brands/${b.brand.slug}`,
                }}
                other={{ share: otherShare, count: h2h.otherWins, label: "Another brand" }}
              />
            </Figure>
          </div>
        </div>

        {/* --- Where they met, scenario by scenario ---------------------------
            Not a figure: the two shares here are shares of the decisions THE PAIR took, so they add
            to 100% by construction and cannot be read against the panel. The caption says so, and
            `Met` is every contested decision in that scenario including the ones a third brand won. */}
        <section aria-labelledby="by-scenario" className="mt-px border-t border-rule pt-8">
          <h2 id="by-scenario" className="text-d6 font-medium text-fg">
            Scenario by scenario
          </h2>

          <div className="mt-4 max-md:scroll-aware-x max-md:overflow-x-auto" data-density="compact">
            <Table role="table" cellWidth="5rem">
              <THead>
                <tr>
                  <TH>Scenario</TH>
                  <TH numeric>{a.brand.name}</TH>
                  <TH numeric>{b.brand.name}</TH>
                  <TH numeric>Met</TH>
                </tr>
              </THead>
              <tbody>
                {h2h.byCluster.map((entry) => {
                  const cluster = lookupCluster(entry.key);
                  if (!cluster) return null;

                  return (
                    <TRow key={entry.key}>
                      <TCell>
                        <Link
                          className="interactive inline-flex min-h-6 items-center text-fg underline-offset-4 hover:underline"
                          href={`/intents/${cluster.slug}`}
                        >
                          {cluster.name}
                        </Link>
                      </TCell>
                      <TCell className="num text-right">{pct(entry.aShare, 0)}</TCell>
                      <TCell className="num text-right">{pct(entry.bShare, 0)}</TCell>
                      <TCell className="num text-right">{count(entry.count)}</TCell>
                    </TRow>
                  );
                })}
              </tbody>
            </Table>
          </div>

        </section>
      </div>
    </PageShell>
  );
}
