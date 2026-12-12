"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Odometer } from "@/components/Odometer";
import { LOOK, type Kind } from "@/components/street/art";
import type { Terms } from "@/lib/eyeball/world";
import s from "./page.module.css";

/** A point on a rail: an agent's limit (with its mark and name) or a listing's bid (a plain tick). */
export type Mark = { at: number; text?: string; kind?: Kind; off: boolean; title: string };

/** The mark an agent carries, drawn the way the street draws it: a small solid shape in its hue. */
function AgentMark({ kind }: { kind: Kind }) {
  const L = LOOK[kind];
  const c = `rgb(${L.hue})`;
  const m = L.mark;
  return (
    <svg className={s.glyph} width="10" height="10" viewBox="-5 -5 10 10" aria-hidden="true">
      {m === "circle" && <circle r="3.6" fill={c} />}
      {m === "ring" && <><circle r="3.6" fill="none" stroke={c} strokeWidth="1.2" /><circle r="1.3" fill={c} /></>}
      {m === "triangle" && <path d="M0 -4L4 3.2H-4Z" fill={c} />}
      {m === "square" && <rect x="-3.4" y="-3.4" width="6.8" height="6.8" fill={c} />}
      {m === "diamond" && <path d="M0 -4.6L4 0L0 4.6L-4 0Z" fill={c} />}
      {m === "cross" && <path d="M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5" stroke={c} strokeWidth="1.4" />}
    </svg>
  );
}

/**
 * A rail read like an instrument: a hairline track with a scale under it, the points that matter
 * above it, and a cursor that follows the value. The native range input lies over the rail, so
 * pointer, touch and keyboard all work as usual; what you see is drawn underneath and follows it.
 */
export function Rail({
  id, label, value, min, max, onChange, show, marks, kind, unit,
}: {
  id: string; label: string; value: number; min: number; max: number; onChange: (n: number) => void;
  show: string; marks: Mark[]; kind: "toll" | "floor"; unit: (n: number) => string;
}) {
  const [held, setHeld] = useState(false);
  const pct = (n: number) => (n - min) / (max - min);
  const ticks: { at: number; major: boolean; label?: string }[] = [];
  for (let n = Math.ceil(min / 5) * 5; n <= max; n += 5) {
    const major = n % 10 === 0;
    ticks.push({ at: n, major, label: n === min || n === max || n % 20 === 0 ? unit(n) : undefined });
  }
  if (min % 5 !== 0) ticks.unshift({ at: min, major: true, label: unit(min) });
  return (
    <div className={s.control}>
      <div className={s.ctrlHead}>
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className={`${s.big} num ${kind === "toll" ? "paid" : ""}`}><Odometer value={show} /></output>
      </div>
      <div className={`${s.rail} ${s[kind]} ${held ? s.held : ""}`} style={{ "--p": pct(value) } as CSSProperties}>
        <span className={s.track} aria-hidden="true"><span className={s.run} /></span>
        {ticks.map((t) => (
          <span key={t.at} className={`${s.tick} ${t.major ? s.major : ""} ${t.at === min ? s.first : ""} ${t.at === max ? s.last : ""}`} style={{ "--at": pct(t.at) } as CSSProperties} aria-hidden="true">
            {t.label && <span className={s.tickText}>{t.label}</span>}
          </span>
        ))}
        {marks.map((m) => (
          <span key={m.title} className={`${s.mark} ${m.off ? s.off : ""}`} style={{ "--at": pct(m.at) } as CSSProperties} title={m.title} aria-hidden="true">
            {m.text && (
              <span className={s.markText}>
                {m.kind && <AgentMark kind={m.kind} />}
                <span className={s.markWords}>{m.text}</span>
              </span>
            )}
          </span>
        ))}
        <span className={s.cursor} aria-hidden="true" />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-valuetext={show}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerDown={() => setHeld(true)}
          onPointerUp={() => setHeld(false)}
          onPointerCancel={() => setHeld(false)}
          onBlur={() => setHeld(false)}
        />
      </div>
    </div>
  );
}

/** Three slots, ruled side by side. Each open slot holds a sponsored listing; pick a slot to set how many. */
export function Slots({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const set = (n: number, focus?: HTMLElement | null) => { onChange(n); focus?.focus(); };
  return (
    <div className={s.control}>
      <div className={s.ctrlHead}>
        <span id="slots-label" className={s.lbl}>Sponsored slots per visit</span>
        <span className={`${s.big} num`} aria-hidden="true"><Odometer value={String(value)} /></span>
      </div>
      <div className={s.shelf} role="radiogroup" aria-labelledby="slots-label">
        {[1, 2, 3].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} ${n === 1 ? "slot" : "slots"}`}
            tabIndex={value === n ? 0 : -1}
            className={`${s.slot} ${n <= value ? s.filled : ""}`}
            onClick={() => set(n)}
            onKeyDown={(e) => {
              const go = e.key === "ArrowRight" || e.key === "ArrowUp" ? Math.min(3, value + 1) : e.key === "ArrowLeft" || e.key === "ArrowDown" ? Math.max(1, value - 1) : null;
              if (go !== null) { e.preventDefault(); set(go, e.currentTarget.parentElement?.children[go - 1] as HTMLElement); }
            }}
          >
            <span className={s.listing} aria-hidden="true"><i /><i /></span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** The fill switch: two ruled positions, one cursor that moves between them. */
export function Lever({ value, onChange, children }: { value: Terms["fill"]; onChange: (f: Terms["fill"]) => void; children?: ReactNode }) {
  return (
    <fieldset className={`${s.control} ${s.lever}`}>
      <legend className={s.lbl}>Fill sponsored slots</legend>
      <div className={`${s.throw} ${value === "bid" ? s.right : ""}`}>
        <span className={s.knob} aria-hidden="true" />
        <label className={value === "fit" ? s.on : undefined}>
          <input type="radio" name="fill" value="fit" checked={value === "fit"} onChange={() => onChange("fit")} />
          With listings that fit the errand
        </label>
        <label className={value === "bid" ? s.on : undefined}>
          <input type="radio" name="fill" value="bid" checked={value === "bid"} onChange={() => onChange("bid")} />
          By bid alone
        </label>
      </div>
      {children}
    </fieldset>
  );
}
