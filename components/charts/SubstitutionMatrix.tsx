import Link from "next/link";
import { pct } from "@/lib/format";
import { pairSlug, type SubstitutionRow } from "@/lib/metrics";
import type { Brand } from "@/lib/corpus/types";

/**
 * "When this brand is a serious candidate and loses, who takes the decision?"
 *
 * A table rather than a drawn heatmap: the number stays in every cell, so colour is reinforcement
 * rather than the only channel carrying the value. The diagonal is hatched because a brand cannot
 * substitute for itself.
 */
export function SubstitutionMatrix({
  rows,
  brands,
  linkPairs = true,
}: {
  rows: SubstitutionRow[];
  brands: Brand[];
  linkPairs?: boolean;
}) {
  const peak = Math.max(
    0.0001,
    ...rows.flatMap((row) => row.cells.map((cell) => cell.share)),
  );

  const nameOf = (id: string) => brands.find((brand) => brand.id === id)?.name ?? id;

  return (
    <table role="table" className="matrix">
      <caption className="visually-hidden">
        When a brand loses, how often each other brand is the one that gets picked instead
      </caption>
      <thead>
        <tr>
          <th scope="col">Loses to →</th>
          {brands.map((brand) => (
            <th scope="col" key={brand.id}>
              {brand.name}
            </th>
          ))}
          <th scope="col">Times it lost</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.brandId}>
            <th scope="row">{nameOf(row.brandId)}</th>
            {brands.map((brand) => {
              if (brand.id === row.brandId) {
                return <td key={brand.id} data-self="true" aria-label="a brand cannot lose to itself">—</td>;
              }
              const cell = row.cells.find((entry) => entry.winnerId === brand.id);
              const share = cell?.share ?? 0;
              const value = share === 0 ? "—" : pct(share, 0);
              return (
                <td key={brand.id} style={{ "--heat": share / peak } as React.CSSProperties}>
                  {linkPairs && share > 0 ? (
                    <Link href={`/compare/${pairSlug(row.brandId, brand.id)}`} className="link-quiet">
                      {value}
                    </Link>
                  ) : (
                    value
                  )}
                </td>
              );
            })}
            <td className="mono">{row.lostCount.toLocaleString("en-US")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
