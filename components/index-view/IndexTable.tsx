import { Fragment } from "react";
import Link from "next/link";
import { DeltaFlag, Sparkline } from "@/components";
import { indexLabel, pct, pts } from "@/lib/format";
import { overlaps, type Interval } from "@/lib/metrics";
import { SORT_LABEL, type SortKey } from "./IndexFilters";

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
};

export type Stratum = { kind: "platform" | "situation"; name: string };

const COLUMNS = 8;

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
 * The full ranking.
 *
 * The load-bearing part of this table is not the order — it is the pairs the order cannot
 * justify. Adjacent ranks whose 95% intervals overlap are joined and annotated, so a reader can
 * see exactly how much of the ordering the sample actually supports.
 */
export function IndexTable({
  rows,
  stratum,
  sort,
  caption,
}: {
  rows: IndexRow[];
  /** Null in the benchmark view; set when the ranking has been recomputed for one stratum. */
  stratum: Stratum | null;
  /** The active sort. Overlap is a claim about adjacent ranks, so it is annotated in rank order. */
  sort: SortKey;
  caption: string;
}) {
  const separable = separability(rows);
  const ranked = sort === "rank";
  const sortedBy = (key: SortKey) => (sort === key ? ("descending" as const) : undefined);

  const notes: string[] = [];
  if (stratum) {
    notes.push(
      `The 30-day change and the 12-week line still cover everything. We publish one weekly line per brand, not one per ${stratum.kind === "platform" ? "AI assistant" : "shopping scenario"}, so those two columns do not change when you filter.`,
    );
  }
  if (!ranked) {
    notes.push(
      `Sorted by ${SORT_LABEL[sort].toLowerCase()}. We only flag pairs that are too close to call when the table is in rank order, because that flag compares neighbouring ranks, not neighbouring rows.`,
    );
  }

  return (
    <>
      <table role="table" className="dt dt--roomy">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Rank / brand</th>
            <th scope="col" aria-sort={sortedBy("rank")}>
              {stratum ? `Pick rate · ${stratum.name}` : "Pick rate"}
            </th>
            <th scope="col" aria-sort={sortedBy("movement")}>
              {stratum ? "30 days · overall" : "30 days"}
            </th>
            <th scope="col">{stratum ? "12 weeks · overall" : "12 weeks"}</th>
            <th scope="col" aria-sort={sortedBy("consideration")}>
              Shortlisted
            </th>
            <th scope="col" aria-sort={sortedBy("conversion")}>
              Wins when shortlisted
            </th>
            <th scope="col" aria-sort={sortedBy("stability")}>
              Consistency
            </th>
            <th scope="col" aria-sort={sortedBy("constraint")}>
              Valid picks
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const next = rows[index + 1];
            const tied = ranked && separable[index] === false && next !== undefined;

            return (
              <Fragment key={row.brandId}>
                <tr className={tied ? "dt__tie" : undefined}>
                  <td>
                    <Link className="dt__link" href={`/brands/${row.slug}`}>
                      <span className="dt__rank">{String(row.rank).padStart(2, "0")}</span>
                      <strong>{row.name}</strong>
                    </Link>
                    {row.rank !== row.benchmarkRank && (
                      <span className="dt__sub">
                        rank {String(row.benchmarkRank).padStart(2, "0")} overall
                      </span>
                    )}
                  </td>
                  <td>
                    <span className="dt__share">{pct(row.share)}</span>
                    <span className="dt__sub">
                      ±{pts((row.interval.hi - row.interval.lo) / 2)} points
                    </span>
                    {row.index !== undefined && (
                      <span className="dt__sub">{indexLabel(row.index)}</span>
                    )}
                  </td>
                  <td>
                    <DeltaFlag
                      value={row.delta}
                      significant={row.deltaSignificant}
                      halfWidth={row.deltaHalfWidth}
                    />
                  </td>
                  <td>
                    <Sparkline points={row.history} label={`${row.name} pick rate`} />
                  </td>
                  <td className="tnum">{pct(row.consideration, 0)}</td>
                  <td className="tnum">{pct(row.conversion, 0)}</td>
                  <td className="tnum">{pct(row.stability, 0)}</td>
                  <td className="tnum">{pct(row.constraintAccuracy, 1)}</td>
                </tr>

                {tied && (
                  <tr className="dt__tienote">
                    <td colSpan={COLUMNS}>
                      <span>
                        {row.name} and {next.name} are too close to call
                        {stratum ? ` in ${stratum.name}` : ""}. Their margins of error overlap by{" "}
                        {pts(overlapWidth(row.interval, next.interval))} points. Do not quote the
                        order between these two as a result.
                      </span>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>

      {notes.length > 0 && (
        <div
          className="stack"
          style={
            {
              "--stack-gap": "var(--space-2)",
              marginBlockStart: "var(--space-4)",
            } as React.CSSProperties
          }
        >
          {notes.map((note) => (
            <p className="mono" key={note} style={{ color: "var(--fg-subtle)", lineHeight: 1.6 }}>
              {note}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

/** How far two overlapping intervals actually overlap, in share terms. */
function overlapWidth(a: Interval, b: Interval): number {
  return Math.max(0, Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo));
}
