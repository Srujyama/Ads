// The home's first screen: the street where shopping agents line up at Eyeball's booth, are
// handed your offer, say what they decided (street.ts, in words from the run) and go into the
// shop they chose. Over the street's sky, the answer and what to do, nothing else. Along the
// bottom of the street, the tally: one mark for each of the 40 agents, gathered by the shop each
// one went into, each drawn as that agent in the street (its build and colour, AgentMark `look`).
// In yours, the ones that chose you on your facts alone, carrying your bag, then the ones your
// offer won, standing together on the headline's green, each run with its count under it;
// another shop's marks are faded and carry only its name, so no other number stands beside the
// headline's.
// One short line under it names the agent the paid offer lost you. As an agent goes in at a door
// in the street, its mark answers. Point at a mark and that agent shows in the street with its
// decision; click it and its whole decision opens.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject } from "react";
import { AgentMark } from "../parts/AgentMark";
import { AgentTrace } from "../parts/AgentTrace";
import { applyLight } from "../parts/light";
import { shadeOf } from "./looks.js";
import { said, streetRun, type Group, type StreetRun, type Walker } from "./run";
import type { Box, Street } from "./street";

/** Where the words sit over the street's sky (home.css uses the same numbers). */
const WIDE = "(min-width: 1280px) and (min-height: 760px)";
/** A tally's group: a little room after every fifth mark. */
const GROUP = 5;
/** How long a mark answers its agent going in at a door, in ms (home.css hm-in). */
const ANSWER = 900;

/** A group's marks in fives; the ones your offer won stand together, never split by a gap. */
const fives = (g: Group): Walker[][] =>
  g.kind === "won" ? [g.walkers] : Array.from({ length: Math.ceil(g.walkers.length / GROUP) }, (_, f) => g.walkers.slice(f * GROUP, f * GROUP + GROUP));

/** The tally: every agent in the street as a mark, gathered by the shop it went into, yours first. */
function Tally({
  s,
  pointed,
  open,
  onPoint,
  onOpen,
  buttons,
}: {
  s: StreetRun;
  pointed: number | null;
  open: number | null;
  onPoint: (i: number | null) => void;
  onOpen: (i: number) => void;
  buttons: MutableRefObject<(HTMLButtonElement | null)[]>;
}) {
  const n = s.tally.length;
  const place = useMemo(() => new Map(s.tally.map((w, k) => [w.i, k])), [s]);
  const [focus, setFocus] = useState(() => Math.max(0, s.tally.findIndex((w) => w.kind === "won")));

  function keys(e: KeyboardEvent) {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
    let next: number | null = null;
    if (e.key in step) next = focus + step[e.key];
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = n - 1;
    if (next === null) return;
    e.preventDefault();
    next = Math.max(0, Math.min(n - 1, next));
    setFocus(next);
    buttons.current[next]?.focus();
  }

  return (
    <div className="hm-tally">
      <div
        className="hm-marks"
        role="group"
        aria-label={`The ${n} agents, one mark each, by the shop each one chose.`}
        onKeyDown={keys}
        onPointerLeave={() => onPoint(null)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onPoint(null);
        }}
      >
        {s.shops.map((shop) => (
          <div className={`hm-shop${shop.mine ? " is-mine" : ""}`} data-shop={shop.id} key={shop.id}>
            {shop.groups.map((g) => (
              <div className={`hm-group is-${g.kind}`} key={g.kind}>
                <div className="hm-group-marks">
                  {fives(g).map((five, f) => (
                    <span className="hm-five" key={f}>
                      {five.map((w) => {
                        const k = place.get(w.i) ?? 0;
                        const outcome = s.run.results.sponsored.decisions[w.i].outcome;
                        const cls = ["hm-m", `is-${w.kind}`, pointed === w.i ? "is-on" : "", open === w.i ? "is-open" : ""].filter(Boolean).join(" ");
                        return (
                          <button
                            key={w.i}
                            type="button"
                            ref={(el) => {
                              buttons.current[k] = el;
                            }}
                            className={cls}
                            tabIndex={focus === k ? 0 : -1}
                            aria-label={said(w)}
                            aria-expanded={open === w.i}
                            onPointerEnter={() => onPoint(w.i)}
                            onFocus={() => {
                              setFocus(k);
                              onPoint(w.i);
                            }}
                            onClick={() => onOpen(w.i)}
                          >
                            <AgentMark
                              state={w.mine ? "chose" : outcome === "out" ? "out" : "passed"}
                              lost={w.kind === "lost"}
                              look={{ cares: w.cares, tint: shadeOf(w.n) }}
                            />
                          </button>
                        );
                      })}
                    </span>
                  ))}
                </div>
                <p className="hm-shop-say">
                  {g.n !== null && <b className="hm-shop-n">{g.n}</b>}
                  {g.n !== null ? ` ${g.say}` : g.say}
                </p>
              </div>
            ))}
          </div>
        ))}
      </div>
      {s.line && <p className="hm-say">{s.line}</p>}
    </div>
  );
}

/** The boxes a block of words takes on screen, line by line, from the canvas's top left. */
function linesOf(el: Element | null | undefined, from: DOMRect): Box[] {
  if (!el) return [];
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = [...range.getClientRects()];
  range.detach();
  const all = rects.length ? rects : [el.getBoundingClientRect()];
  return all
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ left: r.left - from.left, top: r.top - from.top, right: r.right - from.left, bottom: r.bottom - from.top }));
}

