"use client";
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { auditText, createAudit, money, type AgentRow, type Audit } from "@/lib/audit/audit";
import { reportMarkdown } from "@/lib/audit/report";
import { sampleLog } from "@/lib/audit/sample";
import type { VisitorKind } from "@/lib/audit/visitors";
import { known } from "@/lib/doors/agents";
import EyeMark from "@/site/eyes/EyeMark";
import { PageHead, Sec } from "@/site/Page";
import { Arrive } from "@/site/parts/Arrive";
import { Copy } from "@/site/parts/Copy";
import type { ActorClass } from "@/site/shared/types";
import { readLog } from "./read";
import { article, count, days, patterns, share, slice, toll as tollSaid, typed, usd, visits } from "./say";

/**
 * Your logs: the log bench. The page arrives already counted, on a made-up day of one store's
 * access log; drop, choose or paste your own and the same audit (lib/audit/audit.ts) counts it here,
 * in the browser, a chunk at a time, with the headline climbing as it reads. Each AI agent found is
 * a row with its mark (isokra's eye marks: a round lens for an agent a person sent, solid when it
 * signed its visit; a square lens for a crawler), its share of every visit and the pages it read.
 * Then what those visits would have paid at your prices, and the one page to forward
 * (lib/audit/report.ts), the same page `npm run audit-log -- <log> --report out.md` writes.
 */

/** A log someone gave the bench: a file they chose or dropped, or lines they pasted. */
type Given = { name: string; blob: Blob; gz: boolean; pasted: boolean };
/** A log being read, with the listing paths its count uses; `show` brings the headline into view when the count lands. */
type Job = Given & { listing: string[]; show: boolean };
type Trouble = { name: string; pasted: boolean; lines: number; why: "empty" | "unreadable" | "broken" };
type Progress = { lines: number; part: number };

const PASTED = "the lines you pasted";
const REPORT_FILE = "agents-in-your-log.md";

/** Why each kind of agent came, as a group's heading. */
const GROUPS: { kind: VisitorKind; say: string }[] = [
  { kind: "for a person", say: "Came because a person asked" },
  { kind: "ai search", say: "Crawled for AI search" },
  { kind: "ai training", say: "Crawled to train AI models" },
];

/** An agent's eye mark: a round lens for one a person sent (its centre solid when it signed the visit), a square lens for a crawler. */
const markOf = (a: AgentRow): ActorClass => (a.kind === "for a person" ? (a.name.startsWith("signed by ") ? "D1" : "D2") : "A0");

/** "a", "a and b", "a, b and c". */
function listed(parts: ReactNode[]): ReactNode[] {
  return parts.flatMap((p, i) => (i === 0 ? [p] : [i === parts.length - 1 ? " and " : ", ", p]));
}

/** How many lines of which log, as said inside a sentence. */
function ofLog(lines: number, name: string, pasted: boolean, first: boolean) {
  const n = `${first ? "the first " : pasted ? "the " : ""}${count(lines)}`;
  return pasted ? `${n} ${lines === 1 ? "line" : "lines"} you pasted` : `${n} ${lines === 1 ? "line" : "lines"} of ${name}`;
}

/** The headline and its second beat: the answer for the log on the bench. */
function headline(a: Audit, mine: boolean): { title: ReactNode; beat: string } {
  const log = mine ? "your log" : "this log";
  if (a.forPerson > 0) {
    return {
      title: (
        <>
          <b>{count(a.forPerson)}</b> {visits(a.forPerson)} in {log} came from an AI agent acting for a person.
        </>
      ),
      beat:
        a.forPersonListing > 0
          ? `${count(a.forPersonListing)} of them read a page that carries your sponsored listings.`
          : "None of them read a page that carries your sponsored listings.",
    };
  }
  if (a.ai > 0) {
    return {
      title: `${count(a.ai)} ${visits(a.ai)} in ${log} came from AI crawlers.`,
      beat: "None came from an agent acting for a person.",
    };
  }
  return {
    title: a.read === 1 ? `The one visit in ${log} came from a person or a bot.` : `All ${count(a.read)} visits in ${log} came from people, search engines and other bots.`,
    beat: "No AI agent sent its name.",
  };
}

