"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { Door, StoreKind } from "@/lib/doors/survey";
import { PageHead } from "@/site/Page";
import { Arrive } from "@/site/parts/Arrive";

/**
 * The door survey's working part: the answer as the headline, recounted for the kind of site you
 * pick; a street of doors, one per site, each drawn in its state; and the door you open, read out
 * in its own file's words. Observed data: real robots.txt files, read on the date the page states.
 */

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

/** The headline's second beat: publishers and forums against stores and marketplaces, counted once. */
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

const DOOR_WORDS: Record<Door, string> = {
  shut: "Shut to a person’s agent",
  ajar: "Shut to crawlers only",
  open: "Open",
  unread: "Would not show its file",
};

/* ---------- the door mark ---------- */

/**
 * One site's door on the eye marks' pixel grid, 9 by 13 squares, its state in its shape:
 *   open    an empty doorway, lit
 *   ajar    a leaf across most of the doorway: crawlers are shut out, a person's agent is not
 *   shut    a closed door with a bar across it, in the flag colour: a person's agent is told to stay out
 *   unread  a dashed outline: the site would not give our reader its robots.txt
 * f the frame, w the lit doorway, l the leaf, k its knob, b the bar. Colours are in doors.css.
 */
const DRAWN: Record<Door, string[]> = {
  open: [".fffffff.", ...Array.from({ length: 12 }, () => ".fwwwwwf.")],
  ajar: [".fffffff.", ...Array.from({ length: 12 }, (_, y) => (y === 6 ? ".flklwwf." : ".flllwwf."))],
  shut: [".fffffff.", ...Array.from({ length: 12 }, (_, y) => (y === 5 ? "bbbbbbbbb" : ".flllllf."))],
  unread: [".f.f.f.f.", ...Array.from({ length: 12 }, (_, y) => (y % 2 === 1 ? ".f.....f." : "........."))],
};

type Paint = "f" | "w" | "l" | "k" | "b";
type Run = { x: number; y: number; w: number; paint: Paint };

/** Runs of one paint along each row, so a door is a handful of rects. */
function runs(rows: string[]): Run[] {
  const out: Run[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const paint = row[x];
      if (paint === ".") {
        x += 1;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w] === paint) w += 1;
      out.push({ x, y, w, paint: paint as Paint });
      x += w;
    }
  });
  return out;
}

const MARKS = Object.fromEntries(ORDER.map((d) => [d, runs(DRAWN[d])])) as Record<Door, Run[]>;

/** `u` is the size of one square in px: 2 on the street, 4 on the door you opened. */
function DoorMark({ door, u = 2 }: { door: Door; u?: number }) {
  return (
    <svg
      className={`dr-mark is-${door}`}
      width={9 * u}
      height={13 * u}
      viewBox="0 0 9 13"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {MARKS[door].map((r) => (
        <rect key={`${r.x}.${r.y}`} x={r.x} y={r.y} width={r.w} height={1} className={`dr-mark-${r.paint}`} />
      ))}
    </svg>
  );
}

/* ---------- what an opened door says ---------- */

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
    return d.bare ? (
      <>{d.name} names no AI agent to shut out.</>
    ) : (
      <>{d.name} tells no AI agent we can name to stay out of the whole site.</>
    );
  }
  if (d.door === "ajar") return <>{d.name} shuts out AI crawlers, but no agent that comes for a person.</>;
  const who: ReactNode[] = d.person.map((t) => (
    <span key={t} className="dr-tok">
      {t}
    </span>
  ));
  if (d.blanket) who.push("every agent it does not name");
  return (
    <>
      {d.name} tells {listed(who)} to stay out of the whole site.
    </>
  );
}

