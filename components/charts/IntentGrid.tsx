import Link from "next/link";
import { pct } from "@/lib/format";
import type { Brand } from "@/lib/corpus/types";
import type { ClusterRecord } from "@/lib/metrics";

/**
 * Intent cluster × brand choice share.
 *
 * The overall ranking is an average that hides the fact that different brands own different buying
 * situations. This grid is where that becomes visible, and it is the surface a brand team actually
 * acts on — a cluster is a situation you can build a product or an assortment against.
 */
export function IntentGrid({
  clusters,
  brands,
  highlightBrandId,
}: {
  clusters: ClusterRecord[];
  brands: Brand[];
  highlightBrandId?: string;
}) {
  const peak = Math.max(
    0.0001,
    ...clusters.flatMap((cluster) => cluster.shares.map((share) => share.share)),
  );

  return (
    <table role="table" className="matrix">
      <caption className="visually-hidden">Pick rate for each brand in each shopping scenario</caption>
      <thead>
        <tr>
          <th scope="col">Shopping scenario</th>
          {brands.map((brand) => (
            <th scope="col" key={brand.id}>
              {brand.name}
            </th>
          ))}
          <th scope="col">No answer</th>
        </tr>
      </thead>
      <tbody>
        {clusters.map((cluster) => (
          <tr key={cluster.cluster.id}>
            <th scope="row">
              <Link href={`/intents/${cluster.cluster.slug}`} className="link-quiet">
                {cluster.cluster.name}
              </Link>
            </th>
            {brands.map((brand) => {
              const entry = cluster.shares.find((share) => share.brand.id === brand.id);
              const value = entry?.share ?? 0;
              const isLead = cluster.shares[0]?.brand.id === brand.id;
              return (
                <td
                  key={brand.id}
                  style={{ "--heat": value / peak } as React.CSSProperties}
                  data-lead={isLead ? "true" : undefined}
                >
                  <span style={{ fontWeight: brand.id === highlightBrandId ? 700 : undefined }}>
                    {value === 0 ? "—" : pct(value, 0)}
                  </span>
                </td>
              );
            })}
            <td className="mono">{pct(cluster.noDecisionRate, 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
