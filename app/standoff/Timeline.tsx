"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Odometer } from "@/components/Odometer";
import { RECORD, WAYS_OUT, type Mark } from "./record";
import s from "./page.module.css";

const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** An ease-out as a pure curve of progress, so scrolling back plays it backward. No overshoot. */
const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 3;
const zeroed = (d: string) => d.replace(/\d/g, "0");
const month = (d: string) => d.split(" ")[0];
const rest = (d: string) => d.split(" ").slice(1).join("\u00a0");

/** Each day's door, its state in its shape, drawn in hairlines: barred, a sponsored slip, ajar, or thrown open. */
function DoorMark({ mark }: { mark: Mark }) {
  if (mark === "refused") {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <rect x="5.5" y="2.5" width="9" height="15" fill="none" stroke="currentColor" />
        <path d="M10 2.5v15" stroke="currentColor" opacity="0.5" />
        <path d="M2.5 10h15" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (mark === "ads") {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <rect x="3.5" y="5.5" width="13" height="9" fill="none" stroke="currentColor" />
        <path d="M3.5 5.5v9" stroke="currentColor" strokeWidth="2" />
        <path d="M7 8.5h5M7 11.5h7" stroke="currentColor" opacity="0.7" />
      </svg>
    );
  }
  if (mark === "opened") {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <rect x="7.5" y="2.5" width="9" height="15" fill="none" stroke="currentColor" />
        <path d="M7.5 2.5l-4 1.8v14.2l4-1" fill="none" stroke="currentColor" opacity="0.55" />
        <path d="M10 17.5l-2.5 0" stroke="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      <rect x="5.5" y="2.5" width="9" height="15" fill="none" stroke="currentColor" opacity="0.45" />
      <path d="M5.5 2.5l5 1.6v14.4l-5-1Z" fill="none" stroke="currentColor" />
    </svg>
  );
}

const MARKS: Mark[] = ["refused", "ads", "talks", "opened"];

/** The lens the record ends on: the street's eye, in hairlines, opening as you reach it. */
function Lens() {
  const spokes = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2;
    const r1 = 12.5 - (i % 3) * 0.8;
    return `M${(60 + Math.cos(a) * 6.5).toFixed(2)} ${(36 + Math.sin(a) * 6.5).toFixed(2)}L${(60 + Math.cos(a) * r1).toFixed(2)} ${(36 + Math.sin(a) * r1).toFixed(2)}`;
  }).join("");
  const almond = "M28 36C42 18 78 18 92 36C78 54 42 54 28 36Z";
  return (
    <svg className={s.eye} viewBox="0 0 120 72" aria-hidden="true">
      <circle cx="60" cy="36" r="34.5" className={s.housing} />
      <circle cx="60" cy="36" r="30.5" className={s.housing2} />
      <g className={s.lid}>
        <path d={almond} className={s.white} />
        <clipPath id="standoff-lens"><path d={almond} /></clipPath>
        <g clipPath="url(#standoff-lens)">
          <circle cx="60" cy="36" r="14" className={s.iris} />
          <path d={spokes} className={s.spokes} />
          <circle cx="60" cy="36" r="5.5" className={s.pupil} />
        </g>
        <path d={almond} className={s.rim} />
      </g>
    </svg>
  );
}

const MARK_WORDS: Record<Mark, string> = { refused: "A door shut.", ads: "Ads for agents.", talks: "Talks to open the door.", opened: "A court opened one." };

/**
 * The dated record as a line that draws itself down the page as you scroll. Each date lights as the
 * line reaches it, its digits roll in, and its news slides in beside the line. Then the three ways out
 * are struck through one by one, and the line ends at an eye that opens on the fair exchange.
 */
