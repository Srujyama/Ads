import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react";
import { conditions, draw, type Condition, type Run } from "./model";
import { AgentMark, type AgentState } from "../parts/AgentMark";
import { decisionLine, movers } from "../parts/labWords";
import { chooses, type Line } from "../parts/sceneWords";
import { rowName, toYou } from "./words";

/**
 * The same made-up agents, shopping the same street three times: once on your product page,
 * once on your claims with their sources, once on the same claims as an ad with your deal. Each
 * row is named on its left by what the agents read about you, and counted on its right. On every
 * trip each agent stands at the shop it chose (the shops' names once, under the last trip): at yours it
 * faces you, in ink; at another's it has turned its back on you, pale. A shop keeps its place on
 * every trip, so the crowd at yours can be compared down the page. Behind the agents your ad won
 * there is the green wash; the one it lost is drawn as an outline at the shop it went to instead.
 *
 * On each trip one agent says what it decided, in its own few words (parts/sceneWords.chooses,
 * the street's voice), read off the run: the most common reason on that trip, said by an agent
 * that gave it. The ad's trip has two voices when it moved agents both ways: one it won and one
 * it lost, so the wash and the outline each say what they are. Pointing at an agent (or moving
 * to it with the keyboard) has that agent say what it decided on all three trips instead, and
 * lights it up on each; clicking it (or Enter) opens its whole decision (onOpen). Arrow keys:
 * left and right along a trip, up and down to the same agent on the next trip.
 *
 * The page opens on the agents still deciding, standing along the street; each one walks to its
 * shop as it finishes, once, when the trips are first seen, and a trip's speakers speak once they
 * get there (reduced motion: they are already there, speaking). The counts are the run's own
 * throughout, so what the server sent never changes.
 *
 * Two plans are drawn from the run, so the server and the browser agree: wide (crowds two or
 * three deep) and narrow (five or six deep, for a phone); the stylesheet picks one by the room
 * the board has (lab.css). Positions are in slots, a slot being the street's width over the
 * plan's number of slots.
 */
export interface TripsProps {
  run: Run;
  /** The decision that is open on the page: its agent is outlined. */
  open?: { i: number; c: Condition } | null;
  onOpen?: (i: number, c: Condition) => void;
  /** Names the whole board for screen readers. */
  label?: string;
}

interface Shop {
  id: string;
  name: string;
  mine: boolean;
  /** How many agents chose it on each trip, in `conditions` order. */
  counts: number[];
  max: number;
}
interface Spot {
  x: number;
  y: number;
}
interface Plan {
  /** How deep a crowd stands. */
  D: number;
  /** Slots across the street. */
  S: number;
  lots: { l: number; w: number }[];
  /** Where each agent ends up on each trip, by agent index. */
  at: Record<Condition, Spot[]>;
  /** Where each agent waits while it decides, the same on every trip. */
  wait: Spot[];
  /** Who speaks on each trip in this plan, one agent index per voice (-1: nobody stands for it),
   *  each standing on the front line of its crowd. */
  speakers: Record<Condition, number[]>;
}

/** The shops the agents went into on any trip, and yours even when nobody did: the others by crowd, yours last. */
function shopsOf(r: Run): Shop[] {
  const ids = new Set<string>([r.brand.id]);
  for (const c of conditions) for (const d of r.results[c].decisions) ids.add(d.chose ?? "none");
  const rank = (id: string) => r.task.products.findIndex((p) => p.id === id);
  return [...ids]
    .map((id) => {
      const counts = conditions.map((c) => r.results[c].decisions.filter((d) => (d.chose ?? "none") === id).length);
      return {
        id,
        name: r.task.products.find((p) => p.id === id)?.brand ?? "Nothing",
        mine: id === r.brand.id,
        counts,
        max: Math.max(...counts),
      };
    })
    .sort((a, b) => Number(a.mine) - Number(b.mine) || b.max - a.max || rank(a.id) - rank(b.id));
}

/**
 * Who may speak for each trip: one or two voices, each a list of agents that say the same thing,
 * best first. On the ad's trip, the agents it won and the agents it lost, each their own voice;
 * on the others (and on the ad's trip if it moved no one) the agents that chose you, else the
 * ones that shortlisted you and went elsewhere. Of those, the ones that say the most common
 * thing, so one voice stands for many. On your claims, an agent that chose you both times comes
 * first: it stands first at your door on both trips.
 */
