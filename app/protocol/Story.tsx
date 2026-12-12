"use client";
import { useEffect, useRef, useState } from "react";
import type { Kind } from "@/components/street/art";
import type { Signed } from "@/lib/eyeball/crypto";
import { SigGroups, Tokens } from "../visits/[id]/Code";
import { Seal, type SealState } from "../visits/[id]/Seal";
import { Check, type Result } from "./Check";
import { Crowd, Figure, Letter, StoreFront } from "./Figures";
import s from "./page.module.css";

export type Side = "agent" | "store";
export type Chapter = {
  id: string;
  n: string;
  title: string;
  route: string;
  line: string;
  from: Side;
  to: Side | "all";
  text: string;
  signer?: string;
  signed?: Signed<unknown>;
  jwk?: JsonWebKey;
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));

/* Scroll is the clock: each message's state is a pure function of where it sits in the window.
   It is written, signed, sealed and sent by the time its top reaches the upper fifth of the screen. */
const BUILD = [0, 0.5];
const SIGN = [0.52, 0.7];
const STAMP = 0.72;
const SEND = [0.78, 0.96];

function Rail({ from, to, agent, kind, t, sealed }: { from: Side; to: Side | "all"; agent: string; kind: Kind; t: number; sealed: boolean }) {
  const ltr = from === "agent";
  const x = ltr ? t : 1 - t;
  return (
    <div className={s.rail} aria-hidden="true">
      <span className={s.end}>
        {to === "all" ? <Crowd size={40} /> : <Figure kind={kind} size={40} />}
        <span>{to === "all" ? "Every agent" : agent}</span>
      </span>
      <span className={`${s.wire} ${to === "all" ? s.wirePublished : ""}`}>
        <span className={s.trail} style={{ left: ltr ? 0 : `${x * 100}%`, right: ltr ? `${(1 - x) * 100}%` : 0, opacity: t > 0 ? 1 : 0 }} />
        <span className={s.env} style={{ left: `${x * 100}%`, opacity: t >= 1 ? 0.4 : 1 }}>
          <Letter sealed={sealed} />
        </span>
      </span>
      <span className={s.end}>
        <StoreFront size={40} />
        <span>Your store</span>
      </span>
    </div>
  );
}

function ChapterView({ c, p, agent, kind, refFn }: { c: Chapter; p: number; agent: string; kind: Kind; refFn: (el: HTMLElement | null) => void }) {
  const [result, setResult] = useState<Result>("idle");
  const [stampKey, setStampKey] = useState(0);
  const lines = c.text.split("\n");
  const built = Math.round(clamp((p - BUILD[0]) / (BUILD[1] - BUILD[0])) * lines.length);
  const sig = c.signed?.sig ?? "";
  const sigShown = Math.round(clamp((p - SIGN[0]) / (SIGN[1] - SIGN[0])) * sig.length);
  const stamped = !!c.signed && p >= STAMP;
  const t = clamp((p - (c.signed ? SEND[0] : 0.55)) / (SEND[1] - SEND[0]));
  const seal: SealState = result === "ok" ? "ok" : result === "bad" ? "broken" : "plain";
  const onResult = (r: Result) => {
    setResult(r);
    if (r === "ok") setStampKey((k) => k + 1);
  };

  return (
    <li ref={refFn} id={c.id} className={s.chapter}>
      <div className={`wrap chapter ${s.row}`}>
        <div className={s.text}>
          <p className={`${s.n} ${c.n ? "" : s.nSettle}`} aria-hidden="true">{c.n || "Then"}</p>
          <h2 className={s.title}>{c.title}</h2>
          <p className={s.line}>{c.line}</p>
          {c.signed && c.jwk ? (
            <Check signed={c.signed} jwk={c.jwk} onResult={onResult} />
          ) : (
            <p className={s.unsignedNote}>Published, not signed: anyone can read it at your address.</p>
          )}
        </div>
        <div className={s.bench}>
          <Rail from={c.from} to={c.to} agent={agent} kind={kind} t={t} sealed={stamped} />
          <div className={`${s.doc} ${result === "bad" ? s.docBad : ""}`}>
            <div className={s.docHead}>
              <p>{c.route}</p>
              <span className={s.sealCell}>
                {stamped && c.signer ? (
                  <Seal key={stampKey} state={seal} signer={c.signer} size={52} />
                ) : c.signer ? (
                  <Seal state="plain" size={52} className={s.sealWait} />
                ) : null}
              </span>
            </div>
            <pre className={`code ${s.sheet}`}>
              <span className="sr-only">{c.text}</span>
              {lines.map((l, i) => {
                // A hanging indent, so a long value that wraps stays under its own field.
                const body = l.trimStart();
                const indent = l.length - body.length;
                return (
                  <span key={i} className={`${s.ln} ${i < built ? s.on : s.off}`} style={{ paddingLeft: `${indent + 2}ch`, textIndent: "-2ch" }} aria-hidden="true">
                    {i < built ? <Tokens text={body} /> : body}
                  </span>
                );
              })}
            </pre>
            {c.signed && (
              <dl className={s.sigline}>
                <div>
                  <dt>Signed by</dt>
                  <dd className="mono">{c.signed.kid}</dd>
                </div>
                <div>
                  <dt>Signature</dt>
                  <dd><SigGroups sig={sig} shown={sigShown} /></dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

/** The five messages as one document: each is written, signed, sealed and sent as you scroll to it. */
export function Story({ chapters, agent, kind }: { chapters: Chapter[]; agent: string; kind: Kind }) {
  const els = useRef<(HTMLElement | null)[]>([]);
  const [ps, setPs] = useState<number[]>(() => chapters.map(() => 0));

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight;
      const next = els.current.map((el) => {
        if (!el || reduce.matches) return 1;
        const r = el.getBoundingClientRect();
        return clamp((vh * 0.9 - r.top) / (vh * 0.7));
      });
      setPs((prev) => (prev.every((v, i) => Math.abs(v - next[i]) < 0.002) ? prev : next));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(measure); };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    reduce.addEventListener("change", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      reduce.removeEventListener("change", on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <ol className={s.flow}>
      {chapters.map((c, i) => (
        <ChapterView key={c.id} c={c} p={ps[i]} agent={agent} kind={kind} refFn={(el) => { els.current[i] = el; }} />
      ))}
    </ol>
  );
}

/**
 * The whole exchange as one drawing: your store and the agent stand at either end, and the five
 * messages cross between them in order. Each line is a link to its message below.
 */
export function Sequence({ agent, kind, items }: { agent: string; kind: Kind; items: { id: string; n: string; title: string; from: Side; signed: boolean }[] }) {
  return (
    <nav className={s.seq} aria-label="The messages, in order">
      <div className={s.seqEnds} aria-hidden="true">
        <span className={s.seqEnd}><Figure kind={kind} size={48} /><span>{agent}</span></span>
        <span className={s.seqEnd}><StoreFront size={48} /><span>Your store</span></span>
      </div>
      <ol className={s.seqList}>
        {items.map((m, i) => (
          <li key={m.id}>
            <a href={`#${m.id}`} className={`${s.arrow} ${m.from === "agent" ? s.ltr : s.rtl} ${m.signed ? "" : s.dashed}`} style={{ animationDelay: `${0.25 + i * 0.14}s` }}>
              <span className={s.arrowLabel}>
                {m.n && <span className={s.arrowN}>{m.n}</span>}
                {m.title}
              </span>
              <span className={s.arrowLine} style={{ animationDelay: `${0.25 + i * 0.14}s` }} />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
