"use client";
import type { ActorClass } from "../shared/types";
import { Closing, PageHead, Sec } from "../Page";
import { auction, SHARE } from "./Pricing";

/** When a payout goes out (docs/b2a/billing.md). */
const PAYOUT_FROM = 50;

/**
 * One made-up morning on one review, in the order the visits came. P a person, S an agent a
 * person sent, s an agent that says so but can't prove it, B a signed crawler, b an unsigned
 * bot, U can't tell.
 */
const morning = "PbPSPBPbPUSPbPsPPbBSPPbUPPsbPSPbPPBPUbPSPbsP";
const letter: Record<string, ActorClass> = { P: "H1", S: "D1", s: "D2", B: "A1", b: "A0", U: "U" };
const visits = [...morning].map((c) => letter[c]);
const people = visits.filter((k) => k === "H1").length;
const sent = visits.filter((k) => k === "D1").length;
const rest = visits.length - people - sent;

/**
 * What the agents a person sent were worth to the page. Each asked for offers there and was
 * sent the three that won the Pricing page's auction (the same made-up trail-shoe brands and
 * bids). The page earns its share of every charge, as billing splits it: in millionths of a
 * dollar, rounded down (worker/b2a/auction/engine.ts split).
 */
const charges = auction(0.04)
  .filter((r) => r.pays !== null)
  .map((r) => Math.round(r.pays! * 1e6));
const paid = sent * charges.reduce((a, b) => a + b, 0);
const earned = sent * charges.reduce((a, m) => a + Math.floor(m * SHARE), 0);
/** A small sum in cents, the way a person says it: 29¢, 14.5¢. */
const cents = (micros: number) => `${Number((micros / 1e4).toFixed(1))}¢`;
/** A small count in words. */
const word = (n: number) => ["no", "one", "two", "three", "four", "five"][n] ?? String(n);

/** Who came to one review in a morning, what each of them got, and what it earned the page. */
function Morning() {
  return (
    <figure className="wrap pb-morning" aria-labelledby="pb-morning-say">
      <figcaption className="pb-when" id="pb-morning-say">
        One made-up morning on one trail-shoe review: {visits.length} visits.
      </figcaption>
      <div className="pb-groups">
        <div className="pb-group">
          <p className="pb-who">
            <span className="pb-n">{people}</span> people
          </p>
          <p className="pb-say">Read your review exactly as you published it.</p>
        </div>

        <div className="pb-group is-offer">
          <p className="pb-who">
            <span className="pb-n">{sent}</span> AI agents a person sent
          </p>
          <p className="pb-say">
            Each asked for offers there and got {word(charges.length)}, labelled as paid. Brands paid{" "}
            <span className="pb-paid-n">{cents(paid)}</span> for them.
          </p>
          <p className="pb-earned">
            <span className="pb-earned-n">{cents(earned)}</span> is yours.
          </p>
        </div>

        <div className="pb-group">
          <p className="pb-who">
            <span className="pb-n">{rest}</span> with no proof a person sent them
          </p>
          <p className="pb-say">
            Bots, crawlers and agents nobody vouched for. They got your page and nothing else, so they never earn or cost
            anything.
          </p>
        </div>
      </div>
    </figure>
  );
}

export default function Publishers() {
  return (
    <div className="pb">
      <PageHead
        title="You earn half of what brands pay."
        beat="Your readers see nothing new."
        lead="AI shopping agents read reviews for the people who sent them. Put one line in your page, and brands can pay to hand those agents an offer, marked as paid."
      />

      <Morning />

      <section className="pb-start" aria-labelledby="pb-start-title">
        <div className="wrap">
          <h2 className="page-sec-title" id="pb-start-title">
            Three things to do, once.
          </h2>
        </div>
        <ol className="wrap steps onb">
          <li className="pb-step">
            <h3>Add your page.</h3>
            <p>
              Sign in and give your site's address, the kinds of shopping you'll take offers for, and any topics you
              never want. Politics and elections are always off.
            </p>
          </li>
          <li className="pb-step">
            <h3>Prove it's yours.</h3>
            <p>
              Put the code we give you in one small file on your site. We fetch it and mark the page checked. A page that
              isn't checked never earns.
            </p>
            <code className="pb-code">/.well-known/eyeball-placement.txt</code>
          </li>
          <li className="pb-step">
            <h3>Add one line.</h3>
            <p>
              One line in your page's head tells agents where to ask for offers. People never see it.{" "}
              <a className="e-link is-plain" href="/developers">
                The line, in full
              </a>
            </p>
            <code className="pb-code">{`<link rel="eyeball-offers"\n  href="https://isokra.ai/.well-known/eyeball-offers.json"\n  data-placement="plc_…">`}</code>
          </li>
        </ol>
      </section>

      <Sec id="paid" title={`Paid every month, once you're past $${PAYOUT_FROM}.`}>
        <div className="pb-paid">
          <div className="pb-split" aria-hidden="true">
            <span>Your page, {Math.round(SHARE * 100)}%</span>
            <span>Eyeball, {Math.round((1 - SHARE) * 100)}%</span>
          </div>
          <div className="pb-notes">
            <p>
              Your page earns {Math.round(SHARE * 100)}% of everything brands pay for offers on it, unless we've agreed
              otherwise. The brand pays the same either way. A statement comes each month.
            </p>
            <p>
              We send payouts by hand for now, once you're past ${PAYOUT_FROM}. No publisher has been paid yet.{" "}
              <a className="e-link is-plain" href="/pricing">
                How brands pay
              </a>
            </p>
          </div>
        </div>
      </Sec>

      <Closing
        title="Add your first page."
        href="/pilot?interest=publisher"
        action="Start a pilot"
        note="No offers on news about elections or politics, ever."
      />
    </div>
  );
}
