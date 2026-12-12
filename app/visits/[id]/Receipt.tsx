"use client";
import { useEffect, useId, useRef, useState } from "react";
import { verify, type Signed } from "@/lib/eyeball/crypto";
import { useBench, type Check } from "./Bench";
import { SigGroups, Tokens } from "./Code";
import { Seal } from "./Seal";
import { pretty } from "./pretty";
import s from "./page.module.css";

type Print = { delay: number; dur: number; lines: number };

function clip(text: string, n = 38) {
  const t = text.trim().replace(/,$/, "");
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/** What you changed, in one line: the first line that differs from what was signed. */
function changeLine(now: string, was: string): string {
  try {
    JSON.parse(now);
  } catch {
    return "This is no longer a valid message, so no signature can match it.";
  }
  const a = was.split("\n");
  const b = now.split("\n");
  const i = a.findIndex((line, k) => line !== b[k]);
  if (i < 0) return b.length !== a.length ? "You added a line." : "You changed only the spacing, which is not signed.";
  return `You changed ${clip(a[i])} to ${clip(b[i] ?? "nothing")}.`;
}

const printStyle = (p: Print) => ({ ["--d" as string]: `${p.delay}ms`, ["--dur" as string]: `${p.dur}ms`, ["--steps" as string]: p.lines });

/**
 * One signed message, printed. Every change you make is checked against the real Ed25519 signature
 * here in your browser: the seal parts when the bytes no longer match, and closes when they do.
 */
export function Receipt({ id, signed, jwk, signer, title, line, print }: { id: string; signed: Signed<unknown>; jwk: JsonWebKey; signer: string; title: string; line: string; print: Print }) {
  const original = pretty(signed.payload);
  const [text, setText] = useState(original);
  const [check, setCheck] = useState<Check>("checking");
  const [stamp, setStamp] = useState({ key: 0, delay: 0 });
  const [scan, setScan] = useState(0);
  const { report, runAt } = useBench();
  const fieldId = useId();
  const last = useRef<Check>("checking");
  const run = useRef(runAt);
  useEffect(() => {
    run.current = runAt;
  }, [runAt]);

  useEffect(() => {
    let live = true;
    const t = window.setTimeout(async () => {
      let ok = false;
      try {
        ok = await verify({ payload: JSON.parse(text), kid: signed.kid, sig: signed.sig }, jwk);
      } catch {
        ok = false;
      }
      if (!live) return;
      const next: Check = ok ? "ok" : "broken";
      const was = last.current;
      last.current = next;
      if (was === "checking") {
        // The first check: draw the seal as the printer reaches the end of this receipt. Before the
        // roll starts printing, its animation waits (paused) with the full delay.
        const end = print.delay + print.dur;
        const wait = run.current === null ? end : Math.max(0, end - (performance.now() - run.current));
        setStamp({ key: 1, delay: wait });
      } else if (was === "broken" && ok) {
        setStamp((p) => ({ key: p.key + 1, delay: 0 }));
      }
      setCheck(next);
      report(id, next);
    }, 140);
    return () => { live = false; window.clearTimeout(t); };
  }, [text, signed, jwk, id, report, print.delay, print.dur]);

  const changed = text !== original;
  const edit = (v: string) => { setText(v); setScan((n) => n + 1); };

  return (
    <article className={`${s.slip} ${check === "broken" ? s.isBroken : ""}`} style={printStyle(print)}>
      <span className={s.head} aria-hidden="true" />
      <header className={s.slipHead}>
        <div>
          <h3 className={s.slipTitle}>{title}</h3>
          <p>{line}</p>
        </div>
        <span className={s.sealCell}>
          {stamp.key > 0 && check !== "checking" ? (
            <Seal key={stamp.key} state={check === "ok" ? "ok" : "broken"} signer={signer} size={60} delay={stamp.delay} />
          ) : (
            <Seal state="plain" size={60} className={s.sealWait} />
          )}
        </span>
      </header>
      <label htmlFor={fieldId} className="sr-only">The receipt {signer} signed. Change any word to test the signature.</label>
      <div className={s.sheet}>
        {scan > 0 && <span key={scan} className={s.scan} aria-hidden="true" />}
        <pre className={`code ${s.ink}`} aria-hidden="true">
          <Tokens text={text} />
          {"\u200b"}
        </pre>
        <textarea
          id={fieldId}
          className={`code ${s.edit}`}
          value={text}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => edit(e.target.value)}
        />
      </div>
      <dl className={s.sigline}>
        <div>
          <dt>Signed by</dt>
          <dd className="mono">{signed.kid}</dd>
        </div>
        <div>
          <dt>Signature</dt>
          <dd><SigGroups sig={signed.sig} /></dd>
        </div>
      </dl>
      <div className={s.verdict} aria-live="polite">
        <p className={check === "ok" ? "seen" : check === "broken" ? s.bad : s.wait}>
          {check === "checking"
            ? "Checking the signature."
            : check === "ok"
              ? "The signature still matches."
              : "The signature no longer matches this receipt."}
        </p>
        {changed && check === "broken" && <p className={s.what}>{changeLine(text, original)}</p>}
        {changed && (
          <button type="button" className="btn quiet" onClick={() => edit(original)}>
            Put it back
          </button>
        )}
      </div>
    </article>
  );
}

/** A message that came with no signature: printed, with nothing to check. */
export function Unsigned({ text, title, line, print }: { text: string; title: string; line: string; print: Print }) {
  return (
    <article className={`${s.slip} ${s.unsigned}`} style={printStyle(print)}>
      <span className={s.head} aria-hidden="true" />
      <header className={s.slipHead}>
        <div>
          <h3 className={s.slipTitle}>{title}</h3>
          <p>{line}</p>
        </div>
      </header>
      <div className={s.sheet}>
        <pre className={`code ${s.ink} ${s.inkStatic}`}>
          <Tokens text={text} />
        </pre>
      </div>
      <div className={s.verdict}>
        <p className={s.bad}>No signature.</p>
      </div>
    </article>
  );
}
