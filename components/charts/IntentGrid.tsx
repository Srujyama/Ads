import { Link } from "@/components/ui/Link";
import { pct } from "@/lib/format";
import type { Brand } from "@/lib/corpus/types";
import type { ClusterRecord } from "@/lib/metrics";
import { HeatCell, MATRIX, MATRIX_GROUND } from "./SubstitutionMatrix";

/**
 * Intent cluster × brand choice share, plus the no-answer column.
 *
 * The overall ranking is an average that hides the fact that different brands own different buying
 * situations. This grid is where that becomes visible, and it is the surface a brand team actually
 * acts on — a cluster is a situation you can build a product or an assortment against.
 *
 * It is a real `<table>` and it shares the capped heat ramp with `SubstitutionMatrix` (§7.6):
 * `--heat-1…6` for the first 60% of the range, an `--accent` baseline bar for the rest, the number
 * printed in every cell at `--fg`, every cell a link. The two matrices have to read as one object
 * because a reader meets them on the same page, so the rule lives in exactly one module.
 *
 * BOTH AXES ARE NAVIGABLE, and that is what "every cell a link" is for here. The row header goes
 * to the situation; a cell goes to the brand whose column it is in. Sending the cell to the same
 * cluster page the row header already points at would make six of the seven links in a row
 * redundant, which is a link count, not a way out.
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

  /*
   * The matrix is `brands.length + 2` columns wide and does not fold: a heat cell with the number
   * in it is the unit, so wrapping or dropping columns would be dropping readings. Below `lg` it
   * becomes a scroller instead — `scroll-aware-x` is the system's own scroll frame (§4.6), which
   * fades the edge the content continues past so the reader can see there is more. `tabIndex`
   * because a scrollable region has to be reachable from the keyboard.
   *
   * Until T22 the wrapper was not here, and it was not missing — it was invisible:
   * the legacy base sheet set `body { overflow-x: clip }`, which swallowed every horizontal
   * overflow on the site. Deleting that sheet is what surfaced this one, 180px wide at 390px.
   */
  return (
    <div
      className="max-lg:scroll-aware-x max-lg:overflow-x-auto"
      tabIndex={0}
      role="group"
      aria-label="Pick rate for each brand in each shopping scenario"
    >
      <table role="table" className={MATRIX} style={MATRIX_GROUND}>
        <caption className="sr-only">
          Pick rate for each brand in each shopping scenario, and how often no brand was picked
        </caption>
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
                <Link href={`/intents/${cluster.cluster.slug}`}>
                  {cluster.cluster.name}
                </Link>
              </th>
              {brands.map((brand) => {
                const entry = cluster.shares.find((share) => share.brand.id === brand.id);
                const isLead = cluster.shares[0]?.brand.id === brand.id;
                return (
                  <HeatCell
                    key={brand.id}
                    value={entry?.share ?? 0}
                    peak={peak}
                    href={`/brands/${brand.slug}`}
                    emphasis={brand.id === highlightBrandId}
                    data-lead={isLead ? "true" : undefined}
                  />
                );
              })}
              <NoAnswerCell
                rate={cluster.noDecisionRate}
                href={`/intents/${cluster.cluster.slug}`}
              />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * "No answer" — the assistant refused, hedged or named no brand at all.
 *
 * A plain number, with no tint and no bar, and both absences are deliberate. It is a different
 * quantity from the brand shares — "nobody was picked", not "this brand was picked" — so putting
 * it on the same ramp would invite a comparison across the rule that does not mean anything, and
 * borrowing the baseline bar would teach a reader that the mark means "over the tint cap" in six
 * columns and something else in the seventh. A mark that means two things is not a mark.
 */
function NoAnswerCell({ rate, href }: { rate: number; href: string }) {
  return (
    <td>
      <Link href={href} className="num text-n5">
        {pct(rate, 0)}
      </Link>
    </td>
  );
}