/** The line under the headline: the share, and whose log it is. The made-up day says so here, once. */
function leadFor(a: Audit, given: Given | null, reading: boolean): string {
  const people = a.people + a.forPerson;
  const part =
    a.forPerson === 0 || people === 0
      ? ""
      : a.forPerson === people
        ? "That’s every visit made by people or for them"
        : `That’s ${share(a.forPerson, people)} of the visits made by people or for them`;
  if (!given) return `${part ? `${part}. ` : ""}This is a made-up day of one store’s log.`;
  const when = reading ? null : days(a.from, a.to);
  const where = `${ofLog(a.lines, given.name, given.pasted, reading)}${when ? `, ${when}` : ""}`;
  if (part) return `${part}, in ${where}.`;
  const counted = `Counted from ${where}.`;
  return a.ai > 0
    ? counted
    : `${counted} An agent that drives an ordinary browser looks like a person in a log. A longer stretch of days, or your CDN’s log, may show more.`;
}

/** What went wrong with a log, what is still on the bench, and the next move. */
function troubleSays(t: Trouble, kept: Given | null): string {
  const whose = t.pasted ? PASTED : t.name;
  const still = `The count above is still from ${kept ? (kept.pasted ? PASTED : kept.name) : "the made-up day"}.`;
  if (t.why === "empty") return `There’s nothing in ${whose}. ${still}`;
  if (t.why === "broken") return `We couldn’t open ${whose}. If it’s zipped, unzip it and try the plain log. ${still}`;
  const of = t.pasted ? "you pasted" : `of ${t.name}`;
  const where = t.lines === 1 ? `the one line ${of}` : `any of the ${count(t.lines)} lines ${of}`;
  return `We couldn’t find a user agent in ${where}. Try the raw log your web server or CDN writes. ${still}`;
}

/** If the headline is off the top of the screen, go up to it: the count is the answer. */
function toHeadline() {
  const h = document.querySelector("h1");
  if (!h || h.getBoundingClientRect().top >= 64) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
}