function voicesOf(r: Run, says: Record<Condition, Line[]>): Record<Condition, number[][]> {
  const { won, lost } = movers(r);
  const all = r.agents.map((_, i) => i);
  const common = (c: Condition, pool: number[]) => {
    const tally = new Map<string, number>();
    for (const i of pool) tally.set(says[c][i].text, (tally.get(says[c][i].text) ?? 0) + 1);
    const most = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return pool.filter((i) => says[c][i].text === most);
  };
  const out = {} as Record<Condition, number[][]>;
  for (const c of conditions) {
    if (c === "sponsored" && (won.length || lost.length)) {
      out[c] = [won, lost].filter((pool) => pool.length).map((pool) => common(c, pool));
      continue;
    }
    const ds = r.results[c].decisions;
    const chose = all.filter((i) => ds[i].outcome === "chose");
    const passed = all.filter((i) => ds[i].outcome === "passed");
    const pool = chose.length ? chose : passed.length ? passed : all;
    const keptToo = (i: number) => (c === "facts" && r.results.sponsored.decisions[i].outcome === "chose" ? 0 : 1);
    out[c] = [common(c, pool).sort((a, b) => keptToo(a) - keptToo(b) || a - b)];
  }
  return out;
}

/**
 * One plan of the street: each shop's lot (room for its biggest crowd), half a slot between
 * lots. At your shop the agents that chose you either way stand first (the one that speaks for
 * your claims at their head, on both trips), then the ones your ad won (so their wash is one
 * block), then the one that will leave; at another shop the agent the ad lost stands first. Each
 * trip's speakers stand on the front line of their crowds, so what each says hangs just over
 * its head.
 */
function plan(
  r: Run,
  shops: Shop[],
  depths: number[],
  minCols: number,
  most: number,
  voices: Record<Condition, number[][]>,
): Plan {
  const { won, lost } = movers(r);
  const wonSet = new Set(won),
    lostSet = new Set(lost);
  const n = r.agents.length;
  const gap = 0.5;
  const lay = (D: number) => {
    let left = 0;
    const lots = shops.map((s, k) => {
      const w = Math.max(minCols, Math.ceil(s.max / D));
      const lot = { l: left + (k ? gap : 0), w };
      left = lot.l + w;
      return lot;
    });
    return { lots, S: left };
  };
  let D = depths[0];
  let laid = lay(D);
  for (const d of depths.slice(1)) {
    if (laid.S <= most) break;
    D = d;
    laid = lay(D);
  }
  const head = voices.facts[0]?.find((i) => r.results.sponsored.decisions[i].outcome === "chose") ?? -1;
  const at = {} as Record<Condition, Spot[]>;
  const speakers = {} as Record<Condition, number[]>;
  for (const c of conditions) {
    const spots: Spot[] = new Array(n);
    const who = voices[c].map(() => -1);
    shops.forEach((s, k) => {
      const here = r.agents.map((_, i) => i).filter((i) => (r.results[c].decisions[i].chose ?? "none") === s.id);
      const kind = (i: number) =>
        s.mine
          ? (c === "sponsored" && wonSet.has(i)) || (c === "facts" && lostSet.has(i))
            ? 1
            : 0
          : c === "sponsored" && lostSet.has(i)
            ? 0
            : 1;
      here.sort((a, b) => kind(a) - kind(b) || Number(b === head) - Number(a === head) || a - b);
      // Each of this trip's voices that stands here gets a speaker: one of its agents already on
      // the front line, nearest the start of the crowd, or else its first agent, moved to the
      // front line of its own kind of agent.
      voices[c].forEach((wants, g) => {
        if (who[g] >= 0) return;
        const mine = wants.filter((i) => here.includes(i));
        if (!mine.length) return;
        const front = mine.map((i) => here.indexOf(i)).filter((j) => j % D === 0);
        if (front.length) who[g] = here[Math.min(...front)];
        else {
          const j0 = here.indexOf(mine[0]);
          const to = here.findIndex((i, j) => j % D === 0 && kind(i) === kind(mine[0]) && i !== head && !who.includes(i));
          if (to >= 0) [here[j0], here[to]] = [here[to], here[j0]];
          who[g] = mine[0];
        }
      });
      here.forEach((i, j) => {
        spots[i] = { x: laid.lots[k].l + Math.floor(j / D), y: j % D };
      });
    });
    at[c] = spots;
    speakers[c] = who;
  }
  // Waiting, they stand along the whole street in one or two lines, in the middle of the crowd's depth.
  const lines = D >= 4 ? 2 : 1;
  const across = Math.ceil(n / lines);
  const step = laid.S / across;
  const wait = r.agents.map((_, i) => ({
    x: (Math.floor(i / lines) + 0.5) * step - 0.5,
    y: (D - lines) / 2 + (i % lines),
  }));
  return { D, S: laid.S, lots: laid.lots, at, wait, speakers };
}

