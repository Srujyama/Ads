"use client";
import Link from "next/link";
import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { Ticket } from "@/components/Ticket";
import type { State } from "@/lib/eyeball/sim";
import s from "./page.module.css";

export type Fact = { label: string; value: string; paid?: boolean; ticket?: State };

export type Stage = {
  id: "audit" | "shadow" | "live";
  /** First and last day of the stage, counted from 1. */
  from: number;
  to: number;
  when: string;
  name: string;
  title: string;
  /** The answer, then an optional quieter sentence. */
  give: [string, string?];
  get: [string, string?];
  said: Fact[];
  next: { href: string; label: string } | null;
};

const daysLong = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The pilot as one strip: a cell per day, dark while Eyeball runs beside your site, lit once it is on it. */
export function Days({ stages, days, liveStarts, saidAt }: { stages: Stage[]; days: number; liveStarts: number; saidAt: string }) {
  const [now, setNow] = useState<Stage["id"]>(stages[0].id);
  const at = stages.findIndex((st) => st.id === now);
  const st = stages[at];
  const stageOf = (d: number) => stages.find((x) => d >= x.from && d <= x.to) ?? stages[0];

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = stages.length - 1;
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (to < 0) return;
    e.preventDefault();
    setNow(stages[to].id);
    (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
  };

  const beside = liveStarts - 1;
  const picture = `${daysLong(days)}. ${stages.map((x) => `${x.name}: ${daysLong(x.to - x.from + 1)}`).join(". ")}. Your site changes on day ${liveStarts}.`;

  return (
    <div className="wrap">
      <div className={s.strip} style={{ "--days": days, "--from": st.from - 1, "--len": st.to - st.from + 1 } as CSSProperties}>
        <div role="img" aria-label={picture}>
          <div className={`${s.row} ${s.dims}`}>
            <span className={s.dim} style={{ gridColumn: `1 / span ${beside}` }}>Beside your site</span>
            <span className={`${s.dim} ${s.dimOn}`} style={{ gridColumn: `${liveStarts} / span ${days - beside}` }}>On your site</span>
          </div>
          <div className={`${s.row} ${s.cells}`}>
            {Array.from({ length: days }, (_, i) => {
              const d = i + 1;
              const of = stageOf(d);
              return (
                <span key={d} className={`${s.cell} ${s[of.id]} ${of.id === now ? s.lit : ""}`} onClick={() => setNow(of.id)}>
                  <i className="num">{d}</i>
                </span>
              );
            })}
          </div>
        </div>
        <div className={s.under} aria-hidden="true">
          <i className={s.bracket} />
          <div className={`${s.row} ${s.chain}`}>
            {stages.map((x) => (
              <span key={x.id} className={`num ${x.id === now ? s.chainOn : ""}`} style={{ gridColumn: `${x.from} / span ${x.to - x.from + 1}` }} onClick={() => setNow(x.id)}>
                {daysLong(x.to - x.from + 1)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className={`chapter ${s.stage}`}>
        <div className={s.side}>
          <h2 className="sub">Step through the {days} days.</h2>
          <p className={`small ${s.hint}`}>Each step shows what you give and what you get.</p>
          <div className={s.tabs} role="tablist" aria-label={`The ${days} days`}>
            {stages.map((x, i) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                id={`pilot-tab-${x.id}`}
                aria-selected={x.id === now}
                aria-controls="pilot-stage"
                tabIndex={x.id === now ? 0 : -1}
                onClick={() => setNow(x.id)}
                onKeyDown={(e) => onKey(e, i)}
              >
                <span className={s.tabName}>{x.name}</span>
                <b className="num">{x.when}</b>
              </button>
            ))}
          </div>
        </div>

        <div className={s.panel} role="tabpanel" id="pilot-stage" aria-labelledby={`pilot-tab-${st.id}`} tabIndex={0}>
          <div key={st.id} className={s.shown}>
            <h3 className={s.title}>{st.title}</h3>
            <dl className={s.trade}>
              <div>
                <dt>You give</dt>
                <dd>{st.give[0]}{st.give[1] && <span>{st.give[1]}</span>}</dd>
              </div>
              <div>
                <dt>You get</dt>
                <dd>{st.get[0]}{st.get[1] && <span>{st.get[1]}</span>}</dd>
              </div>
            </dl>
            <p className={s.saidAt}>{saidAt}</p>
            <dl className={`facts ${s.said}`}>
              {st.said.map((f) => (
                <div key={f.label}>
                  <dt>{f.ticket && <Ticket state={f.ticket} size={13} />}<span>{f.label}</span></dt>
                  <dd className={`num ${f.paid ? "paid" : ""}`}>{f.value}</dd>
                </div>
              ))}
            </dl>
            {st.next && (
              <p className={s.next}><Link className="link" href={st.next.href}>{st.next.label}</Link></p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
