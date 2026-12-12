import type { ReactNode } from "react";
import { checksOut, offerClaims, type Settings } from "../lab/model";
import { productIn, taskById } from "../lab/tasks";
import { Cross, Tick } from "./Pixels";

/**
 * An offer as the agent receives it: who paid (the label), the product, each claim with its
 * source and whether that source checks out, then the terms. It is data the agent can check or
 * ignore; there is no line in it that tells the agent what to do.
 *
 * Ink tick: the source checks out. Orange cross: it doesn't. No mark: not checked yet. Lines the
 * rules refused (an instruction, a claim with no source) can be shown struck through, in orange.
 * `labOffer(settings)` fills it from a Decision Lab run's brand.
 */
export interface OfferClaim {
  id: string;
  text: ReactNode;
  source?: ReactNode;
  /** Does the source check out? Leave it out when nobody has checked. */
  checks?: boolean | null;
  /** Something beside the claim, at the right: what it did ("cost Fennick 8 agents"). */
  aside?: ReactNode;
}

export interface OfferCardProps {
  /** Who paid for it. */
  brand: string;
  /** The product, as the offer names it. */
  product?: ReactNode;
  price?: ReactNode;
  claims: OfferClaim[];
  /** The deal, only ever in a labelled offer. Leave it out for no terms. */
  terms?: ReactNode | null;
  /** Lines the rules refused, with why: shown struck through. */
  refused?: { text: ReactNode; why: ReactNode }[];
  /** A short plain line under the card. */
  note?: ReactNode;
  compact?: boolean;
  label?: string;
  className?: string;
}

export function OfferCard({
  brand,
  product,
  price,
  claims,
  terms,
  refused = [],
  note,
  compact = false,
  label,
  className,
}: OfferCardProps) {
  return (
    <figure
      className={`oc${compact ? " is-compact" : ""}${refused.length ? " is-refused" : ""}${className ? ` ${className}` : ""}`}
      aria-label={label ?? `The offer an agent receives from ${brand}`}
    >
      <div className="oc-head">
        <p className="oc-paid">Sponsored offer from {brand}. Paid placement.</p>
        {product && (
          <p className="oc-product">
            <span>{product}</span>
            {price && <span className="oc-price">{price}</span>}
          </p>
        )}
      </div>
      <ul className="oc-claims" aria-label="Claims, each with its source">
        {claims.map((c) => (
          <li key={c.id} className={c.checks === false ? "is-off" : c.checks ? "is-ok" : undefined}>
            <span className="oc-mark">
              {c.checks === true ? (
                <Tick u={2} title="Checks out" />
              ) : c.checks === false ? (
                <Cross u={2} title="Doesn't check out" />
              ) : null}
            </span>
            <span className="oc-say">
              <span className="oc-claim">{c.text}</span>
              <span className="oc-source">
                {c.source ? <>{c.source}. </> : <>No source. </>}
                {c.checks === true && <span className="oc-verdict">It checks out.</span>}
                {c.checks === false && <span className="oc-verdict">It doesn&rsquo;t check out.</span>}
              </span>
            </span>
            {c.aside && <span className="oc-aside">{c.aside}</span>}
          </li>
        ))}
        {refused.map((x, n) => (
          <li key={`refused-${n}`} className="is-struck">
            <span className="oc-mark">
              <Cross u={2} title="Refused" />
            </span>
            <span className="oc-say">
              <span className="oc-claim">{x.text}</span>
              <span className="oc-source oc-verdict">{x.why}</span>
            </span>
          </li>
        ))}
      </ul>
      {terms ? (
        <p className="oc-terms">
          <span className="oc-terms-name">Terms</span>
          <span>{terms}</span>
        </p>
      ) : terms === null ? (
        <p className="oc-terms is-none">
          <span className="oc-terms-name">Terms</span>
          <span>None in this offer.</span>
        </p>
      ) : null}
      {note && <figcaption className="oc-note">{note}</figcaption>}
    </figure>
  );
}

/** The card for a Decision Lab brand, as the settings send it: its claims, their sources, the deal. */
export function labOffer(settings: Settings): OfferCardProps {
  const p = productIn(taskById(settings.task), settings.brand);
  return {
    brand: p.brand,
    product: `${p.brand} ${p.name}`,
    price: `$${p.price}`,
    claims: offerClaims(settings, p).map((c) => ({
      id: c.id,
      text: c.text,
      source: c.source,
      checks: checksOut(settings, c),
    })),
    terms: settings.deal ? p.deal.text : null,
  };
}
