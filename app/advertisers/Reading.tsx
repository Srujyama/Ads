"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Odometer } from "@/components/Odometer";
import { Ticket } from "@/components/Ticket";
import { FigureIcon } from "@/components/street/Figure";
import { clock, type State } from "@/lib/eyeball/sim";
import type { Product } from "@/lib/eyeball/world";
import type { Group, Met, Outcome } from "./read";
import s from "./page.module.css";

const MARK: Record<Outcome, State> = { bought: "bought", shown: "carried", left: "dropped", bot: "turned" };
const SAID: Record<Outcome, (m: Met) => string> = {
  bought: () => "Shown, and the person bought it.",
  shown: () => "Shown to the person.",
  left: (m) => `Left out: ${m.reason}.`,
  bot: (m) => `Left out: ${m.reason}.`,
};
const isShown = (m: Met | null) => !!m && (m.outcome === "shown" || m.outcome === "bought");

/** Your listing as the store's slate carries it: a printed card, each line ruled, the agent's check marked on the line it turned on. */
function Card({ p, at, dim }: { p: Product; at: Met | null; dim: boolean }) {
  const field = at?.field ?? null;
  const fit = isShown(at);
  const missing = field?.startsWith("feature:") ? field.slice(8) : null;
  const size = field === "size" ? /no size (\d+)/.exec(at!.reason)?.[1] : null;
  const state = (miss: boolean) => (miss ? s.miss : fit ? s.ok : "");
  return (
    <div className={`${s.card} ${dim ? s.cardDim : ""} ${field === "slot" ? s.cardOut : ""} ${fit ? s.cardFit : ""}`}>
      {at && <span key={at.id} className={s.scan} aria-hidden="true" />}
      <div className={s.cardTop}>
        <span className={s.cardLabel}>Sponsored, by {p.brand}</span>
        <span className={`${s.punch} ${fit ? s.punchOn : ""} ${at?.outcome === "bought" ? s.punchBought : ""}`} aria-hidden="true" />
      </div>
      <p className={s.cardName}>{p.brand} {p.name}</p>
      <dl className={s.spec}>
        <div className={state(field === "price")}>
          <dt>Price</dt>
          <dd><span className={s.val}>${p.price}</span></dd>
        </div>
        {p.sizes && (
          <div className={state(!!size)}>
            <dt>Sizes</dt>
            <dd>
              <span className={s.val}>{p.sizes.join(", ")}</span>
              {size && <span className={s.ghost}>no {size}</span>}
            </dd>
          </div>
        )}
        <div className={state(!!missing)}>
          <dt>It is</dt>
          <dd>
            {p.features.map((f, i) => (
              <span key={f} className={fit ? s.tick : undefined} style={{ "--i": i } as CSSProperties}>
                {f}
                {i < p.features.length - 1 ? ", " : ""}
              </span>
            ))}
            {missing && <span className={s.ghost}>not {missing}</span>}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function Reading({ groups, products, intro }: { groups: Group[]; products: Product[]; intro: string }) {
  const order = useMemo(() => groups.flatMap((g) => g.errands).sort((a, b) => a.minute - b.minute || a.id.localeCompare(b.id)), [groups]);
  const rank = useMemo(() => new Map(order.map((m, i) => [m.id, i])), [order]);
  const total = order.length;

  const [n, setN] = useState(0);
  const [at, setAt] = useState<Met | null>(null);
  const [playing, setPlaying] = useState(false);
  const [fast, setFast] = useState(false);
  const [still, setStill] = useState(false);
  const [hover, setHover] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const cardBox = useRef<HTMLDivElement>(null);
  const marks = useRef(new Map<string, HTMLAnchorElement>());
  const started = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(() => {
        setStill(true);
        setN(order.length);
        setAt(order[0] ?? null);
      });
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !started.current) {
          started.current = true;
          setPlaying(true);
        }
      },
      { threshold: 0.2 },
    );
    io.observe(root.current!);
    return () => io.disconnect();
  }, [order]);

  // The day plays one errand at a time, each held long enough to read.
  useEffect(() => {
    if (!playing || hover) return;
    if (n >= total) {
      queueMicrotask(() => setPlaying(false));
      return;
    }
    const prev = order[n - 1];
    const wait = n === 0 ? 350 : fast ? 260 : isShown(prev ?? null) ? 1900 : 1250;
    const t = setTimeout(() => {
      const next = order[n];
      setAt(next);
      setN(n + 1);
      // the errand's ticket leaves your card and lands in its row
      requestAnimationFrame(() => {
        const el = marks.current.get(next.id);
        const c = cardBox.current?.getBoundingClientRect();
        if (!el || !c) return;
        const r = el.getBoundingClientRect();
        const dx = c.left + c.width * 0.7 - r.left, dy = c.top + 40 - r.top;
        el.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) scale(1.6)`, opacity: 0 },
            { opacity: 1, offset: 0.25 },
            { transform: "none", opacity: 1 },
          ],
          { duration: fast ? 360 : 640, easing: "cubic-bezier(0.2, 0.7, 0.1, 1)" },
        );
      });
    }, wait);
    return () => clearTimeout(t);
  }, [playing, hover, n, total, fast, order]);

  const ended = n >= total;
  const shownSoFar = order.slice(0, n).filter((m) => isShown(m)).length;
  const reading = at;

  function replay() {
    setN(0);
    setAt(null);
    setPlaying(true);
  }
  function step(d: number) {
    const i = Math.max(0, Math.min(total - 1, (reading ? rank.get(reading.id)! : -1) + d));
    setAt(order[i]);
  }

  const bar = (where: string) => (
    <div className={`${s.clockBar} ${where}`}>
        <span className={s.clock}>
          <Odometer value={(reading ? clock(reading.minute) : "12:00 am").replace(" ", "\u00a0")} label={reading ? clock(reading.minute) : "Midnight"} />
        </span>
        <span className={s.so}>
          <span><b className={shownSoFar ? "paid" : undefined}><Odometer value={String(shownSoFar)} /></b> shown of <Odometer value={String(n)} /> errands</span>
        </span>
        <span className={s.ctl}>
          {still ? (
            <>
              <button className="btn quiet" type="button" onClick={() => step(-1)}>Earlier errand</button>
              <button className="btn quiet" type="button" onClick={() => step(1)}>Next errand</button>
            </>
          ) : ended ? (
            <button className="btn quiet" type="button" onClick={replay}>Play the day again</button>
          ) : (
            <>
              <button className="btn quiet" type="button" onClick={() => setPlaying((p) => !p)} aria-pressed={!playing}>{playing ? "Pause" : "Play"}</button>
              <button className="btn quiet" type="button" onClick={() => setFast((f) => !f)} aria-pressed={fast}>{fast ? "Slower" : "Faster"}</button>
              <button className={`btn quiet ${s.skip}`} type="button" onClick={() => { setN(total); setAt(order[total - 1]); setPlaying(false); }}>Skip to tonight</button>
            </>
          )}
        </span>
      </div>
  );

  return (
    <div className={`${s.work} ${fast && playing ? s.fast : ""}`} ref={root}>
      {/* your listing, being read */}
      <div className={s.listing}>
        <h2 className={`head ${s.colHead}`}>Your listing, as an agent reads it</h2>
        <p className={s.readerLine} aria-live="polite">
          {reading ? (
            <>
              <FigureIcon key={reading.agent} kind={reading.agent} height={56} className={s.reader} />
              <span key={reading.id} className={s.readerText}>{reading.line}</span>
            </>
          ) : (
            <span className={s.readerText}>{intro}</span>
          )}
        </p>
        <div ref={cardBox} className={`${s.cards} ${products.length > 1 ? s.cardsTwo : ""}`}>
          {products.map((p) => (
            <Card key={p.id} p={p} at={reading && reading.product === p.id ? reading : null} dim={!!reading && products.length > 1 && reading.product !== p.id} />
          ))}
        </div>
        <p className={`${s.verdict} ${reading ? (reading.outcome === "bought" ? s.vBought : isShown(reading) ? s.vShown : s.vLeft) : ""}`}>
          {reading ? (
            <>
              <span key={reading.id} className={s.verdictIn}>{SAID[reading.outcome](reading)}</span>{" "}
              <Link className="link" href={`/visits/${reading.id}`}>Read its receipt</Link>
            </>
          ) : (
            " "
          )}
        </p>
        {bar(s.barPhone)}
      </div>

      {/* every errand it met, arriving as the day plays */}
      <div className={s.met}>
        <h2 className={`head ${s.colHead}`}>Every errand it met today</h2>
        {bar(s.barDesk)}
        <div className={s.errands} onMouseLeave={() => setHover(false)}>
          {groups.map((g) => {
            const seen = g.errands.filter((m) => rank.get(m.id)! < n).length;
            return (
              <div key={g.key} className={`${s.group} ${seen ? "" : s.groupWait}`}>
                <h3 className={s.groupHead}>
                  <span className={`${s.count} ${g.outcome === "shown" ? "paid" : ""}`}><Odometer value={String(seen)} /></span>
                  <span>{g.title}</span>
                </h3>
                <ul className={s.marks}>
                  {g.errands.map((m) => {
                    const here = rank.get(m.id)! < n;
                    return (
                      <li key={m.id}>
                        <Link
                          href={`/visits/${m.id}`}
                          ref={(el) => {
                            if (el) marks.current.set(m.id, el);
                            else marks.current.delete(m.id);
                          }}
                          className={`${here ? "" : s.later} ${reading?.id === m.id ? s.isAt : ""}`}
                          aria-label={`${m.line} ${SAID[m.outcome](m)}`}
                          aria-hidden={here ? undefined : true}
                          tabIndex={here ? undefined : -1}
                          onMouseEnter={() => { if (here) { setHover(true); setAt(m); } }}
                          onFocus={() => { if (here) setAt(m); }}
                        >
                          <Ticket state={MARK[m.outcome]} size={22} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