export function Timeline() {
  const list = useRef<HTMLOListElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const entries = useRef<(HTMLDivElement | null)[]>([]);
  const days = useRef<(HTMLLIElement | null)[]>([]);
  const ways = useRef<(HTMLLIElement | null)[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(RECORD.length);
  const [count, setCount] = useState(0);

  useLayoutEffect(() => {
    const ol = list.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const written = new WeakMap<HTMLElement, string>();
    const put = (el: HTMLElement, css: string) => {
      if (written.get(el) === css) return;
      written.set(el, css);
      el.style.cssText = css;
    };
    let boot = reduce ? 1 : 0;
    let bootStart = 0;
    let litNow = -1;
    let raf = 0;

    const apply = () => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const lr = ol.getBoundingClientRect();
      const reach = reduce ? lr.height : Math.max(0, (vh * 0.64 - lr.top) * (0.15 + 0.85 * boot));
      const k = clamp(reach / lr.height);
      put(fill.current!, `transform: scaleY(${k.toFixed(4)})`);
      put(head.current!, `transform: translate3d(0, ${(k * lr.height).toFixed(1)}px, 0); opacity: ${k > 0 && k < 1 ? 1 : 0}`);

      let n = 0;
      days.current.forEach((d) => {
        if (d && reach >= d.getBoundingClientRect().top - lr.top + 10) n++;
      });
      if (n !== litNow) { litNow = n; setLit(n); }

      const shift = Math.min(16, vw * 0.02);
      entries.current.forEach((el) => {
        if (!el) return;
        const rel = el.getBoundingClientRect().top - lr.top;
        const q = reduce ? 1 : clamp((reach - rel + 24) / 260);
        const e = easeOut(q);
        put(el, `transform: translate3d(${((1 - e) * shift).toFixed(1)}px, 0, 0); opacity: ${clamp(q * 1.8).toFixed(3)}`);
      });

      ways.current.forEach((el) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const q = reduce ? 1 : clamp((vh * 0.72 - r.top) / (vh * 0.22));
        put(el, `--strike: ${clamp(q * 1.6 - 0.6).toFixed(3)}; --in: ${easeOut(q * 1.4).toFixed(3)}`);
      });

      const er = end.current!.getBoundingClientRect();
      const o = reduce ? 1 : clamp((vh * 0.82 - er.top) / (vh * 0.3));
      put(end.current!, `--open: ${easeOut(o).toFixed(3)}; --lift: ${o.toFixed(3)}`);
    };

    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(apply); };
    const intro = (now: number) => {
      if (!bootStart) bootStart = now;
      const x = clamp((now - bootStart) / 1400);
      boot = 1 - (1 - x) ** 3;
      apply();
      if (x < 1) raf = requestAnimationFrame(intro);
    };
    apply();
    if (!reduce) {
      raf = requestAnimationFrame(intro);
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // the count of dates rolls up once, on arrival
  useEffect(() => {
    const id = window.setTimeout(() => setCount(RECORD.length), 250);
    return () => window.clearTimeout(id);
  }, []);

  let ei = 0;
  return (
    <>
      <section className="sec" aria-labelledby="record">
        <div className="wrap chapter">
          <div className={s.side}>
            <h2 id="record" className="head">
              <Odometer value={String(count)} label={String(RECORD.length)} /> dates, March to now.
            </h2>
            <p className={s.intro}>Each line is real news, with its source.</p>
            <ul className={s.key} aria-hidden="true">
              {MARKS.map((m) => (
                <li key={m} data-mark={m}><DoorMark mark={m} />{MARK_WORDS[m]}</li>
              ))}
            </ul>
          </div>
          <div className={s.track}>
          <div className={s.rail} aria-hidden="true">
            <div ref={fill} className={s.fill} />
            <div ref={head} className={s.headLamp} />
          </div>
          <ol ref={list} className={s.record} data-armed="1">
            {RECORD.map((d, di) => {
              const on = di < lit;
              return (
                <li key={d.iso} ref={(el) => { days.current[di] = el; }} className={`${s.day} ${on ? s.on : ""}`} data-mark={d.mark}>
                  <span className={s.node} aria-hidden="true"><DoorMark mark={d.mark} /></span>
                  <time className={s.date} dateTime={d.iso} data-e="">
                    <span className={s.month}>{month(d.date)}</span>{" "}
                    <Odometer value={on ? rest(d.date) : zeroed(rest(d.date))} label={rest(d.date)} />
                  </time>
                  <span className="sr-only">{MARK_WORDS[d.mark]}</span>
                  <div className={s.entries}>
                    {d.entries.map((e, i) => {
                      const idx = ei++;
                      return (
                        <div key={i} ref={(el) => { entries.current[idx] = el; }} className={s.entry} data-e="">
                          <p>{e.text}</p>
                          <p className={s.sources}>
                            {e.sources.map((src, j) => (
                              <span key={src.href + j}>
                                {j > 0 && <span aria-hidden="true"> · </span>}
                                <a className="link" href={src.href} rel="noopener noreferrer" target="_blank">{src.name}</a>
                              </span>
                            ))}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
          </div>
        </div>
      </section>

      <section className={`sec ${s.fairSec}`}>
        <div className="wrap chapter">
          <div className={s.side}>
            <h2 className="head">What a fair exchange looks like</h2>
            <p className={s.intro}>A store has three ways out of the standoff. Each one fails.</p>
          </div>
          <div>
          <ol className={s.ways}>
            {WAYS_OUT.map((w, i) => (
              <li key={w.way} ref={(el) => { ways.current[i] = el; }}>
                <p className={s.way}><span className={s.struck}>{w.way}</span></p>
                <p className={s.fails}>{w.fails}</p>
              </li>
            ))}
          </ol>
          <div ref={end} className={s.passage}>
            <Lens />
            <div className={s.passageText}>
              <p className={s.way}>Eyeball: carry the listings that fit, or pay.</p>
              <p>
                The agent comes in signed. It shows its person the labelled sponsored listings that fit
                what they asked for, or it pays a small toll.
              </p>
              <p>The store and the agent both sign a receipt for what happened. Neither can lie about it later.</p>
              <div className="acts">
                <Link className="btn" href="/terms">Set your own terms</Link>
                <Link className="link" href="/">See one day of it</Link>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>
    </>
  );
}
