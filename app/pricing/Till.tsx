"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Odometer } from "@/components/Odometer";
import { Ticket, STATE_WORDS } from "@/components/Ticket";
import type { State } from "@/lib/eyeball/sim";
import { Coins } from "./Coins";
import s from "./page.module.css";

export type TillVisit = {
  id: string;
  state: State;
  clock: string;
  agent: string;
  maker: string;
  errand: string;
  says: string;
  earned: number;
  charges: { brand: string; item: string; amount: number }[];
  sale: { item: string; price: number } | null;
};

/** Cents, to the hundredth of a cent when the split leaves a fraction. */
function money(d: number) {
  if (d >= 1) return `$${d.toFixed(2)}`;
  const c = Math.round(d * 10000) / 100;
  return `${Number.isInteger(c) ? c : c.toFixed(c * 10 === Math.round(c * 10) ? 1 : 2)}¢`;
}

export function Till({ byState, order, fee }: { byState: Record<State, TillVisit[]>; order: State[]; fee: number }) {
  const [state, setState] = useState<State>(order[0]);
  const [nth, setNth] = useState(0);
  const list = byState[state];
  const v = list[nth % list.length];
  const [settledId, setSettledId] = useState(v.id);
  const settled = settledId === v.id;

  // Each new ticket arrives whole, then settles: the payment splits between you and Eyeball.
  useEffect(() => {
    const t = window.setTimeout(() => setSettledId(v.id), 450);
    return () => window.clearTimeout(t);
  }, [v.id]);

  const [replay, setReplay] = useState(0);
  const [landed, setLanded] = useState({ you: 0, eye: 0 });
  const onLand = useCallback((you: number, eye: number) => setLanded({ you, eye }), []);

  const pick = (st: State) => { setState(st); setNth(0); };
  const cut = Math.round(v.earned * fee * 1e5) / 1e5;
  const keep = Math.round((v.earned - cut) * 1e5) / 1e5;
  const paid = v.earned > 0;
  const cents = Math.round(v.earned * 100);

  return (
    <div className={`wrap chapter ${s.till}`}>
      <div className={s.side}>
      <h2 className="sub">Pick a visit from today.</h2>
      <p className={`small ${s.hint}`}>Its money drops through the till and splits.</p>
      <div className={s.pick} role="radiogroup" aria-label="Pick a visit from today">
        {order.map((st) => (
          <button
            key={st}
            type="button"
            role="radio"
            aria-checked={st === state}
            className={st === state ? s.picked : undefined}
            onClick={() => pick(st)}
            onKeyDown={(e) => {
              const i = order.indexOf(st);
              const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? order[(i + 1) % order.length] : e.key === "ArrowLeft" || e.key === "ArrowUp" ? order[(i + order.length - 1) % order.length] : null;
              if (to) { e.preventDefault(); pick(to); (e.currentTarget.parentElement?.children[order.indexOf(to)] as HTMLElement)?.focus(); }
            }}
            tabIndex={st === state ? 0 : -1}
          >
            <Ticket state={st} size={18} />
            <span className={s.pickWords}>{STATE_WORDS[st]}</span>
            <b className={`num ${st === "dropped" || st === "turned" ? "" : "paid"}`}>{byState[st].length}</b>
          </button>
        ))}
      </div>
      </div>

      <div className={s.slip}>
        <div className={s.who} aria-live="polite">
          <Ticket state={v.state} size={36} className={settled ? s.punched : s.arriving} />
          <div>
            <p className={s.agent}>{v.agent} <span>at {v.clock}</span></p>
            {v.state !== "turned" && <p className={s.errand}>{v.maker}, shopping for {v.errand}.</p>}
            <p className={s.says}>&ldquo;{v.says}&rdquo;</p>
          </div>
        </div>

        <div className={s.money}>
          {paid ? (
            <ul className={s.payers}>
              {v.state === "toll" ? (
                <li><span>{v.agent} paid the toll</span><b className="paid num">{money(v.earned)}</b></li>
              ) : (
                v.charges.map((c) => (
                  <li key={c.item}><span>{c.brand} paid to have its {c.item} shown</span><b className="paid num">{money(c.amount)}</b></li>
                ))
              )}
            </ul>
          ) : (
            <p className={s.free}>
              {v.state === "turned"
                ? "Nothing changed hands. Turned-away bots cost you nothing."
                : "Nothing sponsored fit, so nothing changed hands. No fee on a visit that pays nothing."}
            </p>
          )}

          <div className={`${s.stage} ${paid ? "" : s.idle}`}>
            <Coins cents={cents} fee={fee} run={`${v.id}-${replay}`} onLand={onLand} />
          </div>
          <dl className={s.trays} aria-live="polite">
            <div>
              <dt>You keep</dt>
              <dd className="paid num"><Odometer value={money(landed.you / 100)} label={money(keep)} /></dd>
            </div>
            <div>
              <dt>Eyeball takes</dt>
              <dd className="num"><Odometer value={money(landed.eye / 100)} label={money(cut)} /></dd>
            </div>
          </dl>

          {v.sale && (
            <p className={s.sale}>
              The person bought the {v.sale.item} for <span className="paid">${v.sale.price}</span>. The sale is all yours. Eyeball takes nothing from it.
            </p>
          )}

          <div className={s.acts}>
            {paid && (
              <button type="button" className="btn" onClick={() => setReplay((n) => n + 1)}>
                Drop the coins again
              </button>
            )}
            {list.length > 1 && (
              <button type="button" className="btn quiet" onClick={() => setNth((n) => n + 1)}>
                Another ticket like this
              </button>
            )}
            <Link className="link" href={`/visits/${v.id}`}>Read its receipt</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
