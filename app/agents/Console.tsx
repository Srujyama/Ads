"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Ticket, STATE_WORDS } from "@/components/Ticket";
import { Wire, FLIGHT_MS, type Flight } from "./Wire";
import { b64url, canonical, verify, type Signed } from "@/lib/eyeball/crypto";
import { hash, PROTOCOL, type Report, type Slate, type VisitRequest } from "@/lib/eyeball/protocol";
import type { Settlement } from "@/lib/eyeball/live";
import type { State } from "@/lib/eyeball/sim";
import { dollars } from "@/lib/eyeball/view";
import { CATALOGUE, ERRANDS, STORE, type Category, type Task } from "@/lib/eyeball/world";
import s from "./page.module.css";

type AgentKey = { kid: string; privateKey: CryptoKey; jwk: JsonWebKey };
const AGENT = "your-agent";
const UNREACHABLE = "Couldn't reach the store. Try again.";

const CATEGORIES = [...new Set(ERRANDS.map((e) => e.category))];
const NOUN: Record<Category, string> = { boots: "Boots", jackets: "Jackets", tents: "Tents", stoves: "Stoves" };
const featuresOf = (c: Category) => [...new Set(CATALOGUE.filter((p) => p.category === c).flatMap((p) => p.features))];
const sizesOf = (c: Category) => [...new Set(CATALOGUE.filter((p) => p.category === c).flatMap((p) => p.sizes ?? []))].sort((a, b) => a - b);

async function signWith(key: AgentKey, payload: unknown) {
  const sig = await crypto.subtle.sign("Ed25519", key.privateKey, new TextEncoder().encode(canonical(payload)));
  return { payload, kid: key.kid, sig: b64url(new Uint8Array(sig)) };
}

async function post(path: string, body: unknown): Promise<{ status: number; json: Record<string, unknown> } | null> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: res.status, json: await res.json().catch(() => ({})) };
  } catch {
    return null;
  }
}

