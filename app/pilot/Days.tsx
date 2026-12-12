"use client";
import { useState, type CSSProperties, type KeyboardEvent } from "react";

export type Stage = {
  id: "audit" | "shadow" | "live";
  /** First and last day of the step, counted from 1. */
  from: number;
  to: number;
  when: string;
  name: string;
  /** The step's heading: its days, then its name. */
  title: string;
  give: string;
  get: string;
  /** What moves and what doesn't in this step, said once. */
  note: string;
  /** What the step found at the made-up store: the sentence over the figures, then the figures. */
  saidAt: string;
  said: { value: string; label: string }[];
  after?: string;
  next?: { href: string; label: string };
};

const daysLong = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/**
 * The pilot as one strip, a cell per day, its state in its shape: the audit's day dashed (only your
 * logs are read), the shadow door's days outlined (Eyeball runs beside your site), the live door's
 * days solid (it is on your site). Pick a step, on the strip or in the list, and it shows what you
 * give, what you get, and what that step found at the made-up store.
 */
export function Days({ stages, days, liveStarts }: { stages: Stage[]; days: number; liveStarts: number }) {
  const [now, setNow] = useState<Stage["id"]>(stages[0].id);
  const st = stages.find((x) => x.id === now) ?? stages[0];
  const stageOf = (d: number) => stages.find((x) => d >= x.from && d <= x.to) ?? stages[0];
  const beside = liveStarts - 1;

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = stages.length - 1;
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? i === last ? 0 : i + 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? i === 0 ? last : i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : -1;
    if (to < 0) return;
    e.preventDefault();
    setNow(stages[to].id);
    (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
  };

  const picture = `${daysLong(days)}. ${stages.map((x) => `${x.name}: ${daysLong(x.to - x.from + 1)}`).join(". ")}. Nothing on your site changes until day ${liveStarts}.`;

  return (
    <section className="wrap pl-days" aria-label={`Your ${days} days, step by step`}>
      <div className="pl-strip" style={{ "--days": days, "--from": st.from - 1, "--len": st.to - st.from + 1 } as CSSProperties}>
        <div role="img" aria-label={picture}>
          <div className="pl-row pl-dims">
            <span className="pl-dim" style={{ gridColumn: `1 / span ${beside}` }}>
              Beside your site
            </span>
            <span className="pl-dim is-on" style={{ gridColumn: `${liveStarts} / span ${days - beside}` }}>
              On your site
            </span>
          </div>
          <div className="pl-row pl-cells">
            {Array.from({ length: days }, (_, i) => {
              const d = i + 1;
              const of = stageOf(d);
              return (
                <span key={d} className={`pl-cell is-${of.id}${of.id === now ? " is-now" : ""}`} onClick={() => setNow(of.id)}>
                  <i>{d}</i>
                </span>
              );
            })}
          </div>
        </div>
        <div className="pl-under" aria-hidden="true">
          <i className="pl-bracket" />
          <div className="pl-row pl-lengths">
            {stages.map((x) => (
              <span
                key={x.id}
                className={x.id === now ? "is-now" : undefined}
                style={{ gridColumn: `${x.from} / span ${x.to - x.from + 1}` }}
                onClick={() => setNow(x.id)}
              >
                {daysLong(x.to - x.from + 1)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="pl-step">
        <div className="pl-tabs" role="tablist" aria-label={`The ${days} days`}>
          {stages.map((x, i) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              id={`pl-tab-${x.id}`}
              aria-selected={x.id === now}
              aria-controls="pl-stage"
              tabIndex={x.id === now ? 0 : -1}
              onClick={() => setNow(x.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <i className={`pl-cell pl-tab-mark is-${x.id}`} aria-hidden="true" />
              <span className="pl-tab-name">{x.name}</span>
              <span className="pl-tab-when">{x.when}</span>
            </button>
          ))}
        </div>

        <div className="pl-panel" role="tabpanel" id="pl-stage" aria-labelledby={`pl-tab-${st.id}`} tabIndex={0}>
          <div key={st.id} className="pl-shown">
            <h2 className="pl-title">{st.title}</h2>
            <dl className="pl-trade">
              <div>
                <dt>You give</dt>
                <dd>{st.give}</dd>
              </div>
              <div>
                <dt>You get</dt>
                <dd>{st.get}</dd>
              </div>
            </dl>
            <p className="pl-note">{st.note}</p>
            <p className="pl-said-at">{st.saidAt}</p>
            <dl className="pl-said">
              {st.said.map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
            {st.after && <p className="pl-after">{st.after}</p>}
            {st.next && (
              <p className="pl-next">
                <a className="e-link is-plain" href={st.next.href}>
                  {st.next.label}
                </a>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