/* ---------- the head and the street ---------- */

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
  // One door on the street takes Tab: the open one when it is shown, else the first.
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

  // Arrow keys walk the street as it is laid out, row by row; Home and End go to its ends.
  const onDoorKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const doors = Array.from(e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const i = doors.indexOf(e.currentTarget);
    if (i < 0) return;
    const across = doors.filter((b) => b.offsetTop === doors[0].offsetTop).length || 1;
    const moves: Record<string, number> = {
      ArrowRight: i + 1,
      ArrowLeft: i - 1,
      ArrowDown: i + across,
      ArrowUp: i - across,
      Home: 0,
      End: doors.length - 1,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    doors[Math.min(doors.length - 1, Math.max(0, moves[e.key]))]?.focus();
  };

  return (
    <>
      <Arrive />
      <PageHead
        title={
          <span aria-live="polite">
            <span key={`shut-${shut}`} className={`dr-shut${moved ? " dr-tick" : ""}`}>
              {shut}
            </span>{" "}
            of{" "}
            <span key={`read-${read}`} className={moved ? "dr-tick" : undefined}>
              {read}
            </span>{" "}
            {noun} {shut === 1 ? "tells" : "tell"} a person’s AI agent to stay out.
          </span>
        }
        beat={
          // one sentence to a line, and a count never parted from what it counts
          <>
            <span className="dr-beat">
              {beat.publishShut}&nbsp;of&nbsp;{beat.publishRead} publishers and forums.
            </span>{" "}
            <span className="dr-beat">
              {beat.shopShut}&nbsp;of&nbsp;{beat.shopRead} stores and marketplaces.
            </span>
          </>
        }
        lead={`Read from each site’s own robots.txt on ${date}. A robots.txt is a request, not a lock, so this is what sites say, not what they enforce.`}
      />

      <section className="wrap dr-work" aria-labelledby="dr-work-title">
        <h2 className="sr-only" id="dr-work-title">
          One door for each site
        </h2>
        <div className="dr-tools">
          <div className="dr-find">
            <label htmlFor="dr-find">Find a site</label>
            <input
              id="dr-find"
              className="e-input"
              type="search"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => find(e.target.value)}
            />
          </div>
          <div className="dr-kinds" role="radiogroup" aria-label="Kind of site">
            {KINDS.map((k) => (
              <label key={k.id} className={`dr-kind${k.id === kind ? " is-on" : ""}`}>
                <input type="radio" name="dr-kind" checked={k.id === kind} onChange={() => pickKind(k.id)} />
                <span className="dr-kind-name">{k.label}</span>{" "}
                <span className="dr-kind-n">{of(k.id).length}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="dr-body">
          <div className="dr-col">
            <ul className="dr-key" aria-live="polite">
              {ORDER.map((door) => (
                <li key={door}>
                  <DoorMark door={door} />
                  <b>{count(door)}</b>
                  <span>{DOOR_WORDS[door]}</span>
                </li>
              ))}
            </ul>

            {shown.length > 0 ? (
              <div className="dr-street" role="group" aria-label="Doors, one for each site">
                {shown.map((d) => (
                  <button
                    key={d.domain}
                    type="button"
                    className="dr-door"
                    aria-pressed={d.domain === openId}
                    aria-label={`${d.name}. ${DOOR_WORDS[d.door]}`}
                    title={d.name}
                    tabIndex={d.domain === tabId ? 0 : -1}
                    onClick={() => setOpenId(d.domain)}
                    onKeyDown={onDoorKey}
                  >
                    <span className="dr-plot">
                      <DoorMark door={d.door} />
                    </span>
                    <span className="dr-door-name" aria-hidden="true">
                      {d.name}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="dr-none" role="status">
                Try the name the way the site writes it, or its web address. This street has {inKind.length}{" "}
                {inKind.length === 1 ? "door" : "doors"}.
              </p>
            )}
          </div>

          <aside className="dr-panel" aria-live="polite" aria-label="The door you opened">
            <div key={open.domain} className="dr-open">
              <div className="dr-who">
                <DoorMark door={open.door} u={4} />
                <div>
                  <h3 className="dr-name">{open.name}</h3>
                  <p className="dr-domain">{open.domain}</p>
                </div>
              </div>
              <p className="dr-says">{says(open)}</p>
              {open.why && <p className="dr-why">{open.why}</p>}
              <p className="dr-src">
                <a className="e-link is-plain" href={open.url} target="_blank" rel="noopener noreferrer">
                  Its robots.txt
                </a>
                <span>Read {open.read}</span>
              </p>
              {open.lines.length > 0 && (
                <>
                  <h4 className="dr-label">In its own words</h4>
                  {open.lines.map((l, i) => (
                    <p key={i} className="dr-quote">
                      {l}
                    </p>
                  ))}
                </>
              )}
              {open.tokens.length > 0 && (
                <>
                  <h4 className="dr-label">Told to stay out of the whole site</h4>
                  <p className="dr-toks">
                    {open.tokens.map((t, i) => (
                      <span key={i}>{t}</span>
                    ))}
                    {open.more > 0 && <span className="dr-more">and {open.more} more</span>}
                  </p>
                </>
              )}
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
