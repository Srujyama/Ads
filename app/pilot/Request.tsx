"use client";
import { useRef, useState, type FormEvent } from "react";
import s from "./page.module.css";

export type Start = { id: string; name: string; when: string; line: string };

type Part = string | { fill: string } | { blank: string };
type Line = { key: string; parts: Part[]; lead?: boolean; unwritten?: boolean };

/** The request, sentence by sentence. A line that waits on an empty field is drawn but not sent. */
function write(v: { store: string; seller: string; visits: string; start: Start }, days: number, fee: number): Line[] {
  const visits = v.visits ? Number(v.visits).toLocaleString("en-US") : "";
  return [
    { key: "who", lead: true, parts: ["We are ", v.store ? { fill: v.store } : { blank: "your store" }, `. We would like to run Eyeball beside our store for ${days} days.`] },
    { key: "start", parts: [v.start.line] },
    { key: "seller", unwritten: !v.seller, parts: ["Our sponsored listings are sold today by ", v.seller ? { fill: v.seller } : { blank: "who sells them" }, "."] },
    { key: "visits", parts: visits ? ["We see about ", { fill: visits }, " agent visits a day."] : ["We do not know yet how many agent visits we get a day."] },
    { key: "terms", parts: [`We understand it costs nothing for the ${days} days, and after that ${fee}¢ of every dollar agents bring us. It stops any day we say.`] },
  ];
}

function plain(lines: Line[]) {
  return lines
    .filter((l) => !l.unwritten)
    .map((l) => l.parts.map((p) => (typeof p === "string" ? p : "fill" in p ? p.fill : "")).join(""))
    .join("\n\n");
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard permission, or not a secure page: fall back to a selection the browser can copy.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

type Sent = { kind: "copied" | "failed"; text: string } | null;

export function Request({ starts, days, fee, email, examples }: {
  starts: Start[];
  days: number;
  fee: number;
  /** Where a request goes, when the site has an address to send it to. */
  email: string | null;
  examples: { store: string; seller: string; visits: string };
}) {
  const [store, setStore] = useState("");
  const [seller, setSeller] = useState("");
  const [visits, setVisits] = useState("");
  const [startId, setStartId] = useState(starts[0].id);
  const [asked, setAsked] = useState(false);
  const [sent, setSent] = useState<Sent>(null);
  const storeRef = useRef<HTMLInputElement>(null);

  const start = starts.find((x) => x.id === startId) ?? starts[0];
  const lines = write({ store: store.trim(), seller: seller.trim(), visits, start }, days, fee);
  const text = plain(lines);
  const needsStore = asked && !store.trim();
  const state = sent && sent.text === text ? sent.kind : null;

  /** Nothing goes out without a store's name on it. */
  const ready = () => {
    if (store.trim()) return true;
    setAsked(true);
    storeRef.current?.focus();
    return false;
  };
  const doCopy = async () => {
    if (!ready()) return;
    setSent({ kind: (await copy(text)) ? "copied" : "failed", text });
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email) { void doCopy(); return; }
    if (!ready()) return;
    window.location.assign(`mailto:${email}?subject=${encodeURIComponent(`A pilot of Eyeball for ${store.trim()}`)}&body=${encodeURIComponent(text)}`);
  };

  return (
    <div className={`wrap split ${s.ask}`}>
      <form id="pilot-request" className={s.form} onSubmit={onSubmit} noValidate>
        <h2 className="head">Ask for a pilot</h2>
        <div className="field">
          <label htmlFor="pilot-store">Your store</label>
          <input
            ref={storeRef}
            id="pilot-store"
            className="input"
            name="store"
            autoComplete="organization"
            placeholder={examples.store}
            value={store}
            onChange={(e) => setStore(e.target.value)}
            aria-invalid={needsStore || undefined}
            aria-describedby={needsStore ? "pilot-store-need" : undefined}
          />
          {needsStore && <p id="pilot-store-need" className={`error ${s.need}`}>Name your store first.</p>}
        </div>
        <div className="field">
          <label htmlFor="pilot-seller">Who sells your sponsored listings today</label>
          <input id="pilot-seller" className="input" name="seller" autoComplete="off" placeholder={examples.seller} value={seller} onChange={(e) => setSeller(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pilot-visits">Agent visits a day, if you know</label>
          <input
            id="pilot-visits"
            className={`input num ${s.short}`}
            name="visits"
            inputMode="numeric"
            autoComplete="off"
            placeholder={examples.visits}
            value={visits}
            onChange={(e) => setVisits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 9))}
          />
        </div>
        <fieldset className={s.start}>
          <legend>Where you want to start</legend>
          {starts.map((o) => (
            <label key={o.id} className={o.id === startId ? s.startOn : undefined}>
              <input type="radio" name="start" value={o.id} checked={o.id === startId} onChange={() => setStartId(o.id)} />
              <span>{o.name}</span>
              <small className="num">{o.when}</small>
            </label>
          ))}
        </fieldset>
      </form>

      <div className={s.out}>
        <div className={`receipt ${s.request}`}>
          {lines.map((l) => (
            <p key={l.key} className={`${l.lead ? s.lead : ""} ${l.unwritten ? s.unwritten : ""}`}>
              {l.parts.map((p, i) =>
                typeof p === "string" ? p
                : "fill" in p ? <b key={i} className={s.fill}>{p.fill}</b>
                : <span key={i} className={s.blank}>{p.blank}</span>,
              )}
            </p>
          ))}
        </div>
        <div className={s.send}>
          {email ? (
            <>
              <button type="submit" form="pilot-request" className="btn">Email this request</button>
              <button type="button" className="btn quiet" onClick={() => void doCopy()}>Copy this request</button>
            </>
          ) : (
            <button type="submit" form="pilot-request" className="btn">Copy this request</button>
          )}
          <p className={s.status} role="status">
            {state === "copied" && "Copied. Send it to the person who showed you this page."}
            {state === "failed" && <span className="error">Couldn&rsquo;t copy it from here. Select the words below and copy them yourself.</span>}
          </p>
        </div>
        {state === "failed" && (
          <textarea
            className={`input ${s.byHand}`}
            readOnly
            rows={9}
            value={text}
            aria-label="Your request, to copy yourself"
            ref={(el) => { el?.focus(); el?.select(); }}
          />
        )}
      </div>
    </div>
  );
}