/** When each agent finishes deciding, in ms after the trips are seen, and how long its walk takes:
 *  every agent is at its shop, and every speaker speaking, within two seconds. */
const STARTS: Record<Condition, number> = { control: 120, facts: 200, sponsored: 280 };
const decidesAt = (r: Run, i: number, c: Condition) => Math.round(STARTS[c] + draw(r.settings.seed, `trip|${i}|${c}`) * 500);
const walkFor = (from: Spot, to: Spot) => Math.round(220 + Math.min(32, Math.abs(from.x - to.x) + Math.abs(from.y - to.y)) * 16);

/** Plays the trips once they are seen: the time since then, or Infinity once every agent has decided. */
function useClock(times: number[], box: RefObject<HTMLDivElement | null>) {
  // The first render, the server's too, has every agent deciding.
  const [now, setNow] = useState(0);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setNow(Infinity);
      return;
    }
    let frame = 0;
    const start = () => {
      let seen = 0;
      const t0 = performance.now();
      const tick = (t: number) => {
        let done = seen;
        while (done < times.length && times[done] <= t - t0) done++;
        if (done !== seen) {
          seen = done;
          setNow(done === times.length ? Infinity : t - t0);
        }
        if (done < times.length) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    // Seen means a third of the trips in view, or the first trip's crowd coming into view: on a
    // phone the trips are taller than the screen, so they start as the first one shows.
    const enough = (e: IntersectionObserverEntry) =>
      e.isIntersecting &&
      (e.intersectionRatio >= 0.35 || e.intersectionRect.height >= Math.min(200, (e.rootBounds?.height ?? innerHeight) / 2));
    const seen = new IntersectionObserver(
      (entries) => {
        if (entries.some(enough)) {
          seen.disconnect();
          start();
        }
      },
      { threshold: [0, 0.1, 0.2, 0.35] },
    );
    seen.observe(node);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [times, box]);
  return now;
}

const px = (v: number) => Math.round(v * 1000) / 1000;
/** Which way a bubble opens from its agent: toward the wider side of the street. */
const sideOf = (s: Spot, S: number) => (s.x + 0.5 > S / 2 ? 1 : 0);

/** How a speaker's bubble sits beside another one on the same trip: the side it opens to (1: left)
 *  and how many slots it may take. */
interface Pair {
  bs: number;
  room: number;
}
/** The fewest slots a bubble beside another may have: a few short lines. */
const ROOM = 8;
/**
 * Who speaks on trip `c` in plan `p`, with the voice each one stands for. Two speakers share the
 * street: it is split halfway between them and each bubble opens toward the roomier side of its
 * own half. When either half is too small, only the first voice speaks in this plan (on the ad's
 * trip, the agent it won); the other still says it when pointed at.
 */
