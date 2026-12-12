"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Odometer } from "@/components/Odometer";
import { Ticket } from "@/components/Ticket";
import { auditText, createAudit, money, type AgentRow, type Audit } from "@/lib/audit/audit";
import { sampleLog } from "@/lib/audit/sample";
import s from "./page.module.css";

const KINDS: { kind: AgentRow["kind"]; words: string }[] = [
  { kind: "for a person", words: "Came because a person asked" },
  { kind: "ai search", words: "Crawling for an AI search index" },
  { kind: "ai training", words: "Crawling to train a model" },
];

/** A line with no line break in this many characters is not an access log; stop holding on to it. */
const LINE_MAX = 4 << 20;

const count = (x: number) => x.toLocaleString("en-US");
const cash = (d: number) => (d > 0 && d < 1 ? `${Math.round(d * 100)}¢` : `$${d.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const patterns = (text: string) => text.split(/[\s,]+/).filter(Boolean);
/** "an 8¢ toll", "a 12¢ toll": the article follows how the number is said. */
const article = (amount: string) => (/^\$?(8|11\b|18\b)/.test(amount) ? "an" : "a");

function typed(text: string): number | null {
  const t = text.replace(/[$¢,\s]/g, "");
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) && v >= 0 ? v : null;
}

/** Let the browser draw and take input between chunks. A message is not slowed down in a background tab the way a timer is. */
const breathe = () =>
  new Promise<void>((done) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => { c.port1.close(); done(); };
    c.port2.postMessage(null);
  });

/**
 * Read a log of any size as a stream: decode a chunk, feed its whole lines to the audit, keep the
 * unfinished last line for the next chunk. Nothing but the counts stays in memory, and nothing
 * leaves the browser. `tick` is told how far it has got and answers false to stop.
 */
async function readLog(file: File, audit: ReturnType<typeof createAudit>, tick: (lines: number) => boolean): Promise<Audit | null> {
  const raw = file.stream();
  const bytes = /\.gz$/i.test(file.name) && typeof DecompressionStream !== "undefined" ? raw.pipeThrough(new DecompressionStream("gzip")) : raw;
  const reader = bytes.pipeThrough(new TextDecoderStream()).getReader();
  let tail = "";
  let lines = 0;
  let paused = performance.now();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = tail + value;
    let from = 0;
    for (let nl = text.indexOf("\n"); nl !== -1; nl = text.indexOf("\n", from)) {
      audit.add(text.charCodeAt(nl - 1) === 13 ? text.slice(from, nl - 1) : text.slice(from, nl));
      lines++;
      from = nl + 1;
    }
    tail = text.slice(from);
    if (tail.length > LINE_MAX) { audit.add(tail.slice(0, 4096)); lines++; tail = ""; }
    if (performance.now() - paused > 60) {
      if (!tick(lines)) { await reader.cancel(); return null; }
      await breathe();
      paused = performance.now();
    }
  }
  if (tail) { audit.add(tail.endsWith("\r") ? tail.slice(0, -1) : tail); lines++; }
  tick(lines);
  return audit.result();
}

export function Bench({ first, toll, listing }: { first: Audit; toll: number; listing: string[] }) {
  const [audit, setAudit] = useState(first);
  /** The count so far, while a file is being read. */
  const [live, setLive] = useState<Audit | null>(null);
  /** The reader's own file, once it has been read; null is the made-up day. */
  const [fileName, setFileName] = useState<string | null>(null);
  const [reading, setReading] = useState<number | null>(null);
  /** The name of the file being read, so the bench says whose count is climbing. */
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [over, setOver] = useState(false);
  const [paths, setPaths] = useState(listing.join("  "));
  const [earn, setEarn] = useState("");
  const [tollCents, setTollCents] = useState(String(Math.round(toll * 10000) / 100));

  const file = useRef<File | null>(null);
  const pending = useRef<File | null>(null);
  const run = useRef(0);
  const later = useRef<number | undefined>(undefined);
  const picker = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => () => { run.current++; window.clearTimeout(later.current); }, []);

  async function read(f: File, listingNow: string[]) {
    const id = ++run.current;
    pending.current = f;
    setFailed(false);
    setLive(null);
    setReading(0);
    setOpening(f.name);
    const tally = createAudit({ listing: listingNow });
    let drawn = 0;
    let result: Audit | null = null;
    try {
      result = await readLog(f, tally, (lines) => {
        if (run.current !== id) return false;
        setReading(lines);
        const now = performance.now();
        if (now - drawn > 400) { drawn = now; setLive(tally.result()); }
        return true;
      });
    } catch {
      result = null;
    }
    if (run.current !== id) return;
    pending.current = null;
    setReading(null);
    setOpening(null);
    setLive(null);
    // Not a log: say so and leave the last count on the bench.
    if (!result || result.read === 0) { setFailed(true); return; }
    file.current = f;
    setFileName(f.name);
    setAudit(result);
  }

  /** The reader's own file, from the button or a drop. A drop can land far down the page: go to the headline, where the count climbs. */
  function openFile(f: File) {
    const box = top.current?.getBoundingClientRect();
    if (box && box.top < 0) window.scrollTo({ top: 0, behavior: "auto" });
    void read(f, patterns(paths));
  }

  function backToSample() {
    run.current++;
    window.clearTimeout(later.current);
    file.current = null;
    pending.current = null;
    setFileName(null);
    setReading(null);
    setOpening(null);
    setLive(null);
    setFailed(false);
    setAudit(auditText(sampleLog(), { listing: patterns(paths) }));
  }

  /** New listing paths mean a new count: of the made-up day at once, of the reader's file by reading it again. */
  function changePaths(text: string) {
    setPaths(text);
    window.clearTimeout(later.current);
    later.current = window.setTimeout(() => {
      const list = patterns(text);
      const f = pending.current ?? file.current;
      if (f) void read(f, list);
      else setAudit(auditText(sampleLog(), { listing: list }));
    }, 350);
  }

  // A file held anywhere over the window lands on the bench. Without this, a drop that misses by an
  // inch makes the browser leave the page to show the file.
  const onDrop = useRef(openFile);
  useEffect(() => { onDrop.current = openFile; });
  useEffect(() => {
    const carriesFile = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const hold = (e: DragEvent) => { if (carriesFile(e)) { e.preventDefault(); setOver(true); } };
    const leave = (e: DragEvent) => { if (e.relatedTarget === null) setOver(false); };
    const drop = (e: DragEvent) => {
      if (!carriesFile(e)) return;
      e.preventDefault();
      setOver(false);
      const f = e.dataTransfer?.files[0];
      if (f) onDrop.current(f);
    };
    window.addEventListener("dragenter", hold);
    window.addEventListener("dragover", hold);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", hold);
      window.removeEventListener("dragover", hold);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  const counting = live !== null && live.read > 0;
  const shown = counting ? live : audit;
  /** Whose log the numbers on screen are: the file being read once it has lines, else the last one read. */
  const named = counting ? opening : fileName;
  const n = shown.forPerson;
  const m = shown.forPersonListing;
  const capped = shown.forPerson > shown.strip.length;

  const drawnFor = new Map<number, number>();
  for (const i of shown.strip) drawnFor.set(i, (drawnFor.get(i) ?? 0) + 1);

  const earnN = typed(earn);
  const tollN = typed(tollCents);
  const sums = money(shown, earnN ?? 0, (tollN ?? 0) / 100);
  const tollWords = tollN === null ? "" : tollN < 100 ? `${Math.round(tollN * 100) / 100}¢` : cash(tollN / 100);
  const floor = "This count is a floor. An agent that drives an ordinary browser looks like a person in a log.";

  return (
    <div className={`${s.bench} ${over ? s.over : ""}`}>
      <div className="wrap"><div ref={top} className={`pagehead ${s.head}`}>
        <div>
          <h1 className={`display ${s.title}`}>
            <span className="num"><Odometer value={count(n)} /></span> {n === 1 ? "visit" : "visits"} in this log came from an AI agent acting for a person.
            <span className="beat">
              {n > 0 ? <><span className="num">{count(m)}</span> of them read a page that carries your sponsored listings.</> : floor}
            </span>
          </h1>
          <p className="lead">
            {named === null
              ? "This is a made-up day of logs for Halden Goods. Open your own to see yours."
              : counting
                ? <span className={`mono ${s.file}`}>{named}</span>
                : <><span className={`mono ${s.file}`}>{named}</span>, <span className="num">{count(audit.lines)}</span> lines.</>}
          </p>
        </div>

        <div className={s.opener}>
          <div className={s.open}>
            <button type="button" className="btn" onClick={() => picker.current?.click()}>Open your access log</button>
            {(fileName !== null || reading !== null) && (
              <button type="button" className={`link ${s.back}`} onClick={backToSample}>Back to the made-up day</button>
            )}
            <input
              ref={picker}
              type="file"
              hidden
              aria-label="Open your access log"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) openFile(f);
              }}
            />
          </div>
          <p className={s.private}>It is read here in your browser. Nothing is sent anywhere.</p>

          <p className={`${s.status} ${failed ? "error" : ""}`} role="status" aria-live="polite" aria-busy={reading !== null}>
            {reading !== null
              ? <>Reading… <span className="num">{count(reading)}</span> lines</>
              : failed
                ? "Couldn't read this file as an access log. It needs a user agent on every line."
                : <span className="small">Works with nginx, Apache, Cloudflare, CloudFront, Fastly, Vercel and Google Cloud logs, or a CSV with a user-agent column.</span>}
          </p>
        </div>
      </div></div>

      {shown.agents.length > 0 && <section className={`sec ${s.whoSec}`}>
        <div className="wrap chapter">
          <div>
            <h2 className="head">Who came</h2>
            {n > 0 && <p className={s.aside}>{floor}</p>}
          </div>
          <div className={s.groups}>
            {KINDS.map(({ kind, words }) => {
              const rows = shown.agents.map((a, i) => ({ a, i })).filter(({ a }) => a.kind === kind);
              if (!rows.length) return null;
              const tickets = kind === "for a person";
              return (
                <div key={kind} className={s.group}>
                  <div className={s.groupHead}>
                    <h3 className="sub">{words}</h3>
                    <b className="num">{count(shown.byKind[kind])}</b>
                  </div>
                  <ul className={s.rows}>
                    {rows.map(({ a, i }) => {
                      const by = a.maker && !a.name.endsWith(a.maker) ? `run by ${a.maker}` : "";
                      if (!tickets) {
                        return (
                          <li key={a.name} className={s.plain}>
                            <span className={s.plainWho}><b>{a.name}</b>{by && `, ${by}`}</span>
                            <span className={`num ${s.plainCounts}`}>
                              {count(a.visits)} {a.visits === 1 ? "visit" : "visits"} · {count(a.listing)} read a listing page
                              {a.refused > 0 && <> · <span className={s.refused}>{count(a.refused)} turned away</span></>}
                            </span>
                          </li>
                        );
                      }
                      const drawn = drawnFor.get(i) ?? 0;
                      // The log says how many were turned away, not which ticket: the torn ones close the row.
                      const torn = Math.min(drawn, capped ? Math.round((a.refused * drawn) / a.visits) : a.refused);
                      return (
                        <li key={a.name} className={s.row}>
                          <div className={s.who}>
                            <p className={s.name}>{a.name}</p>
                            {by && <p className={s.maker}>{by}</p>}
                            <p className={`num ${s.visits}`}><b>{count(a.visits)}</b> {a.visits === 1 ? "visit" : "visits"}</p>
                            <p className={`num ${s.detail}`}>
                              <span>{count(a.listing)} read a listing page</span>
                              {a.refused > 0 && <span className={s.refused}>{count(a.refused)} turned away</span>}
                            </p>
                          </div>
                          <div className={s.tickets} role="img" aria-label={`${count(a.visits)} ${a.visits === 1 ? "visit" : "visits"}${a.refused > 0 ? `, ${count(a.refused)} turned away` : ""}`}>
                            {Array.from({ length: drawn }, (_, j) => <Ticket key={j} state={j >= drawn - torn ? "turned" : "dropped"} size={16} />)}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {tickets && capped && (
                    <p className={`small num ${s.capped}`}>Showing the first {count(shown.strip.length)} of {count(shown.forPerson)} tickets.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>}

      <section className="sec">
        <div className="wrap chapter">
          <div>
            <h2 className="head">What those visits skipped</h2>
          </div>
          <div>
            <div className={s.prices}>
              <div className={s.price}>
                <label htmlFor="audit-earn">What your sponsored listings earn per 1,000 listing-page views</label>
                <div className={s.amount}>
                  <span aria-hidden="true">$</span>
                  <input id="audit-earn" className={`input num ${s.figure}`} type="text" inputMode="decimal" autoComplete="off" placeholder="Your rate" value={earn} onChange={(e) => setEarn(e.target.value)} />
                </div>
              </div>
              <div className={s.price}>
                <label htmlFor="audit-toll">A toll to price these visits at</label>
                <div className={s.amount}>
                  <input id="audit-toll" className={`input num ${s.figure}`} type="text" inputMode="decimal" autoComplete="off" placeholder="Your toll" value={tollCents} onChange={(e) => setTollCents(e.target.value)} />
                  <span aria-hidden="true">¢</span>
                </div>
              </div>
            </div>

            <div aria-live="polite" aria-busy={reading !== null}>
              {earnN !== null && (
                <p className={s.say}>
                  People making those <span className="num">{count(m)}</span> visits would have earned you <b className="num"><Odometer value={cash(sums.skipped)} /></b> in sponsored listings.
                </p>
              )}
              {tollN !== null && (
                <p className={s.say}>
                  At {article(tollWords)} <span className="num">{tollWords}</span> toll, the <span className="num">{count(n)}</span> agent visits would have paid <b className="num"><Odometer value={cash(sums.atToll)} /></b>.
                </p>
              )}
            </div>

            <div className={`field ${s.paths}`}>
              <label htmlFor="audit-paths">Pages that carry your sponsored listings</label>
              <textarea id="audit-paths" className={`input ${s.pathsBox}`} rows={3} spellCheck={false} autoComplete="off" autoCapitalize="off" value={paths} onChange={(e) => changePaths(e.target.value)} aria-describedby="audit-paths-hint" />
              <p id="audit-paths-hint" className="small">
                {reading !== null && fileName !== null ? <>Reading… <span className="num">{count(reading)}</span> lines</> : "Change these to your own paths."}
              </p>
            </div>

            <div className="acts">
              <Link className="btn" href="/terms">Set your terms for these visits</Link>
              <Link className="link" href="/pilot">Run it beside your store for 30 days</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
