import type { ReactNode } from "react";
import { ViewTransition } from "react";
import NextLink from "next/link";
import { ArrowDown } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { NumCell, TCaption, TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { RankGutter } from "@/components/instrument/RankGutter";
import { TieBracket } from "@/components/instrument/TieBracket";
import { Sparkline } from "@/components/charts/Sparkline";
import { cn } from "@/lib/cn";
import { pct, pts, signedPts } from "@/lib/format";
import { overlaps, type Interval } from "@/lib/metrics";
import { indexHref, SORT_LABEL, type IndexQuery, type SortKey } from "./IndexFilters";

export type IndexRow = {
  brandId: string;
  name: string;
  slug: string;
  /** Position in the ranking currently on screen. */
  rank: number;
  /** Position in the cross-platform benchmark, which differs inside a stratum. */
  benchmarkRank: number;
  share: number;
  interval: Interval;
  /** Stratum share ÷ the brand's benchmark share. Only set when a stratum is selected. */
  index?: number;
  delta: number;
  deltaSignificant: boolean;
  deltaHalfWidth: number;
  consideration: number;
  conversion: number;
  stability: number;
  constraintAccuracy: number;
  history: number[];
  /**
   * Where this brand's own page is, or `null` when it does not have one.
   *
   * `/brands/[slug]` is built from the pilot corpus and renders a footwear spec table (mass, width
   * options), so a second category's brands have no profile to link to yet — and a demo that
   * offers one and answers 404 is worse than one that does not offer it. `/index` passes `null`
   * for any category whose brand pages are not built, and the cell renders the name as text.
   * Defaulting to `/brands/<slug>` keeps every existing caller unchanged.
   */
  profileHref?: string | null;
};

export type Stratum = { kind: "platform" | "situation"; name: string };

/** `undefined` means "the pilot's convention"; `null` means "this brand has no page". */
function profileHref(row: IndexRow): string | null {
  return row.profileHref === undefined ? `/brands/${row.slug}` : row.profileHref;
}

/**
 * Which adjacent ranks the sample can actually order: true where the two intervals do not overlap.
 *
 * Recomputed from the rows on screen rather than inherited from the benchmark, so a platform or
 * situation ranking is held to exactly the same standard as the headline one. The last entry is
 * always true — nothing follows the final rank.
 */
export function separability(rows: IndexRow[]): boolean[] {
  return rows.map((row, index) => {
    const next = rows[index + 1];
    return next ? !overlaps(row.interval, next.interval) : true;
  });
}

/**
 * Archetype A (§8.3): the ranking, as a real `<table>` with URL-state `<Link>` filters.
 *
 * Three encodings compose inside a 44px row and none of them turns the table into an infographic:
 *
 *  1. **The measurement gutter (§4.9)** is column one — the rank as a mono two-digit numeral beside
 *     a 1px tick whose height encodes the value. The leftmost column of the densest surface on the
 *     site is literally a ruler.
 *  2. **The underline-as-bar (§4.9)** is the pick-rate cell — a 2px rule under the numeral scaled to
 *     the value, with the 95% interval as a lighter extension of the same rule, every row measured
 *     against one `--cell-w` set on the table.
 *  3. **The tie bracket (§4.8)** is a drafting brace down the left of any two adjacent ranks whose
 *     intervals overlap, and it carries words. Not a footnote, not an asterisk. This run draws two
 *     of them, over three of the five adjacent pairs, and that should be the first thing a visitor
 *     notices. `data-tie` still marks each joined `<tr>` for anything reading the DOM.
 *
 * ## ONE RULE, UNDER THE HEADER (POLISH P5.3)
 *
 * The rows carry no bottom border at all now, and the table's only horizontal line is the one under
 * the column heads. Rules on every row plus the `data-tie` gaps drew six boxes and three groups on
 * a six-row table — the owner's *"a grid of boxes"* — and the grouping they were trying to state is
 * already stated, better, by the brace: a rule cannot say WHY two rows belong together and a brace
 * with `5.0 PTS` on it can. So the ruling is one line at the top, the row's ground is what moves on
 * hover (§5.3), and the ties are the only structure drawn inside the body.
 *
 * That rule is now the PRIMITIVE's — `TRow` draws no border at all and `THead` carries the single
 * `--rule-faint` — so `/`, `/brands/[slug]` and the six dashboard tables inherit the same ruling
 * instead of each route re-deciding it. `HEAD` still restates it on the `<th>` itself, because
 * `border-collapse: collapse` scrolls a `<thead>` border out from under its own sticky cells.
 *
 * ## THE COLUMNS ARE NAMED, NOT MEASURED, HERE (POLISH §P5)
 *
 * `NUM_PAD` (a 16px right edge, so a numeral and the bar under it end on the same pixel) and
 * `SPARK_COL` (a fixed box so the 96px trace stops clipping) were constants in THIS file, which
 * is exactly why `/` had a 674px Brand column and this route a 91px one: the geometry was a local
 * decision on one of four tables. Both moved into `components/ui/Table.tsx` — 16px is the
 * primitive's padding on every head and every cell, and the widths are `col="name" | "spark" |
 * "gutter"`, three roles resolved from `--col-name` / `--col-spark` / `--gutter` on the table.
 * This file now spells a column's ROLE and inherits its size.
 *
 * ## What §14 deleted
 *
 * The three sentences the old table printed under itself, and the tie *note row* — a full `<tr>` per
 * tie carrying *"Nike and Hoka are too close to call. Their margins of error overlap by 5.0 points.
 * Do not quote the order between these two as a result."* Twenty-four words, three times.
 *
 * That first became `TOO CLOSE TO CALL · 5.0 PTS`, and at Gate 2 it became `5.0 PTS`. The phrase was
 * still being printed once per bracket and a fourth time in the figure's caption (`TOO CLOSE · 3 OF
 * 5 PAIRS`) — one idea, four times, 21 of the route's words. What a reader needs per bracket is the
 * quantity; what the brace means is stated once, in the caption, and carried per pair as the svg's
 * accessible name so a screen-reader user loses nothing. Fifteen words for no claim.
 *
 * ## Sorting moved into the header
 *
 * Six sort links, one per sortable column, each an ordinary `<Link>` to the same URL the chip row
 * used to produce. `aria-sort` marks the active column and an 11px arrow renders only there. So the
 * control is on the thing it orders, the route still ships no JavaScript, and `?sort=` is unchanged.
 */
export function IndexTable({
  rows,
  stratum,
  query,
  caption,
}: {
  rows: IndexRow[];
  /** Null in the benchmark view; set when the ranking has been recomputed for one stratum. */
  stratum: Stratum | null;
  /** Drives both the sort links and the active column. */
  query: IndexQuery;
  /** The figure's own line: number, scope, n, interval method. Built by the route. */
  caption: ReactNode;
}) {
  const separable = separability(rows);
  /* Overlap is a claim about ADJACENT RANKS, so the brackets are drawn in rank order only. */
  const ranked = query.sort === "rank";
  /* One scale for the column, from the rows on screen: the gutter tick and the bar agree. */
  const max = Math.max(...rows.map((row) => row.share));

  return (
    <Table role="table" cellWidth="5rem" className="text-sm">
      <TCaption>{caption}</TCaption>

      <THead>
        <tr>
          {/* The gutter's head is the ruler's head: it has no name a reader needs, and `aria-label`
              gives the column one without spending a word on the page (§14). */}
          <TH aria-label="Rank" col="gutter" className={HEAD} />
          <TH col="name" className={HEAD}>Brand</TH>
          <SortTH query={query} sortKey="rank" label={stratum ? `Share of Choice · ${stratum.name}` : "Share of Choice"} numeric />
          <TH numeric className={HEAD} aria-label="Margin of error, 95% interval, in percentage points">
            <span aria-hidden>±</span>
          </TH>
          <SortTH query={query} sortKey="movement" label="30d" name="30-day change" numeric />
          {/* Left-aligned, unlike every other measured head: the sparkline starts at the cell's
              left edge, and a head that does not sit over its own mark is a head for the next
              column. */}
          <TH col="spark" className={HEAD} aria-label="Twelve weeks">12w</TH>
          <SortTH query={query} sortKey="consideration" label="Shortlisted" numeric />
          <SortTH query={query} sortKey="conversion" label="Wins" name="Wins when shortlisted" numeric />
          <SortTH query={query} sortKey="stability" label="Consistency" numeric />
          <SortTH query={query} sortKey="constraint" label="Valid" name="Valid picks" numeric />
        </tr>
      </THead>

      <tbody>
        {rows.map((row, index) => {
          const next = rows[index + 1];
          const tied = ranked && next !== undefined && separable[index] === false;

          return (
            <TRow key={row.brandId} data-tie={tied ? "true" : undefined}>
              {/* `pl-3` is the bracket's lane. `<TieBracket>` is absolute at the cell's left
                  edge and 11px wide, so without it the brace is drawn straight through the rank
                  numeral — measured on the running page, not assumed. */}
              <TCell col="gutter" className={cn("relative", STUCK_GUTTER)}>
                {tied && next ? (
                  <TieBracket
                    rows={2}
                    note={`${pts(overlapWidth(row.interval, next.interval))} PTS`}
                    name={`Too close to call: ${row.name} and ${next.name} overlap by ${pts(overlapWidth(row.interval, next.interval))} points.`}
                  />
                ) : null}
                <RankGutter rank={row.rank} share={row.share / max} />
              </TCell>

              <TCell col="name" className={cn("text-fg", STUCK_BRAND)}>
                {profileHref(row) ? (
                  /* §5.8: one name, two places. The brand name here and the <h1> on
                     /brands/[slug] share `brand-<slug>`, so following a row morphs the name into
                     the page's heading instead of cutting to it. That is the ONLY view transition
                     on the site — a site-wide crossfade is a marketing gesture and this is an
                     instrument — and globals.css kills it under prefers-reduced-motion. */
                  <ViewTransition name={`brand-${row.slug}`}>
                    <NextLink
                      href={profileHref(row)!}
                      className="interactive rounded-sm no-underline underline-offset-[3px] hover:underline hover:decoration-[var(--fg-faint)]"
                    >
                      <strong className="font-medium text-fg">{row.name}</strong>
                    </NextLink>
                  </ViewTransition>
                ) : (
                  <strong className="font-medium text-fg">{row.name}</strong>
                )}
                {row.rank !== row.benchmarkRank && (
                  <span className="readout ml-2 text-rd-xs whitespace-nowrap">
                    {`${String(row.benchmarkRank).padStart(2, "0")} overall`}
                  </span>
                )}
              </TCell>

              {/*
                `dt__share` is a HOOK, not a style: `tools/semantics.mjs` §5 reads the pick rate off
                this cell on four surfaces and fails when they disagree, and it finds it by that
                class. It used to carry `style={{ fontSize: "inherit", letterSpacing: "inherit" }}`
                to neutralise the 24px serif the legacy data sheet declared for the
                same name; T22 deleted that sheet, so the class now styles nothing at all.
              */}
              <NumCell
                className="dt__share"
                value={row.share}
                max={max}
                interval={row.interval}
                lead={row.rank === 1}
                format={(value) => pct(value)}
              />

              <Num>±{pts(row.interval.halfWidth)}</Num>

              {/* A 30-day change is a reading against its own margin of error, so the number carries
                  the instrument's verdict beside it rather than a colour nobody can name — and the
                  verdict sits to the LEFT of the figure (POLISH P5.2). Trailing the number, the one
                  badge in the column pushed its own reading 72px in from the column's right edge,
                  so five of six rows lined up and the sixth — the only row with a called move, the
                  row a reader is looking for — did not. A numeric column is read down its last
                  digit or it is not a numeric column. */}
              <TCell numeric className="whitespace-nowrap">
                <span className="inline-flex items-center justify-end gap-2">
                  {row.deltaSignificant && (
                    <Badge tone="accent" size="sm">
                      Called
                    </Badge>
                  )}
                  <span
                    className={cn(
                      "num text-n5",
                      row.deltaSignificant ? "text-fg" : "text-fg-caption",
                    )}
                  >
                    {signedPts(row.delta)}
                  </span>
                </span>
              </TCell>

              <TCell col="spark">
                <Sparkline points={row.history} label={`${row.name} pick rate`} width="6rem" height="1.25rem" />
              </TCell>

              <Num>{pct(row.consideration, 0)}</Num>
              <Num>{pct(row.conversion, 0)}</Num>
              <Num>{pct(row.stability, 0)}</Num>
              <Num>{pct(row.constraintAccuracy, 1)}</Num>
            </TRow>
          );
        })}
      </tbody>
    </Table>
  );
}

/**
 * The sticky column heads (§8.3: `bg-band/92 backdrop-blur-[12px]`, a 1px rule under them).
 *
 * ## Why the rule rides the `<th>` and not the `<thead>`
 *
 * `border-collapse: collapse`, which the `<Table>` primitive sets because a 1px rule between rows
 * is this surface's grammar: a `<thead>` border would scroll out from under its own cells, so the
 * rule has to ride the cells too.
 *
 * ## Why `lg:` only
 *
 * Not a tidy-up. Below `lg` the table is its own scroll container, so the sticky containing block
 * becomes that container — which never scrolls vertically — and the header is simply pushed 80px
 * DOWN into the table, where it sits across the rows.
 *
 * ## Why this reads `lg:sticky` again
 *
 * Until T22 it had to be written `lg:[position:sticky]`. The legacy base sheet declared a class
 * literally named `.sticky` — `position: sticky; top: 0; z-index: var(--z-sticky)` — unlayered and
 * imported last, so it outranked every `@layer utilities` rule at equal specificity and
 * `sticky top-(--chrome-h)` silently computed to `top: 0` with `z-index: 10`: the header stuck
 * UNDER the masthead instead of below it. Measured, not inferred — `0px` with the utility, `80px`
 * with the arbitrary property, same markup. That sheet is deleted, so the name is Tailwind's
 * again, and `THead`'s own `sticky` prop in `components/ui/Table.tsx` works as written too.
 */
const HEAD =
  "lg:sticky lg:top-(--chrome-h) lg:z-[2] border-b border-rule-faint bg-band/92 backdrop-blur-[12px]";

/**
 * Below `lg` the table is a `scroll-aware-x` scroller and the gutter and the brand travel with the
 * reader, because a row of percentages with no name attached is not a row (§8.3).
 */
const STUCK = "max-lg:sticky max-lg:bg-page";
/* z-2 over the brand's z-1: the two pinned cells are sibling stacking contexts, and the tie
   bracket's note is absolutely positioned inside the GUTTER cell but reaches across the brand
   column. Painted in DOM order it goes under the brand's opaque fill and the note loses its
   middle three words — which is the one thing on this table that must never be half-legible. */
const STUCK_GUTTER = `${STUCK} max-lg:left-0 max-lg:z-2`;
/** 44px: the gutter's own width, so the two pinned columns sit beside each other, never stacked. */
const STUCK_BRAND = `${STUCK} max-lg:z-1 max-lg:left-(--gutter) max-lg:shadow-[8px_0_8px_-8px_oklch(0_0_0/.5)]`;

/** A measured cell: tabular, right-aligned, one step quieter than the value it qualifies. */
function Num({ children }: { children: ReactNode }) {
  return (
    <TCell numeric className="whitespace-nowrap">
      <span className="num text-n5 text-fg-caption">{children}</span>
    </TCell>
  );
}

/**
 * A sortable column head.
 *
 * `label` is what the column is called on screen — short, because a readout label is 1–3 words —
 * and `name` is what it is called to a screen reader and in the link's own accessible name, so
 * `30d` never costs a reader the meaning of "30-day change".
 */
function SortTH({
  query,
  sortKey,
  label,
  name,
  numeric,
}: {
  query: IndexQuery;
  sortKey: SortKey;
  label: string;
  name?: string;
  numeric?: boolean;
}) {
  const active = query.sort === sortKey;
  const full = name ?? SORT_LABEL[sortKey];

  return (
    <TH
      numeric={numeric}
      className={HEAD}
      aria-sort={active ? "descending" : undefined}
      aria-label={full}
    >
      <NextLink
        href={indexHref({ ...query, sort: sortKey })}
        aria-label={`Sort by ${full.toLowerCase()}`}
        className={cn(
          "interactive inline-flex items-center gap-1 rounded-sm no-underline",
          active ? "text-fg" : "hover:text-fg",
        )}
      >
        {label}
        {active && <ArrowDown aria-hidden size={11} strokeWidth={2} className="text-accent" />}
      </NextLink>
    </TH>
  );
}

/** How far two overlapping intervals actually overlap, in share terms. */
function overlapWidth(a: Interval, b: Interval): number {
  return Math.max(0, Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo));
}
