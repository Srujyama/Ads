import Link from "next/link";
import { StreetHero } from "@/components/street/Street";
import { DayStory } from "@/components/DayStory";
import { Key, Tally } from "@/components/Tally";
import { summarise, today } from "@/lib/eyeball/sim";
import { counts, dollars, toTally } from "@/lib/eyeball/view";
import s from "./home.module.css";

export default function Today() {
  const day = today();
  const sum = summarise(day);
  return (
    <>
      <StreetHero />

      <DayStory visits={day.map((v) => ({ state: v.state, agent: v.agentId }))} />

      <section className="sec">
        <div className="wrap">
          <div className={s.tallyHead}>
            <h2 className="head">Open any visit and read what was signed.</h2>
            <p className="small">In the order they came, from midnight.</p>
          </div>
          <div className={s.tallyWrap}>
            <Tally visits={day.map(toTally)} follow={false} />
          </div>
          <Key counts={counts(day)} />
          <dl className="facts" style={{ marginTop: 48 }}>
            <div><dt>Your advertisers paid</dt><dd className="paid">{dollars(sum.fromListings)}</dd></div>
            <div><dt>Tolls paid</dt><dd className="paid">{dollars(sum.fromTolls)}</dd></div>
            <div><dt>You keep</dt><dd className="paid">{dollars(sum.kept)}</dd></div>
            <div><dt>Sold through sponsored listings</dt><dd>${sum.sponsoredSales.toLocaleString("en-US")}</dd></div>
          </dl>
        </div>
      </section>

      <section className="sec">
        <div className="wrap chapter">
          <h2 className="head">Agents skip the ads, so their visits earn you nothing.</h2>
          <div className="prose">
            <p>An agent reads your page as data. It never sees a sponsored listing, so its visit earns you nothing.</p>
            <p>Some stores block them: Amazon has kept Meta&rsquo;s Muse out since September. Most let every agent in and go unpaid.</p>
            <p>Eyeball gives every agent a fair way in: carry your listings, or pay the toll.</p>
            <div className="acts">
              <Link className="btn" href="/terms">Set your own terms</Link>
              <Link className="link" href="/audit">Count the agents in your own logs</Link>
              <Link className="link" href="/standoff">Read why now</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