export function Console({ example }: { example: Task }) {
  // The errand
  const [category, setCategory] = useState<Category>(example.category);
  const [text, setText] = useState(example.text);
  const [maxPrice, setMaxPrice] = useState(String(example.maxPrice));
  const [size, setSize] = useState(example.size ? String(example.size) : "");
  const [mustHave, setMustHave] = useState<string[]>(example.mustHave);
  const [offer, setOffer] = useState<"carry" | "toll">("carry");
  const [unsigned, setUnsigned] = useState(false);

  // Keys
  const [key, setKey] = useState<AgentKey | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);
  const storeKey = useRef<JsonWebKey | null>(null);

  // The exchange
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [slate, setSlate] = useState<Signed<Slate> | null>(null);
  const [slateOk, setSlateOk] = useState<boolean | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [settling, setSettling] = useState(false);
  const [settleError, setSettleError] = useState<string | null>(null);
  const [settlement, setSettlement] = useState<Signed<Settlement> | null>(null);
  const [settlementOk, setSettlementOk] = useState<boolean | null>(null);
  const [sentReport, setSentReport] = useState<Signed<Report> | null>(null);
  const slateHead = useRef<HTMLHeadingElement>(null);

  // The wire: every message seen travelling, and what each side says about it
  const [flights, setFlights] = useState<Flight[]>([]);
  const [said, setSaid] = useState<{ text: string; tone: "ok" | "bad" | "paid" | "" }>({ text: "Your agent is making its key.", tone: "" });
  const [kept, setKept] = useState<string | null>(null);
  const seq = useRef(0);
  const run = useRef(0);
  const termsFlight = useRef(0);
  const reduce = useRef(false);
  const say = (text: string, tone: "ok" | "bad" | "paid" | "" = "") => setSaid({ text, tone });
  const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, reduce.current ? 0 : ms));
  function launch(from: Flight["from"], seal: Flight["seal"], torn = false) {
    const id = ++seq.current;
    const at = performance.now();
    setFlights((fs) => [...fs.filter((f) => f.id === termsFlight.current || fs.indexOf(f) >= fs.length - 6), { id, from, seal, torn, at }]);
    return id;
  }
  const patch = (id: number, p: Partial<Flight>) => setFlights((fs) => fs.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const settleHead = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      try {
        const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"])) as CryptoKeyPair;
        const kid = `browser-${b64url(crypto.getRandomValues(new Uint8Array(4)))}`;
        const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid };
        setKey({ kid, privateKey: pair.privateKey, jwk });
        setSaid({ text: "Your agent made its key in this browser. It asks the store for its terms.", tone: "" });
      } catch {
        setKeyError("This browser can't make an Ed25519 key. Try a current Chrome, Firefox or Safari.");
        setSaid({ text: "This browser can't make a key, so your agent can't sign.", tone: "bad" });
        return;
      }
      await pause(500);
      termsFlight.current = launch("store", "none");
      const [terms] = await Promise.all([
        fetch("/.well-known/eyeball.json").then((r) => r.json()).catch(() => null) as Promise<{ toll?: number; keys?: (JsonWebKey & { kid?: string })[]; kid?: string } | null>,
        pause(FLIGHT_MS),
      ]);
      if (terms?.keys) storeKey.current = terms.keys.find((k) => k.kid === terms.kid) ?? null;
      setSaid(
        terms?.toll !== undefined
          ? { text: `The store's terms arrived: carry its listings, or pay a ${dollars(terms.toll)} toll.`, tone: "" }
          : { text: UNREACHABLE, tone: "bad" },
      );
    })();
  }, []);

  async function getStoreKey(): Promise<JsonWebKey | null> {
    if (storeKey.current) return storeKey.current;
    try {
      const t = await fetch("/.well-known/eyeball.json").then((r) => r.json());
      storeKey.current = (t.keys as JsonWebKey[]).find((k) => (k as { kid?: string }).kid === t.kid) ?? null;
    } catch {
      storeKey.current = null;
    }
    return storeKey.current;
  }

  function clearExchange() {
    run.current++;
    setFlights((fs) => fs.filter((f) => f.id === termsFlight.current));
    setKept(null);
    setSending(false);
    setSettling(false);
    setSlate(null);
    setSlateOk(null);
    setSendError(null);
    setSettlement(null);
    setSettlementOk(null);
    setSettleError(null);
    setSentReport(null);
  }

  function changeCategory(c: Category) {
    const e = ERRANDS.find((x) => x.category === c)!;
    setCategory(c);
    setText(e.text);
    setMaxPrice(String(e.caps[Math.floor(e.caps.length / 2)]));
    setSize(e.sized ? String(sizesOf(c)[Math.floor(sizesOf(c).length / 2)]) : "");
    setMustHave(e.mustHave);
    clearExchange();
  }

  const task: Task = useMemo(
    () => ({ category, text, maxPrice: Number(maxPrice), size: category === "boots" && size ? Number(size) : undefined, mustHave }),
    [category, text, maxPrice, size, mustHave],
  );

  async function send() {
    if (!key) return;
    clearExchange();
    const my = run.current;
    setSending(true);
    say(unsigned ? "Your agent sends the visit with no signature." : "Your agent signs the visit and sends it.");
    const payload: VisitRequest = { protocol: PROTOCOL, visit: "", agent: AGENT, kid: unsigned ? "" : key.kid, store: STORE.id, task, offer, at: new Date().toISOString() };
    const request = unsigned ? { payload, kid: null, sig: null } : await signWith(key, payload);
    const id = launch("agent", unsigned ? "none" : "wait");
    const [out] = await Promise.all([post("/api/v1/visit", { request, key: key.jwk }), pause(FLIGHT_MS)]);
    if (run.current !== my) return;
    const got = out?.json.slate as Signed<Slate> | undefined;
    if (!out || !got) {
      setSending(false);
      patch(id, { torn: true });
      const msg = !out ? UNREACHABLE : `The store refused this visit: ${String(out.json.error ?? out.status)}`;
      say(msg, "bad");
      return setSendError(msg);
    }
    const turned = got.payload.outcome === "refused";
    if (turned) {
      patch(id, { torn: true });
      say(`The eye turned it away: ${got.payload.reason}.`, "bad");
    } else {
      patch(id, { seal: "ok" });
      say("The store checked your agent's signature. It checks out.", "ok");
    }
    await pause(900);
    if (run.current !== my) return;
    say(turned ? "The store signs its refusal and sends it back." : "The store signs its slate and sends it back.");
    const back = launch("store", "wait", turned);
    const sk = await getStoreKey();
    const ok = sk ? await verify(got, sk) : null;
    await pause(FLIGHT_MS + 250);
    if (run.current !== my) return;
    setSending(false);
    patch(back, { seal: ok === null ? "wait" : ok ? "ok" : "broken" });
    if (ok === null) say(UNREACHABLE, "bad");
    else if (!ok) say("The store's signature on the slate does not check out.", "bad");
    else say(turned ? "Signed refusal, checked in your browser." : `The slate's signature checks out. ${got.payload.sponsored.length ? "Pick what to show your person." : "Nothing sponsored fits."}`, turned ? "bad" : "ok");
    setSlate(got);
    setTicked(got.payload.sponsored.map((x) => x.id));
    setSlateOk(ok);
    requestAnimationFrame(() => slateHead.current?.focus());
  }

  async function settleIt() {
    if (!key || !slate) return;
    const my = run.current;
    setSettling(true);
    setSettleError(null);
    const p = slate.payload;
    const report = (await signWith(key, {
      protocol: PROTOCOL,
      visit: p.visit,
      slate: await hash(slate),
      agent: AGENT,
      kid: key.kid,
      shown: p.sponsored.filter((x) => ticked.includes(x.id)).map((x) => x.id),
      left_out: p.sponsored.filter((x) => !ticked.includes(x.id)).map((x) => ({ id: x.id, reason: "your agent chose not to show it" })),
      bought: null,
      at: new Date().toISOString(),
    } satisfies Report)) as Signed<Report>;
    say("Your agent signs what it showed and sends its report.");
    const id = launch("agent", "wait");
    const [out] = await Promise.all([post("/api/v1/report", { slate, report, key: key.jwk }), pause(FLIGHT_MS)]);
    if (run.current !== my) return;
    const got = out?.json.settlement as Signed<Settlement> | undefined;
    if (!out || !got) {
      setSettling(false);
      patch(id, { torn: true });
      const msg = !out ? UNREACHABLE : `The store would not settle: ${String(out.json.error ?? out.status)}`;
      say(msg, "bad");
      return setSettleError(msg);
    }
    patch(id, { seal: "ok" });
    say("The store checked your report's signature. It checks out.", "ok");
    await pause(900);
    if (run.current !== my) return;
    const total = got.payload.total;
    say(total > 0 ? `The store settles: ${dollars(total)} changed hands. It signs that too.` : "The store settles: nothing changed hands. It signs that too.", total > 0 ? "paid" : "");
    const back = launch("store", "wait");
    const sk = await getStoreKey();
    const ok = sk ? await verify(got, sk) : false;
    await pause(FLIGHT_MS + 250);
    if (run.current !== my) return;
    setSettling(false);
    patch(back, { seal: ok ? "ok" : "broken" });
    say(ok ? "Both of you signed it. The settlement checks out in your browser." : "The store's signature on the settlement does not check out.", ok ? "ok" : "bad");
    if (total > 0) {
      const v = dollars(got.payload.store_keeps);
      setKept(v.replace(/\d/g, "0"));
      requestAnimationFrame(() => setTimeout(() => setKept(v), 60));
    }
    setSentReport(report);
    setSettlement(got);
    setSettlementOk(ok);
    requestAnimationFrame(() => settleHead.current?.focus());
  }

  const refused = slate?.payload.outcome === "refused";
  const ticket: State | null = !slate
    ? null
    : refused
      ? "turned"
      : !settlement
        ? null
        : settlement.payload.basis === "toll"
          ? "toll"
          : settlement.payload.charges.length
            ? "carried"
            : "dropped";
  const nameOf = (id: string) => slate?.payload.sponsored.find((x) => x.id === id)?.name ?? id;
  const features = featuresOf(category);
  const sizes = sizesOf(category);

  return (
    <div className={s.console}>
      <div className={s.wireRow}>
        <Wire flights={flights} keyReady={!!key} said={said.text} tone={said.tone} kept={kept} />
      </div>
      {/* 1. The errand */}
      <section className={s.step} aria-labelledby="step-errand">
        <h2 id="step-errand" className={s.stepHead}><span className={s.n}>1</span>Your errand</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="field">
            <label htmlFor="c-cat">What your person wants</label>
            <select id="c-cat" className="input" value={category} onChange={(e) => changeCategory(e.target.value as Category)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{NOUN[c]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="c-text">In their words</label>
            <input id="c-text" className="input" value={text} maxLength={200} onChange={(e) => { setText(e.target.value); clearExchange(); }} />
          </div>
          <div className={s.pair}>
            <div className="field">
              <label htmlFor="c-max">Most they will pay, in dollars</label>
              <input id="c-max" className="input num" type="number" min={1} inputMode="numeric" value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); clearExchange(); }} />
            </div>
            {category === "boots" && (
              <div className="field">
                <label htmlFor="c-size">Size</label>
                <select id="c-size" className="input" value={size} onChange={(e) => { setSize(e.target.value); clearExchange(); }}>
                  {sizes.map((z) => <option key={z} value={z}>{z}</option>)}
                </select>
              </div>
            )}
          </div>
          <fieldset className={s.group}>
            <legend className="label">It must be</legend>
            <div className={s.checks}>
              {features.map((f) => (
                <label key={f} className={s.check}>
                  <input
                    type="checkbox"
                    checked={mustHave.includes(f)}
                    onChange={(e) => {
                      setMustHave((m) => (e.target.checked ? [...m, f] : m.filter((x) => x !== f)));
                      clearExchange();
                    }}
                  />
                  {f}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className={s.group}>
            <legend className="label">How your agent pays its way</legend>
            <label className={s.check}>
              <input type="radio" name="offer" checked={offer === "carry"} onChange={() => { setOffer("carry"); clearExchange(); }} />
              Carry the store&rsquo;s sponsored listings that fit
            </label>
            <label className={s.check}>
              <input type="radio" name="offer" checked={offer === "toll"} onChange={() => { setOffer("toll"); clearExchange(); }} />
              Pay the toll and carry nothing
            </label>
          </fieldset>
          <label className={`${s.check} ${s.unsigned}`}>
            <input type="checkbox" checked={unsigned} onChange={(e) => { setUnsigned(e.target.checked); clearExchange(); }} />
            Send it unsigned
          </label>
          <p className={s.keyline}>
            {keyError ?? "Your agent's key was made in this browser and never leaves it."}
            {key && <span className={s.kid}> {key.kid}</span>}
          </p>
          <div className={s.go}>
            <button className="btn" type="submit" disabled={!key || sending}>{sending ? "Sending…" : "Send the visit"}</button>
            <p className="error" role="alert">{sendError}</p>
          </div>
        </form>
      </section>

      {/* 2. The slate */}
      <section className={`${s.step} ${slate ? "" : s.waiting}`} aria-labelledby="step-slate">
        <h2 id="step-slate" ref={slateHead} tabIndex={-1} className={s.stepHead}><span className={s.n}>2</span>What the store sent back</h2>
        {!slate && <p className={s.wait}>Plain results, and sponsored listings marked as sponsored. The store signs every word.</p>}
        {slate && refused && (
          <div className={s.refused}>
            <Ticket state="turned" size={56} title={STATE_WORDS.turned} />
            <div>
              <p className={s.big}>Turned away.</p>
              <p className="error">The store refused this visit: {slate.payload.reason}.</p>
              <p className="small">Untick &ldquo;Send it unsigned&rdquo; and send it again.</p>
            </div>
          </div>
        )}
        {slate && !refused && (
          <>
            <p className={s.admitted}>
              Admitted as visit <span className={s.kid}>{slate.payload.visit}</span>.
              {slate.payload.basis === "toll" && slate.payload.toll !== undefined && <> You owe a toll of <span className="paid">{dollars(slate.payload.toll)}</span>.</>}
            </p>
            {slate.payload.sponsored.length > 0 && (
              <>
                <h3 className={s.listHead}>Sponsored</h3>
                <ul className={s.items}>
                  {slate.payload.sponsored.map((x, i) => (
                    <li key={x.id} className={s.sponsored} style={{ "--i": i + 1 } as CSSProperties}>
                      <div className={s.itemTop}>
                        <span className={s.itemName}>{x.name}</span>
                        <span className="num">${x.price}</span>
                      </div>
                      <p className={s.itemMeta}>{x.label} by {x.advertiser} · {x.features.join(", ")}</p>
                      <label className={s.check}>
                        <input
                          type="checkbox"
                          checked={ticked.includes(x.id)}
                          disabled={!!settlement}
                          onChange={(e) => setTicked((t) => (e.target.checked ? [...t, x.id] : t.filter((y) => y !== x.id)))}
                        />
                        Show to your person
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {slate.payload.sponsored.length === 0 && slate.payload.basis !== "toll" && (
              <p className={s.note}>Nothing sponsored fits this errand. Your agent shows plain results and the visit pays nothing.</p>
            )}
            {slate.payload.plain.length > 0 && (
              <>
                <h3 className={s.listHead}>Plain results</h3>
                <ul className={s.items}>
                  {slate.payload.plain.map((x, i) => (
                    <li key={x.id} style={{ "--i": i + 1 + slate.payload.sponsored.length } as CSSProperties}>
                      <div className={s.itemTop}>
                        <span className={s.itemName}>{x.name}</span>
                        <span className="num">${x.price}</span>
                      </div>
                      <p className={s.itemMeta}>{x.features.join(", ")}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {slate && (
          <div className={s.sealRow}>
            {slateOk === true && <span className="seal ok">The store&rsquo;s signature checks out.</span>}
            {slateOk === false && <span className="seal broken">The store&rsquo;s signature does not check out.</span>}
            <details className={s.raw}>
              <summary>The signed slate</summary>
              <pre className="code">{JSON.stringify(slate, null, 2)}</pre>
            </details>
          </div>
        )}
      </section>

      {/* 3. Settle */}
      <section className={`${s.step} ${slate && !refused ? "" : s.waiting}`} aria-labelledby="step-settle">
        <h2 id="step-settle" ref={settleHead} tabIndex={-1} className={s.stepHead}><span className={s.n}>3</span>Sign and settle</h2>
        {(!slate || refused) && <p className={s.wait}>Your agent signs what it showed. The store settles and signs that too.</p>}
        {slate && !refused && !settlement && (
          <>
            <p className={s.wait}>
              {slate.payload.basis === "toll"
                ? "Your agent signs that it showed nothing sponsored, and pays the toll."
                : ticked.length
                  ? `Your agent signs that it showed ${ticked.length === 1 ? "one sponsored listing" : `${ticked.length} sponsored listings`} to its person.`
                  : "Your agent signs that it showed nothing sponsored. The visit pays nothing."}
            </p>
            <div className={s.go}>
              <button className="btn" type="button" onClick={settleIt} disabled={settling}>{settling ? "Settling…" : "Sign and settle"}</button>
              <p className="error" role="alert">{settleError}</p>
            </div>
          </>
        )}
        {settlement && ticket && (
          <div className={s.settled}>
            <div className={s.stub}>
              <Ticket state={ticket} size={64} title={STATE_WORDS[ticket]} />
              <p className={s.big}>{STATE_WORDS[ticket]}</p>
            </div>
            <div className={`receipt ${s.till}`}>
              <ul className={s.lines}>
                {settlement.payload.charges.map((c) => (
                  <li key={c.id}>
                    <span>{c.advertiser} paid for {nameOf(c.id)}</span>
                    <span className="paid num">{dollars(c.amount)}</span>
                  </li>
                ))}
                {settlement.payload.basis === "toll" && (
                  <li>
                    <span>Your agent paid the toll</span>
                    <span className="paid num">{dollars(settlement.payload.total)}</span>
                  </li>
                )}
                {settlement.payload.total > 0 ? (
                  <>
                    <li className={s.rule}>
                      <span>The store keeps</span>
                      <span className="paid num">{dollars(settlement.payload.store_keeps)}</span>
                    </li>
                    <li>
                      <span>Eyeball takes</span>
                      <span className="paid num">{dollars(settlement.payload.eyeball_fee)}</span>
                    </li>
                  </>
                ) : (
                  <li><span>Nothing changed hands, so nobody pays a fee.</span></li>
                )}
              </ul>
            </div>
            <p>
              {settlementOk === true && <span className="seal ok">The store signed this settlement. The signature checks out in your browser.</span>}
              {settlementOk === false && <span className="seal broken">The store&rsquo;s signature on this settlement does not check out.</span>}
            </p>
            <details className={s.raw}>
              <summary>Your signed report</summary>
              <pre className="code">{JSON.stringify(sentReport, null, 2)}</pre>
            </details>
            <details className={s.raw}>
              <summary>The signed settlement</summary>
              <pre className="code">{JSON.stringify(settlement, null, 2)}</pre>
            </details>
            <button className="btn quiet" type="button" onClick={send} disabled={sending}>Send another visit</button>
          </div>
        )}
      </section>
    </div>
  );
}
