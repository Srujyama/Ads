import type { Metadata } from "next";
import Link from "next/link";
import { summarise, today, clock, type State } from "@/lib/eyeball/sim";
import { EYEBALL_FEE, agent, product, productName } from "@/lib/eyeball/world";
import { dollars, errandLine } from "@/lib/eyeball/view";
import { Till, type TillVisit } from "./Till";
import s from "./page.module.css";

export const metadata: Metadata = {
  title: "Pricing",
  description: "You keep 88 cents of every dollar agents bring your store. No fee on a visit that pays nothing.",
};

export default function Pricing() {
  const day = today();
  const sum = summarise(day);
  const keep = Math.round((1 - EYEBALL_FEE) * 100);
  const fee = Math.round(EYEBALL_FEE * 100);

  const visits: TillVisit[] = day.map((v) => {
    const a = agent(v.agentId);
    return {
      id: v.id,
      state: v.state,
      clock: clock(v.minute),
      agent: a.name,
      maker: a.maker,
      errand: errandLine(v),
      says: v.says,
      earned: v.earned,
      charges: v.charges.map((c) => {
        const p = product(c.productId);
        return { brand: p.brand, item: p.name, amount: c.amount };
      }),
      sale: v.bought && v.state === "bought" ? { item: productName(product(v.bought)), price: product(v.bought).price } : null,
    };
  });
  const order: State[] = ["carried", "toll", "bought", "dropped", "turned"];
  const byState = Object.fromEntries(order.map((st) => [st, visits.filter((v) => v.state === st)])) as Record<State, TillVisit[]>;

  return (
    <>
      <div className="wrap"><div className={`pagehead ${s.head}`}>
        <h1 className="display">
          You keep <span className="paid num">{keep}¢</span> of every agent dollar.
          <span className="beat">Eyeball takes {fee}¢ for the door and the receipts.</span>
        </h1>
        <p className="lead">No fee on a visit that pays nothing. Turned-away bots cost you nothing.</p>
      </div></div>

      <section className={`sec ${s.tillSec}`}>
        <Till byState={byState} order={order} fee={EYEBALL_FEE} />
      </section>

      <section className="sec">
        <div className="wrap chapter">
          <div>
            <h2 className="head">The whole day</h2>
            <p className="prose">
              {sum.paid} of {sum.visits} visits paid their way. The other {sum.dropped + sum.turned} paid nothing, so Eyeball took nothing from them.
            </p>
          </div>
          <div>
            <dl className={`facts ${s.day}`}>
              <div><dt>Agents brought you</dt><dd className="paid num">{dollars(sum.earned)}</dd></div>
              <div><dt>Eyeball took</dt><dd className="paid num">{dollars(Math.round((sum.earned - sum.kept) * 100) / 100)}</dd></div>
              <div><dt>You keep</dt><dd className="paid num">{dollars(sum.kept)}</dd></div>
              <div><dt>Sold through sponsored listings, all yours</dt><dd className="num">${sum.sponsoredSales.toLocaleString("en-US")}</dd></div>
            </dl>
            <div className="acts">
              <Link className="btn" href="/terms">Set your own terms</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