/** Save the report as a file the reader can attach. */
function save(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = REPORT_FILE;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Bench({ first, toll, listing }: { first: Audit; toll: number; listing: string[] }) {
  /** The count on the bench, and whose log it is: null is the made-up day. */
  const [audit, setAudit] = useState(first);
  const [source, setSource] = useState<Given | null>(null);
  /** The log being read, how far it has got, and its count so far. */
  const [job, setJob] = useState<Job | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [live, setLive] = useState<Audit | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  /** A file held over the window, and the paste box. */
  const [over, setOver] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  /** The reader's own numbers. */
  const [paths, setPaths] = useState(listing.join("  "));
  const [rate, setRate] = useState("");
  const [tollCents, setTollCents] = useState(String(Math.round(toll * 10000) / 100));

  const picker = useRef<HTMLInputElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const later = useRef<number | undefined>(undefined);

  /** Read a log: the headline climbs as it goes, and the count lands on the bench when it is done. */
  function start(given: Given, list = patterns(paths), show = true) {
    setTrouble(null);
    setLive(null);
    setProgress({ lines: 0, part: 0 });
    setJob({ ...given, listing: list, show });
  }

  useEffect(() => {
    if (!job) return;
    let on = true;
    const tally = createAudit({ listing: job.listing });
    let drawn = 0;
    let lines = 0;
    readLog(job.blob, job.gz, tally, (p) => {
      if (!on) return false;
      lines = p.lines;
      setProgress(p);
      const now = performance.now();
      if (now - drawn > 400) {
        drawn = now;
        setLive(tally.result());
      }
      return true;
    }).then(
      (result) => {
        if (!on) return;
        setJob(null);
        setProgress(null);
        setLive(null);
        // Not a log: say so, and leave the last count on the bench.
        if (!result || result.read === 0) {
          setTrouble({ name: job.name, pasted: job.pasted, lines, why: lines === 0 ? "empty" : "unreadable" });
          return;
        }
        setAudit(result);
        setSource(job);
        if (job.show) toHeadline();
      },
      () => {
        if (!on) return;
        setJob(null);
        setProgress(null);
        setLive(null);
        setTrouble({ name: job.name, pasted: job.pasted, lines, why: "broken" });
      },
    );
    return () => {
      on = false;
    };
  }, [job]);

  // A log that would not read: make sure its sentence is on screen.
  useEffect(() => {
    if (trouble) status.current?.scrollIntoView({ block: "nearest" });
  }, [trouble]);

  /** A file from the button, or dropped anywhere on the page. A drop can land far down: go up at once, to watch the count climb. */
  function openFile(f: File, from: "pick" | "drop") {
    setPasting(false);
    if (from === "drop") toHeadline();
    start({ name: f.name, blob: f, gz: /\.gz$/i.test(f.name), pasted: false });
  }

  function countPasted() {
    if (!pasted.trim()) return;
    setPasting(false);
    start({ name: PASTED, blob: new Blob([pasted], { type: "text/plain" }), gz: false, pasted: true });
  }

  function stop() {
    setJob(null);
    setProgress(null);
    setLive(null);
  }

  function backToSample() {
    stop();
    setTrouble(null);
    setSource(null);
    setAudit(auditText(sampleLog(), { listing: patterns(paths) }));
  }

  /** New listing paths mean a new count: of the made-up day at once, of the reader's log by reading it again. */
  function changePaths(text: string) {
    setPaths(text);
    window.clearTimeout(later.current);
    later.current = window.setTimeout(() => {
      const list = patterns(text);
      const again = job ?? source;
      if (again) start(again, list, false);
      else {
        setTrouble(null);
        setAudit(auditText(sampleLog(), { listing: list }));
      }
    }, 350);
  }

  // A file held anywhere over the window lands on the bench. Without this, a drop that misses by an
  // inch makes the browser leave the page to show the file.
  const dropped = useEffectEvent((f: File) => openFile(f, "drop"));
  useEffect(() => {
    const carriesFile = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const hold = (e: DragEvent) => {
      if (!carriesFile(e)) return;
      e.preventDefault();
      setOver(true);
    };
    const leave = (e: DragEvent) => {
      if (e.relatedTarget === null) setOver(false);
    };
    const drop = (e: DragEvent) => {
      if (!carriesFile(e)) return;
      e.preventDefault();
      setOver(false);
      const f = e.dataTransfer?.files[0];
      if (f) dropped(f);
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

  // While a log is read, its count so far is on show once it has understood a line; until then, the last one.
  const counting = live !== null && live.read > 0 && job !== null;
  const shown = counting ? live : audit;
  const given = counting ? job : source;
  const { title, beat } = headline(shown, given !== null);
  const lead = leadFor(shown, given, counting);

  const rateN = typed(rate);
  const tollN = typed(tollCents);
  const sums = money(shown, rateN ?? 0, (tollN ?? 0) / 100);
  const tollWords = tollN === null ? "" : tollSaid(tollN);
  const report = reportMarkdown(shown, {
    sample: given === null,
    perThousand: rateN,
    toll: tollN === null ? null : tollN / 100,
  });

  const top = shown.agents[0]?.visits ?? 1;
  const busiest = shown.agents[0];
  const key: { mark: ActorClass; n: number; say: string; quiet?: boolean }[] = [
    { mark: "H1", n: shown.people, say: "People" },
    { mark: "D2", n: shown.forPerson, say: "AI agents acting for a person" },
    { mark: "A0", n: shown.byKind["ai search"] + shown.byKind["ai training"], say: "AI crawlers, for search and for training" },
    { mark: "A0", n: shown.byKind["search engine"] + shown.byKind["other bot"] + shown.byKind.unknown, say: "Search engines and other bots", quiet: true },
  ];

  return (
    <>
      <Arrive />
      <PageHead title={title} beat={beat} lead={lead} />

      <section className={`wrap au-bench${over ? " is-over" : ""}`} aria-labelledby="au-way-title">
        <div className={`au-drop${job ? " is-reading" : ""}`}>
          <h2 className="au-way-say" id="au-way-title">
            {pasting ? (
              "Paste lines from your access log."
            ) : (
              <>
                <span className="au-for-mouse">Drop your access log here.</span>
                <span className="au-for-touch">Choose your access log.</span>
              </>
            )}
          </h2>

          {pasting ? (
            <div className="au-paste">
              <textarea
                className="e-input au-paste-box"
                aria-labelledby="au-way-title"
                rows={6}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                autoFocus
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
              />
              <div className="au-acts">
                <button type="button" className="e-btn is-large" disabled={!pasted.trim()} onClick={countPasted}>
                  Count these lines
                </button>
                <button type="button" className="e-btn is-large is-quiet" onClick={() => setPasting(false)}>
                  Choose a file instead
                </button>
              </div>
            </div>
          ) : (
            <div className="au-acts">
              <button type="button" className="e-btn is-large" onClick={() => picker.current?.click()}>
                Choose a file
              </button>
              <button type="button" className="e-btn is-large is-quiet" onClick={() => setPasting(true)}>
                Paste lines
              </button>
              {source && !job && (
                <button type="button" className="e-link is-plain au-back" onClick={backToSample}>
                  Back to the made-up day
                </button>
              )}
            </div>
          )}
          <input
            ref={picker}
            type="file"
            hidden
            aria-label="Choose your access log"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) openFile(f, "pick");
            }}
          />

          {/* Under the buttons, where you acted. A screen reader hears when a log starts, what went wrong and
              when it is counted; the running count is for the eyes. */}
          <div className={`au-status${job || trouble ? " is-on" : ""}`}>
            <p ref={status} className={`au-status-say${trouble && !job ? " is-trouble" : ""}`} role="status">
              {job && progress ? (
                <>
                  Reading {job.pasted ? PASTED : job.name}
                  <span aria-hidden="true">
                    : {count(progress.lines)} {progress.lines === 1 ? "line" : "lines"} so far
                  </span>
                  .
                </>
              ) : trouble ? (
                troubleSays(trouble, source)
              ) : source ? (
                <span className="sr-only">Counted {source.pasted ? PASTED : source.name}.</span>
              ) : null}
            </p>
            {job && (
              <button type="button" className="e-link is-plain au-stop" onClick={stop}>
                Stop
              </button>
            )}
          </div>

          <p className="au-private">This page counts it in your browser. Your log never leaves your computer.</p>
          <p className="au-formats">
            Works with nginx, Apache, Cloudflare, CloudFront, Fastly, Vercel and Google Cloud logs, or a CSV with a
            user-agent column. A .gz file works too.
          </p>
          {job && progress && (
            <span className="au-bar" style={{ "--part": progress.part } as CSSProperties} aria-hidden="true" />
          )}
        </div>

        <div className="au-who">
          <h3 className="au-who-say">
            Who made {shown.read === 1 ? "the one visit" : `the ${count(shown.read)} visits`}
          </h3>
          <ul className="au-key" aria-live="off">
            {key.map((k) => (
              <li key={k.say} className={k.quiet ? "is-quiet" : undefined}>
                <EyeMark kind={k.mark} u={3} className="au-key-mark" />
                <b>{count(k.n)}</b>
                <span>{k.say}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {over && (
        <div className="au-over" aria-hidden="true">
          <p>Let go to count it.</p>
        </div>
      )}

      {busiest && (
        <Sec
          id="agents"
          title={`${count(shown.agents.length)} AI ${shown.agents.length === 1 ? "agent" : "agents"} came to ${given ? "your" : "this"} store.`}
        >
          <div className="prose au-intro">
            <p>
              Each is known by the name it sends, the one its maker documents. An agent that drives an ordinary browser
              looks like a person in a log, so every count here is a floor.
            </p>
            {shown.signed > 0 && (
              <p>
                {count(shown.signed)} {visits(shown.signed)} carried a signature saying which agent sent{" "}
                {shown.signed === 1 ? "it" : "them"}.
              </p>
            )}
          </div>
          <div className="au-groups">
            {GROUPS.map(({ kind, say }) => {
              const rows = shown.agents.filter((a) => a.kind === kind);
              if (!rows.length) return null;
              return (
                <div key={kind} className={`au-group is-${kind === "for a person" ? "person" : "crawler"}`}>
                  <h3 className="au-group-head">
                    <span>{say}</span> <b>{count(shown.byKind[kind])}</b>
                  </h3>
                  {/* a new log draws its rows afresh, and while it is read each agent steps in as it is found;
                      a recount for new listing pages changes the numbers in place */}
                  <ol key={given ? given.name : "made-up"} className={`au-agents${counting && job?.show ? " is-live" : ""}`}>
                    {rows.map((a) => (
                      <Agent key={a.name} a={a} top={top} all={shown.read} />
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </Sec>
      )}

      {shown.forPerson > 0 && (
        <Sec id="worth" title="What those visits would have paid you.">
          <div className="au-worth">
            <div className="au-prices">
              <label className="au-price">
                <span className="au-price-say">What your sponsored listings earn per 1,000 listing-page views</span>
                <span className="au-amount">
                  <span aria-hidden="true">$</span>
                  <input
                    className="e-input au-figure"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  />
                </span>
              </label>
              <label className="au-price">
                <span className="au-price-say">A toll to charge each agent visit</span>
                <span className="au-amount">
                  <input
                    className="e-input au-figure"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={tollCents}
                    onChange={(e) => setTollCents(e.target.value)}
                  />
                  <span aria-hidden="true">¢</span>
                </span>
              </label>
            </div>
            <div className="au-sums" aria-live="polite">
              {rateN !== null && (
                <p className="au-sum">
                  People making those {count(shown.forPersonListing)} {visits(shown.forPersonListing)} would have earned
                  you <b>{usd(sums.skipped)}</b> in sponsored listings. The agents earned you $0.00.
                </p>
              )}
              {tollN !== null && (
                <p className="au-sum">
                  At {article(tollWords)} {tollWords} toll, the {count(shown.forPerson)} agent {visits(shown.forPerson)}{" "}
                  would have paid you <b>{usd(sums.atToll)}</b>.
                </p>
              )}
            </div>
            <div className="au-paths">
              <label htmlFor="au-paths" className="au-price-say">
                Pages that carry your sponsored listings
              </label>
              <textarea
                id="au-paths"
                className="e-input au-paths-box"
                rows={3}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                value={paths}
                onChange={(e) => changePaths(e.target.value)}
                aria-describedby="au-paths-say"
              />
              <p id="au-paths-say" className="au-paths-say">
                Put the paths of your own search, category and product pages here, and the count above follows them.
              </p>
            </div>
          </div>
        </Sec>
      )}

      <Sec id="report" title="One page you can forward.">
        <figure className="au-sheet">
          <figcaption className="au-sheet-top">
            <span id="au-report-name" className="au-sheet-name">
              {REPORT_FILE}
            </span>
            <span className="au-sheet-acts">
              <Copy text={report} about="au-report-name" />
              <button type="button" className="e-link au-save" onClick={() => save(report)}>
                download
              </button>
            </span>
          </figcaption>
          <pre className="au-sheet-text" tabIndex={0} aria-labelledby="au-report-name">
            {report}
          </pre>
        </figure>
      </Sec>
    </>
  );
}

/** How many of an agent's visits were to your listing pages, said plainly. */
function onListing(a: AgentRow): string {
  if (a.visits === 1) return a.listing === 1 ? "Its one visit was to a listing page." : "Its one visit wasn’t to a listing page.";
  if (a.listing === a.visits) return "All its visits were to your listing pages.";
  if (a.listing === 0) return "None of its visits were to your listing pages.";
  return `${count(a.listing)} of its visits ${a.listing === 1 ? "was" : "were"} to your listing pages.`;
}

/** One agent found in the log: its mark, its name and maker, the pages it read, its visits and their share of every visit. */
function Agent({ a, top, all }: { a: AgentRow; top: number; all: number }) {
  const doc = known(a.name)?.doc ?? null;
  const by = a.maker && !a.name.endsWith(a.maker) ? a.maker : "";
  // Its busiest pages: all of them when there are three or fewer, otherwise the three it read most.
  const paths = a.topPaths.filter((p) => p.path && p.path !== "-");
  const pages = paths.slice(0, 3).map((p) => (
    <code key={p.path} className="au-path">
      {p.path}
    </code>
  ));
  return (
    <li className="au-agent" style={{ "--w": `${Math.max(1, (a.visits / top) * 100)}%` } as CSSProperties}>
      <EyeMark kind={markOf(a)} u={2} className="au-agent-mark" />
      <div className="au-agent-who">
        <p className="au-agent-name">{a.name}</p>
        {by && (
          <p className="au-agent-by">
            run by{" "}
            {doc ? (
              <a href={doc} target="_blank" rel="noopener noreferrer">
                {by}
              </a>
            ) : (
              by
            )}
          </p>
        )}
      </div>
      <div className="au-agent-read">
        <p>
          {onListing(a)}
          {pages.length > 0 && (
            <>
              {" "}
              It read {listed(pages)}
              {paths.length > 3 ? " most" : ""}.
            </>
          )}
        </p>
        {a.refused > 0 && <p className="au-agent-away">Your site turned {count(a.refused)} away.</p>}
      </div>
      <p className="au-agent-n">
        <b>{count(a.visits)}</b> {visits(a.visits)}
        <span>{slice(a.visits, all)} of all visits</span>
      </p>
    </li>
  );
}
