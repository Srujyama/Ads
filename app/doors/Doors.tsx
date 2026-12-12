"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { Door, StoreKind } from "@/lib/doors/survey";
import s from "./page.module.css";

/** One site's door, with only what the street and an opened door need. */
export type Site = {
  name: string;
  domain: string;
  kind: StoreKind;
  door: Door;
  /** A robots file came back. */
  fileRead: boolean;
  url: string;
  /** When the file was read, already written out. */
  read: string;
  /** What came back in place of the file, when the door is unread. */
  why: string | null;
  /** Agents that come for a person, named by the file and told to stay out of the whole site. */
  person: string[];
  /** The file tells every agent it does not name to stay out of the whole site. */
  blanket: boolean;
  /** An open door whose file shuts no name out of the whole site and puts no AI agent we can name under a rule of its own. */
  bare: boolean;
  /** Names the file tells to stay out of the whole site, in its own spelling. */
  tokens: string[];
  /** How many more such names the file holds than are listed in `tokens`. */
  more: number;
  /** Comment lines in the file that speak about AI, as written. */
  lines: string[];
};

export type Beat = { publishShut: number; publishRead: number; shopShut: number; shopRead: number };

type Pick = StoreKind | "all";

const KINDS: { id: Pick; label: string; noun: string }[] = [
  { id: "all", label: "All", noun: "big sites" },
  { id: "store", label: "Stores", noun: "big stores" },
  { id: "marketplace", label: "Marketplaces", noun: "big marketplaces" },
  { id: "grocery", label: "Grocery", noun: "big grocery sites" },
  { id: "delivery", label: "Delivery", noun: "big delivery sites" },
  { id: "travel", label: "Travel", noun: "big travel sites" },
  { id: "forum", label: "Forums", noun: "big forums" },
  { id: "publisher", label: "Publishers", noun: "big publishers" },
];

const ORDER: Door[] = ["shut", "ajar", "open", "unread"];

export const DOOR_WORDS: Record<Door, string> = {
  shut: "Shut to a person's agent",
  ajar: "Shut to crawlers only",
  open: "Open",
  unread: "Would not show its file",
};

/** One site's door. Warm light means it is open; a leaf across half means crawlers only; a red bar means a person's agent is told to stay out. */
export function DoorMark({ door, size = 18, step = false, className }: { door: Door; size?: number; step?: boolean; className?: string }) {
  const h = Math.round((size * 26) / 18);
  const sw = Math.min(1.5, Math.max(0.75, 21.6 / size));
  const frame = "M3 26V2.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V26";
  const line = door === "shut" ? "var(--bad)" : door === "unread" ? "var(--muted)" : "var(--ink)";
  return (
    <svg className={className} width={size} height={h} viewBox="0 0 18 26" preserveAspectRatio="xMidYMax meet" aria-hidden="true" fill="none" strokeWidth={sw} strokeLinejoin="round">
      {door === "open" && <path d={`${frame}z`} fill="var(--warm)" stroke="var(--warm)" />}
      {door === "ajar" && (
        <>
          <path d="M3.4 26V2.5a.6.6 0 0 1 .6-.6h5V26z" fill="var(--warm)" />
          <path d={frame} stroke="var(--ink)" />
          <path d="M9 1.5V26" stroke="var(--ink)" />
          <circle cx="11.3" cy="14.2" r="0.9" fill="var(--ink)" />
        </>
      )}
      {door === "shut" && (
        <>
          <path d={frame} stroke="var(--bad)" />
          <path d="M1 12.8h16" stroke="var(--bad)" strokeWidth={sw * 2} strokeLinecap="round" />
        </>
      )}
      {door === "unread" && <path d={frame} fill="var(--hole)" stroke="var(--muted)" strokeDasharray="2 1.8" />}
      {step && <path d="M0.7 25.3h16.6" stroke={line} strokeLinecap="round" />}
    </svg>
  );
}

function matches(d: Site, q: string) {
  return d.name.toLowerCase().includes(q) || d.domain.toLowerCase().includes(q);
}

