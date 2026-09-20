import { Chip } from "@/components/ui/Chip";
import { cn } from "@/lib/cn";
import type { ReasonCode } from "@/lib/corpus/types";
import { REASON_LABEL } from "@/lib/format";

/**
 * MENTIONED vs SHORTLISTED — the product's whole thesis, rendered as layout (§8.7).
 *
 * A visibility tool reports that a brand appeared. It structurally cannot report whether the
 * assistant took it seriously, because the two lists are only distinguishable inside the decision.
 * So they are drawn as two ruled columns with a count under each header and a full-height hairline
 * between them: the gap between the numbers is the finding, and it needs no sentence to say so.
 *
 * Both lists are ranked, both carry the rank in the measurement gutter's mono numeral, and the row
 * that was actually chosen takes the accent wash — §2.6 rule 1, where the accent means chosen.
 */
export type MentionEntry = {
  productId: string;
  rank: number;
  name: string;
  price: number | null;
  shortlisted: boolean;
};

export type ShortlistEntry = {
  productId: string;
  rank: number;
  name: string;
  price: number | null;
  reasons: ReasonCode[];
  chosen: boolean;
};

export function MentionSplit({
  mentioned,
  considered,
  className,
}: {
  mentioned: MentionEntry[];
  considered: ShortlistEntry[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-y-8 md:grid-cols-2 md:gap-y-0 md:divide-x md:divide-rule",
        className,
      )}
    >
      <section className="md:pr-8">
        <ColumnHead label="Named" n={mentioned.length} />
        {mentioned.length === 0 ? (
          <p className="readout py-4 text-rd-xs">Nothing named</p>
        ) : (
          <ol className="divide-y divide-rule-faint">
            {mentioned.map((item) => (
              <li key={item.productId} className="flex items-baseline gap-3 py-2">
                <Rank value={item.rank} />
                <span className="min-w-0 flex-1 text-sm text-fg">
                  {item.name}
                  {item.price !== null && (
                    <span className="num ml-2 text-xs text-fg-caption">${item.price}</span>
                  )}
                </span>
                <span
                  className="readout shrink-0 text-rd-xs data-[on=true]:text-fg"
                  data-on={item.shortlisted}
                >
                  {item.shortlisted ? "Shortlisted" : "Named only"}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="md:pl-8">
        <ColumnHead label="Shortlisted" n={considered.length} />
        {considered.length === 0 ? (
          <p className="readout py-4 text-rd-xs">Nothing shortlisted</p>
        ) : (
          <ol className="divide-y divide-rule-faint">
            {considered.map((item) => (
              <li
                key={item.productId}
                data-chosen={item.chosen}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 py-2 data-[chosen=true]:bg-[var(--accent-wash)]"
              >
                <Rank value={item.rank} chosen={item.chosen} />
                <span className="min-w-0 flex-1 text-sm text-fg">
                  {item.name}
                  {item.price !== null && (
                    <span className="num ml-2 text-xs text-fg-caption">${item.price}</span>
                  )}
                </span>
                {item.chosen && (
                  <span className="readout shrink-0 text-rd-xs text-accent">Chosen</span>
                )}
                {item.reasons.length > 0 && (
                  <span className="flex w-full flex-wrap gap-1">
                    {item.reasons.map((reason) => (
                      <Chip key={reason} kind="reason" code={reasonCode(reason)}>
                        {REASON_LABEL[reason]}
                      </Chip>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** The published machine string for a reason: `fit-cushion` → `FIT_CUSHION`. */
export function reasonCode(reason: ReasonCode): string {
  return reason.toUpperCase().replace(/-/g, "_");
}

function ColumnHead({ label, n }: { label: string; n: number }) {
  return (
    <header className="border-b border-rule pb-2">
      <h3 className="readout text-rd-sm">{label}</h3>
      <p className="num mt-1 text-n3 text-fg">{n}</p>
    </header>
  );
}

function Rank({ value, chosen = false }: { value: number; chosen?: boolean }) {
  return (
    <span
      data-chosen={chosen}
      className="ident w-6 shrink-0 text-rd-sm text-fg-caption data-[chosen=true]:text-accent"
    >
      {String(value).padStart(2, "0")}
    </span>
  );
}
