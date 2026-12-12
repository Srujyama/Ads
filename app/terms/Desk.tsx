"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Odometer } from "@/components/Odometer";
import { simulateDay, summarise, today, VISITS_PER_DAY, type State, type Visit } from "@/lib/eyeball/sim";
import { AGENTS, CATALOGUE, TERMS_DEFAULT, agent, productName, type Terms } from "@/lib/eyeball/world";
import type { Kind } from "@/components/street/art";
import { dollars, toTally } from "@/lib/eyeball/view";
import { Lever, Rail, Slots, type Mark } from "./Controls";
import { Stacks, type StackVisit } from "./Stacks";
import s from "./page.module.css";

const cents = (c: number) => `${c}¢`;
const toC = (d: number) => Math.round(d * 100);
const PAYS: State[] = ["bought", "carried", "toll"];

type Change = { key: string; text: string; ids: string[] };

/** What changed between today's day and the day at these terms, in words, most specific first. */
function describe(base: Visit[], day: Visit[], terms: Terms): Change[] {
  const out: Change[] = [];
  const moved = day.filter((v, i) => v.state !== base[i].state || v.paidBy !== base[i].paidBy);

  // Agents that pay a toll: they leave, or switch to carrying, once the toll passes their limit.
  for (const a of AGENTS.filter((x) => x.signed && x.mode === "toll")) {
    if (toC(terms.toll) <= toC(a.maxToll)) continue;
    const mine = day.filter((v) => v.agentId === a.id);
    const ids = mine.map((v) => v.id);
    if (a.overLimit === "leave") {
      out.push({ key: a.id, ids, text: `${a.name} leaves at ${cents(toC(terms.toll))}. Its limit is ${cents(toC(a.maxToll))}, so its ${mine.length} visits go elsewhere.` });
    } else {
      const still = mine.filter((v) => PAYS.includes(v.state)).length;
      out.push({ key: a.id, ids, text: `${a.name} won't pay ${cents(toC(terms.toll))}, so it carries your listings instead. ${still} of its ${mine.length} visits still pay their way.` });
    }
  }

  // Listings that leave or join the sponsored slots because of the floor.
  const floor = toC(terms.floor);
  const base0 = toC(TERMS_DEFAULT.floor);
  const priced = CATALOGUE.filter((p) => p.bid !== undefined);
  const out_ = priced.filter((p) => toC(p.bid!) >= base0 && toC(p.bid!) < floor);
  const in_ = priced.filter((p) => toC(p.bid!) < base0 && toC(p.bid!) >= floor);
  const named = (ps: typeof priced) => ps.map((p) => `${productName(p)} (${cents(toC(p.bid!))})`).join(", ");
  const touching = (ps: typeof priced) =>
    day.filter((v, i) => v.shown.join() !== base[i].shown.join() && ps.some((p) => base[i].shown.includes(p.id) || v.shown.includes(p.id))).map((v) => v.id);
  if (out_.length) out.push({ key: "floor-out", ids: touching(out_), text: `${out_.length === 1 ? "One listing bids" : `${out_.length} listings bid`} under your ${cents(floor)} floor and drop out: ${named(out_)}.` });
  if (in_.length) out.push({ key: "floor-in", ids: touching(in_), text: `Your ${cents(floor)} floor lets in ${named(in_)}.` });

  // Visits of the carrying agents that changed how they ended.
  const carriers = moved.filter((v) => agent(v.agentId).mode === "carry");
  const lost = carriers.filter((v) => PAYS.includes(base[v.n - 1].state) && !PAYS.includes(v.state));
  const gained = carriers.filter((v) => !PAYS.includes(base[v.n - 1].state) && PAYS.includes(v.state));
  if (terms.fill === "bid") {
    out.push({ key: "bid", ids: lost.map((v) => v.id), text: "By bid alone, agents leave out listings that break their person's limits, and nobody pays for those." });
  }
  if (lost.length) out.push({ key: "lost", ids: lost.map((v) => v.id), text: `${lost.length} ${lost.length === 1 ? "visit that carried a listing now finds" : "visits that carried a listing now find"} nothing sponsored that fits.` });
  if (gained.length) out.push({ key: "gained", ids: gained.map((v) => v.id), text: `${gained.length} more ${gained.length === 1 ? "visit carries" : "visits carry"} a listing to a person.` });

  const a = summarise(base);
  const b = summarise(day);
  if (b.listingsShown !== a.listingsShown) {
    const d = b.listingsShown - a.listingsShown;
    out.push({ key: "shown", ids: day.filter((v, i) => v.shown.length !== base[i].shown.length).map((v) => v.id), text: `Agents show ${b.listingsShown} sponsored listings, ${Math.abs(d)} ${d > 0 ? "more" : "fewer"} than today.` });
  }
  if (b.bought !== a.bought) {
    const d = b.bought - a.bought;
    out.push({ key: "bought", ids: day.filter((v, i) => (v.state === "bought") !== (base[i].state === "bought")).map((v) => v.id), text: `${Math.abs(d)} ${d > 0 ? "more" : "fewer"} ${Math.abs(d) === 1 ? "person buys" : "people buy"} a sponsored listing.` });
  }
  if (toC(b.kept) !== toC(a.kept)) {
    const d = b.kept - a.kept;
    out.push({ key: "kept", ids: day.filter((v, i) => toC(v.earned) !== toC(base[i].earned)).map((v) => v.id), text: `You keep ${dollars(b.kept)}, ${dollars(Math.abs(d))} ${d > 0 ? "more" : "less"} than today's ${dollars(a.kept)}.` });
  }
  return out;
}