function listed(parts: ReactNode[]): ReactNode[] {
  return parts.flatMap((p, i) => (i === 0 ? [p] : [i === parts.length - 1 ? " and " : ", ", p]));
}

/** What this door says, in the page's words; the names are the file's. */
function says(d: Site): ReactNode {
  if (d.door === "unread") return <>{d.name} would not give our reader its robots.txt.</>;
  if (d.door === "open") {
    // The short sentence is only said where the file bears it out; otherwise say exactly what was measured.
    return d.bare ? <>{d.name} names no AI agent to shut out.</> : <>{d.name} tells no AI agent this page can name to stay out of the whole site.</>;
  }
  if (d.door === "ajar") return <>{d.name} shuts out AI crawlers, but no agent that comes for a person.</>;
  const who: ReactNode[] = d.person.map((t) => <span key={t} className={s.tok}>{t}</span>);
  if (d.blanket) who.push("every agent it does not name");
  return <>{d.name} tells {listed(who)} to stay out of the whole site.</>;
}

export function Doors({ sites, first, date, beat }: { sites: Site[]; first: string; date: string; beat: Beat }) {
  const [kind, setKind] = useState<Pick>("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(first);
  // The headline's numbers only tick once you have picked a kind; on arrival they stand still.
  const [moved, setMoved] = useState(false);

  const of = (k: Pick) => (k === "all" ? sites : sites.filter((d) => d.kind === k));
  const inKind = of(kind);
  const q = query.trim().toLowerCase();
  const shown = q ? inKind.filter((d) => matches(d, q)) : inKind;
  const count = (door: Door) => inKind.filter((d) => d.door === door).length;
  const shut = count("shut");
  const read = inKind.filter((d) => d.fileRead).length;
  const noun = KINDS.find((k) => k.id === kind)?.noun ?? KINDS[0].noun;

  const open = sites.find((d) => d.domain === openId) ?? sites[0];
  const tabId = shown.some((d) => d.domain === openId) ? openId : shown[0]?.domain;

  const pickKind = (k: Pick) => {
    setKind(k);
    setMoved(true);
    const pool = q ? of(k).filter((d) => matches(d, q)) : of(k);
    if (!pool.some((d) => d.domain === openId)) {
      const next = pool.find((d) => d.door === "shut") ?? pool[0];
      if (next) setOpenId(next.domain);
    }
  };

  // Typing a name opens the first door that answers to it.
  const find = (value: string) => {
    setQuery(value);
    const v = value.trim().toLowerCase();
    if (!v) return;
    const hit = inKind.find((d) => d.name.toLowerCase().startsWith(v)) ?? inKind.find((d) => matches(d, v));
    if (hit) setOpenId(hit.domain);
  };

  const onDoorKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const doors = Array.from(e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const i = doors.indexOf(e.currentTarget);
    if (i < 0) return;
    const across = doors.filter((b) => b.offsetTop === doors[0].offsetTop).length || 1;
    const moves: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + across, ArrowUp: i - across, Home: 0, End: doors.length - 1 };
    if (!(e.key in moves)) return;
    e.preventDefault();
    doors[Math.min(doors.length - 1, Math.max(0, moves[e.key]))]?.focus();
  };

  const onKindKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % KINDS.length : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i + KINDS.length - 1) % KINDS.length : -1;
    if (to < 0) return;
    e.preventDefault();
    pickKind(KINDS[to].id);
    (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
  };

  return (
    <>
      <div className="wrap"><div className={`pagehead ${s.head}`}>
        <h1 className="display" aria-live="polite">
          <span key={`shut-${shut}`} className={`${s.count} ${moved ? s.tick : ""}`}>{shut}</span> of <span key={`read-${read}`} className={moved ? s.tick : undefined}>{read}</span> {noun} {shut === 1 ? "tells" : "tell"} a person&rsquo;s AI agent to stay out.
          <span className="beat">
            <span className="num">{beat.publishShut}</span> of <span className="num">{beat.publishRead}</span> publishers and forums. <span className="num">{beat.shopShut}</span> of <span className="num">{beat.shopRead}</span> stores and marketplaces.
          </span>
        </h1>
        <p className="lead">
          Read from each site&rsquo;s own robots.txt on {date}. A robots.txt is a request, not a lock, so this is what sites say, not what they enforce.
        </p>
      </div></div>

      <section className={`sec ${s.streetSec}`}>
        <div className="wrap">
          <h2 className="sr-only">The street: one door for each site</h2>
          <div className={s.tools}>
            <div className={s.find}>
              <label htmlFor="find-site">Find a site</label>
              <input id="find-site" className="input" type="search" autoComplete="off" spellCheck={false} value={query} onChange={(e) => find(e.target.value)} />
            </div>
            <div className={s.kinds} role="radiogroup" aria-label="Kind of site">
              {KINDS.map((k, i) => (
                <button
                  key={k.id}
                  type="button"
                  role="radio"
                  aria-checked={k.id === kind}
                  className={k.id === kind ? s.on : undefined}
                  tabIndex={k.id === kind ? 0 : -1}
                  onClick={() => pickKind(k.id)}
                  onKeyDown={(e) => onKindKey(e, i)}
                >
                  <span className={s.kindWord}>{k.label}</span>
                  <b className="num">{of(k.id).length}</b>
                </button>
              ))}
            </div>
          </div>

          <div className={s.body}>
            <div className={s.streetCol}>
              <ul className={s.key} aria-live="polite">
                {ORDER.map((door) => (
                  <li key={door}>
                    <DoorMark door={door} step />
                    <b className="num">{count(door)}</b>
                    <span>{DOOR_WORDS[door]}</span>
                  </li>
                ))}
              </ul>

              {shown.length > 0 ? (
                <div className={s.street} role="group" aria-label="Doors, one for each site">
                  {shown.map((d) => (
                    <button
                      key={d.domain}
                      type="button"
                      className={`${s.door} ${d.domain === openId ? s.isOpen : ""}`}
                      aria-pressed={d.domain === openId}
                      aria-label={`${d.name}. ${DOOR_WORDS[d.door]}`}
                      title={d.name}
                      tabIndex={d.domain === tabId ? 0 : -1}
                      onClick={() => setOpenId(d.domain)}
                      onKeyDown={onDoorKey}
                    >
                      <span className={s.plot}><DoorMark door={d.door} size={22} /></span>
                      <span className={s.doorName} aria-hidden="true">{d.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className={s.none} role="status">
                  Try the name the way the site writes it, or its web address. This street has {inKind.length} {inKind.length === 1 ? "door" : "doors"}.
                </p>
              )}
            </div>

            <aside className={s.panel} aria-live="polite" aria-label="The door you opened">
              <div key={open.domain} className={s.arrive}>
                <div className={s.who}>
                  <DoorMark door={open.door} size={44} step />
                  <div>
                    <h3 className={s.name}>{open.name}</h3>
                    <p className={s.domain}>{open.domain}</p>
                  </div>
                </div>
                <p className={s.says}>{says(open)}</p>
                {open.why && <p className={s.why}>{open.why}</p>}
                {open.lines.length > 0 && (
                  <>
                    <h4 className={s.label}>In its own words</h4>
                    {open.lines.map((l, i) => <p key={i} className={s.quote}>{l}</p>)}
                  </>
                )}
                {open.tokens.length > 0 && (
                  <>
                    <h4 className={s.label}>Told to stay out of the whole site</h4>
                    <p className={s.toks}>
                      {open.tokens.map((t, i) => <span key={i}>{t}</span>)}
                      {open.more > 0 && <span className={`num ${s.more}`}>and {open.more} more</span>}
                    </p>
                  </>
                )}
                <p className={s.src}>
                  <a className="link" href={open.url} target="_blank" rel="noopener noreferrer">Its robots.txt</a>
                  <span>Read {open.read}</span>
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
