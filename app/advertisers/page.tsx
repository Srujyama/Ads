import type { Metadata } from "next";
import Link from "next/link";
import { TERMS_DEFAULT } from "@/lib/eyeball/world";
import { dollars } from "@/lib/eyeball/view";
import { Reading } from "./Reading";
import { Roll } from "./Roll";
import { BRANDS, brandFor, byBidAlone, groups, noun, reach, slateEntry, today } from "./read";
import s from "./page.module.css";

export const metadata: Metadata = {
  title: "Advertisers",
  description: "See every person an agent showed your sponsored listing to, and every errand it was left out of, with the reason.",
};

function people(n: number) {
  return n === 1 ? "1 person" : `${n} people`;
}

export default async function Advertisers({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const q = (await searchParams).brand;
  const b = brandFor(Array.isArray(q) ? q[0] : q);
  const { word, them } = noun(b);
  const day = today();
  const fit = reach(day, b);
  const bid = reach(byBidAlone(), b);
  const rows = groups(day, b);
  const floor = TERMS_DEFAULT.floor;
  const underFloor = b.products.every((p) => p.bid! < floor);
  const cents = (n: number) => `${Math.round(n * 100)}¢`;

  return (
    <>
      <div className="wrap">
      <div className={`pagehead ${s.head}`}>
        <h1 className={`display ${s.h1}`}>
          {fit.shown > 0 ? (
            <>Agents showed your {b.name} {word} to <Roll value={String(fit.shown)} /> {fit.shown === 1 ? "person" : "people"} today.</>
          ) : (
            <>Agents showed your {b.name} {word} to nobody today.</>
          )}
          <span className="beat">
            {fit.shown > 0
              ? <><Roll value={String(fit.bought)} /> bought {them}.</>
              : underFloor
                ? `Your ${cents(b.products[0].bid!)} bid is under the store's ${cents(floor)} floor.`
                : `Every errand was left out, and each one says why below.`}
          </span>
        </h1>
        <nav className={s.brands} aria-label="Choose a brand">
          <span className={s.brandsLead}>Read the day as</span>
          <ul>
            {BRANDS.map((x) => (
              <li key={x.slug}>
                <Link href={`/advertisers?brand=${x.slug}`} aria-current={x.slug === b.slug ? "page" : undefined} scroll={false}>
                  {x.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      </div>

      <section className={`sec ${s.room}`}>
        <div className="wrap">
          <Reading
            key={b.slug}
            groups={rows}
            products={b.products}
            intro={`${fit.errands} people sent an agent for ${b.products[0].category} today. Here comes the first.`}
          />
          <p className={s.note}>
            The store puts your listing in a sponsored slot, labelled. Each agent checks it against what
            its person asked for, and shows it only if it fits. You pay only when it does.
          </p>
          <details className={s.raw}>
            <summary>Your listing, exactly as the store&rsquo;s slate carries it</summary>
            {b.products.map((p) => (
              <pre key={p.id} className="code">{JSON.stringify(slateEntry(p), null, 2)}</pre>
            ))}
          </details>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <dl className="facts">
            <div><dt>People shown your {word}</dt><dd>{fit.shown}</dd></div>
            <div><dt>Bought {them}</dt><dd>{fit.bought}</dd></div>
            <div><dt>You paid for those showings</dt><dd className="paid">{dollars(fit.paid)}</dd></div>
            <div><dt>Sold through your listing</dt><dd>${fit.sales.toLocaleString("en-US")}</dd></div>
          </dl>
        </div>
      </section>

      <section className="sec">
        <div className="wrap chapter">
          <div>
            <h2 className="head">If the store filled its slots by bid alone</h2>
            <p className="small">The same day, with the highest bids in the slots whether they fit or not.</p>
          </div>
          <div className="prose">
            {underFloor ? (
              <p className={s.big}>
                Either way, a bid under the {cents(floor)} floor never reaches a slot.
              </p>
            ) : bid.inSlots > fit.inSlots ? (
              <>
                <p className={s.big}>
                  Your {word} would be put in front of {bid.inSlots} agents instead of {fit.inSlots}.
                </p>
                <p>
                  The agents would leave {them} out of {bid.leftOut} errands for breaking their person&rsquo;s
                  limits. Nobody pays for those.
                  {bid.shown === fit.shown ? ` You would still reach the same ${people(fit.shown)}.` : ` You would reach ${people(bid.shown)} instead of ${fit.shown}.`}
                </p>
                {bid.reasons.length > 0 && (
                  <ul className={s.reasons}>
                    {bid.reasons.slice(0, 4).map((r) => (
                      <li key={r.reason}><b>{r.n}</b> {r.reason}</li>
                    ))}
                  </ul>
                )}
              </>
            ) : bid.inSlots === fit.inSlots && bid.shown === fit.shown ? (
              <p className={s.big}>
                Your {word} would go in front of the same {bid.inSlots} agents and reach the same {people(bid.shown)}.
              </p>
            ) : (
              <>
                <p className={s.big}>
                  Your {word} would reach {bid.shown ? people(bid.shown) : "nobody"} instead of {people(fit.shown)}.
                </p>
                <p>
                  Higher bids that break the person&rsquo;s limits would take the slots first. The agents
                  would leave those out, and nobody pays for them.
                </p>
              </>
            )}
            <p>Halden Goods fills its slots only with listings that fit the errand.</p>
          </div>
        </div>
      </section>
    </>
  );
}