export function Desk() {
  const base = today();
  const [toll, setToll] = useState(toC(TERMS_DEFAULT.toll));
  const [floor, setFloor] = useState(toC(TERMS_DEFAULT.floor));
  const [slots, setSlots] = useState(TERMS_DEFAULT.maxSponsored);
  const [fill, setFill] = useState<Terms["fill"]>(TERMS_DEFAULT.fill);
  const [hl, setHl] = useState<string | null>(null);
  const [away, setAway] = useState(false);
  const h1 = useRef<HTMLHeadingElement>(null);
  const desk = useRef<HTMLElement>(null);

  // On a phone the headline scrolls away while you move the controls; a short copy stays in view.
  useEffect(() => {
    const head = h1.current;
    const sec = desk.current;
    if (!head || !sec) return;
    const seen = { head: true, sec: false };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen[e.target === head ? "head" : "sec"] = e.isIntersecting;
      setAway(!seen.head && seen.sec);
    }, { rootMargin: "-60px 0px 0px 0px" });
    io.observe(head);
    io.observe(sec);
    return () => io.disconnect();
  }, []);

  const terms: Terms = useMemo(() => ({ toll: toll / 100, floor: floor / 100, maxSponsored: slots, fill }), [toll, floor, slots, fill]);
  const day = useMemo(() => simulateDay(terms), [terms]);
  const sum = summarise(day);
  const changes = useMemo(() => describe(base, day, terms), [base, day, terms]);
  const changedCount = day.filter((v, i) => v.state !== base[i].state).length;
  const stackVisits: StackVisit[] = useMemo(
    () => day.map((v, i) => ({ id: v.id, state: v.state, label: toTally(v).label, changed: v.state !== base[i].state })),
    [day, base],
  );
  const lit = useMemo(() => (hl ? new Set(changes.find((c) => c.key === hl)?.ids ?? []) : null), [hl, changes]);

  const isToday = toll === toC(TERMS_DEFAULT.toll) && floor === toC(TERMS_DEFAULT.floor) && slots === TERMS_DEFAULT.maxSponsored && fill === TERMS_DEFAULT.fill;
  const reset = () => {
    setToll(toC(TERMS_DEFAULT.toll)); setFloor(toC(TERMS_DEFAULT.floor)); setSlots(TERMS_DEFAULT.maxSponsored); setFill(TERMS_DEFAULT.fill); setHl(null);
  };

  // The first step on today's terms: the lowest toll that makes a toll-paying agent change its mind.
  const tollers = AGENTS.filter((a) => a.signed && a.mode === "toll").sort((x, y) => x.maxToll - y.maxToll);
  const first = tollers[0];

  // On the toll rail: each toll-paying agent's limit. Past it, the agent carries listings or leaves.
  const tollMarks: Mark[] = tollers.map((a) => ({
    at: toC(a.maxToll),
    text: `${a.name} ${cents(toC(a.maxToll))}`,
    kind: a.id as Kind,
    off: toll > toC(a.maxToll),
    title: `${a.name} pays up to ${cents(toC(a.maxToll))}`,
  }));
  // Under the floor rail: every listing's bid. Under the floor, a listing falls off.
  const floorMarks: Mark[] = CATALOGUE.filter((p) => p.bid !== undefined).map((p) => ({
    at: toC(p.bid!),
    off: toC(p.bid!) < floor,
    title: `${productName(p)} bids ${cents(toC(p.bid!))}`,
  }));

  return (
    <>
      <div className="wrap">
        <header className={`pagehead ${s.head}`}>
          <h1 ref={h1} className="display" aria-live="polite">
            At these terms, <span className="paid num"><Odometer value={String(sum.paid)} /> of {sum.visits} pay their way.</span>
            <span className="beat">
              You keep <span className="paid num"><Odometer value={dollars(sum.kept)} /></span>.
            </span>
          </h1>
          <p className="lead">The same made-up day at Halden Goods: the same {VISITS_PER_DAY} agents, the same errands. Only your terms change.</p>
        </header>
      </div>
      <section ref={desk} className={s.desk}>
        <div className={`wrap ${s.grid}`}>
          <form className={s.controls} onSubmit={(e) => e.preventDefault()} aria-label="Your terms">
            <Rail id="toll" kind="toll" label="Toll for an agent that carries nothing" value={toll} min={0} max={60} onChange={setToll} show={cents(toll)} marks={tollMarks} unit={cents} />
            <Rail id="floor" kind="floor" label="Lowest price a sponsored listing sells for" value={floor} min={10} max={80} onChange={setFloor} show={cents(floor)} marks={floorMarks} unit={cents} />
            <Slots value={slots} onChange={setSlots} />
            <Lever value={fill} onChange={setFill} />
            <div className={s.resetCell}>
              <button type="button" className="btn quiet" onClick={reset} disabled={isToday}>
                Reset to today&rsquo;s terms
              </button>
            </div>
          </form>

          <div className={s.stacksArea}>
            <Stacks visits={stackVisits} lit={lit} />
          </div>

          <div className={s.rest}>
            <div className={s.changes} aria-live="polite">
              {isToday ? (
                <p className={s.first}>
                  These are today&rsquo;s terms. Slide the toll past {cents(toC(first.maxToll))} and {first.name} carries your listings instead of paying.
                </p>
              ) : (
                <>
                  <h2 className="sub">
                    {changedCount === 0
                      ? "Every visit ends the way it did today."
                      : `${changedCount} ${changedCount === 1 ? "visit ends" : "visits end"} differently from today.`}
                  </h2>
                  <ul>
                    {changes.map((c) => (
                      <li
                        key={c.key}
                        tabIndex={c.ids.length ? 0 : undefined}
                        onMouseEnter={() => c.ids.length && setHl(c.key)}
                        onMouseLeave={() => setHl(null)}
                        onFocus={() => c.ids.length && setHl(c.key)}
                        onBlur={() => setHl(null)}
                        className={hl === c.key ? s.lit : undefined}
                      >
                        {c.text}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <dl className="facts">
              <div><dt>Your advertisers paid</dt><dd className="paid num"><Odometer value={dollars(sum.fromListings)} /></dd></div>
              <div><dt>Tolls paid</dt><dd className="paid num"><Odometer value={dollars(sum.fromTolls)} /></dd></div>
              <div><dt>You keep</dt><dd className="paid num"><Odometer value={dollars(sum.kept)} /></dd></div>
            </dl>
            <p className={s.next}>
              <Link className="link" href="/pricing">How Eyeball&rsquo;s share is worked out</Link>
            </p>
          </div>
        </div>
        <div className={`${s.readout} ${away ? s.away : ""}`} aria-hidden="true">
          <p className="wrap">
            <b className="paid num"><Odometer value={String(sum.paid)} /> of {sum.visits}</b> pay their way. You keep <b className="paid num"><Odometer value={dollars(sum.kept)} /></b>.
          </p>
        </div>
      </section>
    </>
  );
}