function speakersIn(p: Plan, c: Condition): { i: number; g: number; pair: Pair | null }[] {
  const all = p.speakers[c].map((i, g) => ({ i, g })).filter((s) => s.i >= 0);
  if (all.length < 2) return all.map((s) => ({ ...s, pair: null }));
  const [a, b] = [...all].sort((u, v) => p.at[c][u.i].x - p.at[c][v.i].x);
  const xa = p.at[c][a.i].x,
    xb = p.at[c][b.i].x;
  const mid = (xa + 1 + xb) / 2;
  const pa = { left: xa + 1, right: mid - xa };
  const pb = { left: xb + 1 - mid, right: p.S - xb };
  const A: Pair = pa.left >= pa.right ? { bs: 1, room: pa.left } : { bs: 0, room: pa.right };
  const B: Pair = pb.right >= pb.left ? { bs: 0, room: pb.right } : { bs: 1, room: pb.left };
  if (Math.min(A.room, B.room) < ROOM) return [{ ...all[0], pair: null }];
  return [
    { ...a, pair: A },
    { ...b, pair: B },
  ].sort((u, v) => u.g - v.g);
}

export function Trips({ run: r, open = null, onOpen, label }: TripsProps) {
  const box = useRef<HTMLDivElement>(null);
  const n = r.agents.length;
  const shops = useMemo(() => shopsOf(r), [r]);
  const says = useMemo(
    () =>
      Object.fromEntries(conditions.map((c) => [c, r.agents.map((_, i) => chooses(r, i, c, { voice: "you" }))])) as Record<
        Condition,
        Line[]
      >,
    [r],
  );
  const voices = useMemo(() => voicesOf(r, says), [r, says]);
  // every lot at least four slots, so a shop's name ("Corriemoor") never runs into the next one
  const wide = useMemo(() => plan(r, shops, [2, 3], 4, 37, voices), [r, shops, voices]);
  const narrow = useMemo(() => plan(r, shops, [4, 5, 6], 4, 20, voices), [r, shops, voices]);
  const { won, lost } = useMemo(() => movers(r), [r]);
  const wonSet = useMemo(() => new Set(won), [won]);
  const lostSet = useMemo(() => new Set(lost), [lost]);
  const brand = r.brand.brand;
  const lines = useMemo(
    () =>
      Object.fromEntries(conditions.map((c) => [c, r.agents.map((_, i) => toYou(decisionLine(r, i, c), brand))])) as Record<
        Condition,
        string[]
      >,
    [r, brand],
  );
  // Left to right along each trip: shop by shop, then down each column of the crowd.
  const order = useMemo(
    () =>
      Object.fromEntries(
        conditions.map((c) => [
          c,
          r.agents
            .map((_, i) => i)
            .sort((a, b) => wide.at[c][a].x - wide.at[c][b].x || wide.at[c][a].y - wide.at[c][b].y),
        ]),
      ) as Record<Condition, number[]>,
    [r, wide],
  );
  const timing = useMemo(
    () =>
      Object.fromEntries(
        conditions.map((c) => [
          c,
          r.agents.map((_, i) => {
            const at = decidesAt(r, i, c);
            const walk = walkFor(wide.wait[i], wide.at[c][i]);
            return { at, walk };
          }),
        ]),
      ) as Record<Condition, { at: number; walk: number }[]>,
    [r, wide],
  );
  const times = useMemo(
    () => conditions.flatMap((c) => timing[c].map((t) => t.at)).sort((a, b) => a - b),
    [timing],
  );
  const now = useClock(times, box);
  const settled = now === Infinity;
  // Two bubbles side by side each keep to half the street; when one of them wraps to a second
  // line, its trip gets more room over the crowd. Measured after mount and on every resize, so
  // what the server drew stays the first frame.
  const [tall, setTall] = useState(false);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const check = () => {
      const pairs = [...node.querySelectorAll<HTMLElement>(".lab-say.is-pair-wide")].filter((e) => e.offsetParent !== null);
      setTall(pairs.some((e) => e.offsetHeight > parseFloat(getComputedStyle(e).lineHeight) * 1.5 + 14));
    };
    check();
    const seen = new ResizeObserver(check);
    seen.observe(node);
    return () => seen.disconnect();
  }, [r]);
  const decided = (i: number, c: Condition) => settled || timing[c][i].at <= now;

  // The keyboard's place: one agent on one trip. It starts at the first agent speaking for the ad's trip.
  const home = useMemo(() => {
    const first = wide.speakers.sponsored.find((i) => i >= 0) ?? order.sponsored[order.sponsored.length - 1];
    return { c: 2, i: first };
  }, [order, wide]);
  const [focus, setFocus] = useState(home);
  const [hover, setHover] = useState<{ c: number; i: number } | null>(null);
  const [inside, setInside] = useState(false);
  useEffect(() => {
    setFocus(home);
    setHover(null);
  }, [home]);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const shown = hover ?? (inside ? focus : null);

  function move(e: KeyboardEvent) {
    const c = conditions[focus.c];
    const along = order[c];
    const k = along.indexOf(focus.i);
    let next: { c: number; i: number } | null = null;
    if (e.key === "ArrowLeft") next = { c: focus.c, i: along[Math.max(0, k - 1)] };
    if (e.key === "ArrowRight") next = { c: focus.c, i: along[Math.min(along.length - 1, k + 1)] };
    if (e.key === "ArrowUp") next = { c: Math.max(0, focus.c - 1), i: focus.i };
    if (e.key === "ArrowDown") next = { c: Math.min(conditions.length - 1, focus.c + 1), i: focus.i };
    if (e.key === "Home") next = { c: focus.c, i: along[0] };
    if (e.key === "End") next = { c: focus.c, i: along[along.length - 1] };
    if (!next) return;
    e.preventDefault();
    setFocus(next);
    buttons.current.get(`${next.c}.${next.i}`)?.focus();
  }

  const plans = (p: Plan, tag: string) => ({ [`--S-${tag}`]: p.S, [`--D-${tag}`]: p.D });
  const street = { ...plans(wide, "wide"), ...plans(narrow, "narrow") } as CSSProperties;
  const lotAt = (k: number) =>
    ({
      "--l-wide": wide.lots[k].l,
      "--w-wide": wide.lots[k].w,
      "--l-narrow": narrow.lots[k].l,
      "--w-narrow": narrow.lots[k].w,
    }) as CSSProperties;

  /** What agent `i` says on trip `c`, hung over its head in each plan (`w` and `v` say who stands
   *  where; `pw` and `pv` how it sits beside another bubble in each plan, when it does). */
  const bubble = (key: string, line: Line, w: Spot, v: Spot, cls: string, style?: CSSProperties, pw?: Pair | null, pv?: Pair | null) => (
    <span
      key={key}
      className={`lab-say${line.won ? " is-won" : ""}${pw ? " is-pair-wide" : ""}${pv ? " is-pair-narrow" : ""} ${cls}`}
      style={
        {
          "--bx-wide": w.x,
          "--by-wide": w.y,
          "--bs-wide": pw ? pw.bs : sideOf(w, wide.S),
          "--room-wide": pw?.room ?? 0,
          "--bx-narrow": v.x,
          "--by-narrow": v.y,
          "--bs-narrow": pv ? pv.bs : sideOf(v, narrow.S),
          "--room-narrow": pv?.room ?? 0,
          ...style,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {line.text}
    </span>
  );
  /** A trip's speakers, in each plan, each once it has got to its shop. */
  const speak = (c: Condition) => {
    const sw = speakersIn(wide, c),
      sn = speakersIn(narrow, c);
    const groups = [...new Set([...sw, ...sn].map((x) => x.g))].sort((a, b) => a - b);
    const up = (i: number) => `is-speaker${decided(i, c) ? " is-up" : ""}`;
    const delay = (i: number) => ({ "--delay": `${timing[c][i].walk + 80}ms` }) as CSSProperties;
    return groups.flatMap((g) => {
      const w = sw.find((x) => x.g === g),
        v = sn.find((x) => x.g === g);
      if (w && v && w.i === v.i)
        return [bubble(`say-${g}`, says[c][w.i], wide.at[c][w.i], narrow.at[c][w.i], up(w.i), delay(w.i), w.pair, v.pair)];
      return [
        ...(w ? [bubble(`say-${g}-wide`, says[c][w.i], wide.at[c][w.i], wide.at[c][w.i], `${up(w.i)} is-wide`, delay(w.i), w.pair, null)] : []),
        ...(v ? [bubble(`say-${g}-narrow`, says[c][v.i], narrow.at[c][v.i], narrow.at[c][v.i], `${up(v.i)} is-narrow`, delay(v.i), null, v.pair)] : []),
      ];
    });
  };

  return (
    <div
      ref={box}
      className="lab-trips"
      role="group"
      aria-label={label ?? `${n} made-up agents shopping three times for “${r.task.ask}”`}
    >
      <div
        className={`lab-trips-rows${shown ? " is-pointing" : ""}`}
        onKeyDown={move}
        onFocus={() => setInside(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setInside(false);
        }}
        onPointerLeave={() => setHover(null)}
      >
        {conditions.map((c, row) => {
          const chose = r.results[c].chose;
          const name = rowName(r, c);
          const two = [
            speakersIn(wide, c).length > 1 ? ` has-two-wide${tall ? " is-tall" : ""}` : "",
            speakersIn(narrow, c).length > 1 ? " has-two-narrow" : "",
          ].join("");
          const pointed = shown && decided(shown.i, c) ? shown.i : -1;
          return (
            <div
              key={c}
              className={`lab-trip is-${c}${two}`}
              role="group"
              aria-label={`${name}: ${chose} of ${n} chose you.`}
            >
              <p className="lab-trip-name" aria-hidden="true">
                {name}
              </p>
              <div className="lab-street" style={street}>
                {speak(c)}
                {/* the agent pointed at, saying what it decided on this trip */}
                {pointed >= 0 && bubble(`at-${pointed}`, says[c][pointed], wide.at[c][pointed], narrow.at[c][pointed], "is-pointed")}
                {order[c].map((i) => {
                  const done = decided(i, c);
                  const d = r.results[c].decisions[i];
                  const mine = d.chose === r.brand.id;
                  const lostHere = c === "sponsored" && lostSet.has(i);
                  // at your shop it faces you, in ink; at another's it has turned its back on you,
                  // whether or not it shortlisted you
                  const state: AgentState = !done ? "working" : d.outcome === "chose" ? "chose" : "out";
                  const w = wide.at[c][i],
                    v = narrow.at[c][i];
                  const ww = wide.wait[i],
                    vw = narrow.wait[i];
                  const t = timing[c][i];
                  const isOpen = open?.i === i && open.c === c;
                  const cls = [
                    "lab-agent",
                    done ? "" : "is-waiting",
                    done && c === "sponsored" && mine && wonSet.has(i) ? "is-won" : "",
                    shown?.i === i ? "is-agent" : "",
                    shown?.i === i && shown.c === row ? "is-on" : "",
                    isOpen ? "is-open" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <button
                      key={i}
                      type="button"
                      ref={(el) => {
                        if (el) buttons.current.set(`${row}.${i}`, el);
                        else buttons.current.delete(`${row}.${i}`);
                      }}
                      className={cls}
                      style={
                        {
                          "--x-wide": w.x,
                          "--y-wide": w.y,
                          "--qx-wide": px(ww.x),
                          "--qy-wide": px(ww.y),
                          "--x-narrow": v.x,
                          "--y-narrow": v.y,
                          "--qx-narrow": px(vw.x),
                          "--qy-narrow": px(vw.y),
                          "--walk": `${t.walk}ms`,
                          "--steps": Math.max(3, Math.round(t.walk / 70)),
                        } as CSSProperties
                      }
                      tabIndex={focus.c === row && focus.i === i ? 0 : -1}
                      aria-label={done ? lines[c][i] : `Agent ${r.agents[i].n} is still deciding.`}
                      aria-pressed={onOpen ? isOpen : undefined}
                      onPointerEnter={() => setHover({ c: row, i })}
                      onFocus={() => setFocus({ c: row, i })}
                      onClick={() => onOpen?.(i, c)}
                    >
                      <AgentMark state={state} lost={done && lostHere} />
                    </button>
                  );
                })}
                {/* each shop's name under its crowd, once, under the last trip: a shop keeps its
                    place on every trip, so its name there names its crowd on all three */}
                {row === conditions.length - 1 &&
                  shops.map((s, k) => (
                    <span key={s.id} className={`lab-lot-name${s.mine ? " is-mine" : ""}`} style={lotAt(k)} aria-hidden="true">
                      {s.name}
                    </span>
                  ))}
              </div>
              <p className="lab-trip-count" aria-hidden="true">
                <span className="lab-trip-n">{chose}</span>
                <span className="lab-trip-say">chose you</span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