export function Hero() {
  const s = useMemo(() => streetRun(), []);
  const hero = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const offer = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const street = useRef<Street | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [pointed, setPointed] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  // the light the street is drawn in (?light=dusk…): the words over its sky change with it at once,
  // before the street itself has loaded; and while the street is under the bar at the top of the
  // screen, the bar takes its sky (home.css)
  useEffect(() => {
    applyLight();
    const root = document.documentElement;
    const under = () => {
      const box = hero.current?.getBoundingClientRect();
      root.toggleAttribute("data-under-sky", !!box && box.bottom > 72);
    };
    under();
    addEventListener("scroll", under, { passive: true });
    addEventListener("resize", under);
    return () => {
      removeEventListener("scroll", under);
      removeEventListener("resize", under);
      root.removeAttribute("data-under-sky");
    };
  }, []);

  useEffect(() => {
    let gone = false;
    let width = 0;
    let was = "";
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // an agent went in at a door: its mark in the tally answers
    const place = new Map(s.tally.map((w, k) => [w.i, k]));
    const answers = new Set<number>();
    const answer = (i: number) => {
      const el = buttons.current[place.get(i) ?? -1];
      if (!el) return;
      el.removeAttribute("data-in");
      void el.offsetWidth;
      el.setAttribute("data-in", "");
      const t = window.setTimeout(() => {
        el.removeAttribute("data-in");
        answers.delete(t);
      }, ANSWER);
      answers.add(t);
    };
    // the same rule as the stylesheet: the words over the street's sky on a screen big enough to
    // hold both; otherwise the words, then the street in its own box
    const modeNow = () => (matchMedia(WIDE).matches ? "wide" : innerWidth >= 760 ? "mid" : "narrow");
    async function openIt() {
      const { openStreet } = await import("./street");
      // the words over the sky and the bubbles are measured: wait for their type
      await document.fonts?.ready;
      if (gone || !canvas.current || !layer.current || !stage.current) return;
      street.current?.destroy();
      const box = canvas.current.getBoundingClientRect();
      width = box.width;
      const mode = modeNow();
      was = mode;
      const c = copy.current;
      // the words over the sky, line by line: the roofs have to pass under every one
      const words =
        mode === "wide" && c
          ? [
              ...linesOf(c.querySelector(".hm-title"), box),
              ...linesOf(c.querySelector(".hm-lead"), box),
              ...[...c.querySelectorAll(".hm-acts > *")].map((el) => linesOf(el, box)[0]).filter((b): b is Box => !!b),
            ]
          : undefined;
      street.current = openStreet({
        canvas: canvas.current,
        layer: layer.current,
        offer: offer.current,
        walkers: s.walkers,
        mode,
        reduce,
        words,
        eye: { give: s.give, none: s.none },
        onPick: (i) => setOpen(i),
        onEnter: answer,
        say: said,
      });
    }
    void openIt();
    let timer = 0;
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!stage.current) return;
        if (modeNow() !== was || Math.abs(stage.current.getBoundingClientRect().width - width) > 40) void openIt();
      }, 200);
    };
    addEventListener("resize", onResize);
    return () => {
      gone = true;
      clearTimeout(timer);
      for (const t of answers) clearTimeout(t);
      removeEventListener("resize", onResize);
      street.current?.destroy();
      street.current = null;
    };
  }, [s]);

  // the street holds still on the agent the visitor points at, or has open
  useEffect(() => {
    street.current?.spotlight(open ?? pointed, open !== null);
  }, [open, pointed]);

  const close = () => {
    const k = s.tally.findIndex((w) => w.i === open);
    setOpen(null);
    if (k >= 0) buttons.current[k]?.focus();
  };

  const claim = s.run.brand.claims[0];
  const went = s.shops.map((x) => (x.mine ? `${x.n} went into yours` : `${x.n} into ${x.name}`)).join(", ");
  return (
    <section className={`hm-hero${open !== null ? " is-open" : ""}`} ref={hero} aria-labelledby="hm-title">
      <div className="hm-stage" ref={stage}>
        <canvas
          className="hm-street"
          ref={canvas}
          role="img"
          aria-label={`A street of shoe shops, yours among them. Shopping agents a person sent stop at Eyeball's booth, are handed your offer labelled as paid, then go into the shop each one chose: ${went}. Crawlers and bots go by on the road and get nothing.`}
        />
        <div className="hm-layer" ref={layer} aria-hidden="true" />
        <div className="hm-offer" ref={offer} hidden aria-hidden="true">
          <p className="hm-offer-who">Your sponsored offer</p>
          <p className="hm-offer-claim">“{claim.text}”</p>
          <p className="hm-offer-deal">{s.run.brand.deal.text}</p>
        </div>
      </div>

      <div className="hm-copy" ref={copy}>
        <h1 className="hm-title" id="hm-title">
          {`${s.chose} of ${s.agents} shopping agents chose ${s.yours}. `}
          <span className="hm-beat">
            Your offer won <b>{s.won}</b> of them.
          </span>
        </h1>
        <p className="hm-lead">{`Eyeball hands your offer to the AI shopping agents people send, and shows you which ones it won. ${s.madeUp}`}</p>
        <div className="hm-acts">
          <a className="e-btn is-large" href="/pilot">
            Start a pilot
          </a>
          <a className="e-btn is-large is-quiet" href="/lab">
            Run the test yourself
          </a>
        </div>
      </div>

      <Tally
        s={s}
        pointed={pointed}
        open={open}
        onPoint={setPointed}
        onOpen={(i) => setOpen(open === i ? null : i)}
        buttons={buttons}
      />

      {open !== null && (
        <div className="hm-open">
          <AgentTrace run={s.run} i={open} onClose={close} />
        </div>
      )}
    </section>
  );
}
