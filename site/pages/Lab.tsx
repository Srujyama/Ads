"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Closing, PageHead, Sec } from "../Page";
import { checksOut, conditions, defaults, effects, type Condition, type Run, type Settings } from "../lab/model";
import { tasks } from "../lab/tasks";
import { Receipt } from "../lab/Receipt";
import type { Room } from "../lab/street";
import { Trips } from "../lab/Trips";
import {
  agentsTitle,
  claimsOf,
  claimsTitle,
  headline,
  lead,
  madeUp,
  movedWords,
  readingWords,
  rowName,
  streetLabel,
  taskWord,
  tripStarts,
  tripsTitle,
} from "../lab/words";
import { AgentTrace } from "../parts/AgentTrace";
import { OfferCard } from "../parts/OfferCard";
import { labRun, settingsKey, siteSettings, useLabRun } from "../parts/useLabRun";
import { StreetScene } from "./StreetScene";

/** The site's one result: trail shoes, Fennick, seed 7, 40 agents, with its deal. */
const FIRST = siteSettings(true);
const FIRST_KEY = settingsKey(FIRST);

/* ---------- the street, and the trips it can show ---------- */

/**
 * The three trips the same agents made, each with how many chose you. Pick one and the street
 * shows it: the agents whose minds it changes walk over to their new shops.
 */
function Picks({ run: r, trip, onPick }: { run: Run; trip: Condition; onPick: (c: Condition) => void }) {
  return (
    <div className="lab-picks" role="radiogroup" aria-labelledby="lab-picks-title">
      <p className="lab-picks-head" aria-hidden="true">
        <span className="lab-picks-title">{tripsTitle(r)}</span>
        <span className="lab-picks-unit">Chose you</span>
      </p>
      <span className="sr-only" id="lab-picks-title">
        {tripsTitle(r)}, and how many chose you
      </span>
      {conditions.map((c) => (
        <label key={c} className={`lab-pick${c === trip ? " is-on" : ""}`}>
          <input type="radio" name="lab-trip" checked={c === trip} onChange={() => onPick(c)} />
          <span className="lab-pick-name">{rowName(r, c)}</span>
          <span className="lab-pick-n">{r.results[c].chose}</span>
        </label>
      ))}
    </div>
  );
}

/* ---------- the settings ---------- */

function Choice({
  name,
  checked,
  onPick,
  children,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  children: string;
}) {
  return (
    <label className="lab-opt">
      <input type="radio" name={name} checked={checked} onChange={onPick} />
      <span>{children}</span>
    </label>
  );
}

/**
 * The settings as three sentences you finish by picking a word: what they shop for, who you are,
 * your deal. Then other agents, or the first run again.
 */
function Panel({
  run: r,
  changed,
  onTask,
  onBrand,
  onDeal,
  onReseed,
  onReset,
}: {
  run: Run;
  changed: boolean;
  onTask: (id: string) => void;
  onBrand: (id: string) => void;
  onDeal: (on: boolean) => void;
  onReseed: () => void;
  onReset: () => void;
}) {
  return (
    <div className="lab-panel" role="group" aria-label="Change the test">
      <div className="lab-set" role="radiogroup" aria-labelledby="lab-set-task">
        <span className="lab-set-name" id="lab-set-task">
          They’re shopping for
        </span>
        <span className="lab-opts">
          {tasks.map((t) => (
            <Choice key={t.id} name="lab-task" checked={t.id === r.task.id} onPick={() => onTask(t.id)}>
              {taskWord(t).toLowerCase()}
            </Choice>
          ))}
        </span>
        {/* what every agent was asked, in its person's words */}
        <p className="lab-ask">“{r.task.ask}”</p>
      </div>
      <div className="lab-set" role="radiogroup" aria-labelledby="lab-set-brand">
        <span className="lab-set-name" id="lab-set-brand">
          You’re
        </span>
        <span className="lab-opts">
          {r.task.products.map((p) => (
            <Choice key={p.id} name="lab-brand" checked={p.id === r.brand.id} onPick={() => onBrand(p.id)}>
              {p.brand}
            </Choice>
          ))}
        </span>
      </div>
      <div className="lab-set" role="radiogroup" aria-labelledby="lab-set-deal">
        <span className="lab-set-name" id="lab-set-deal">
          Your ad comes with
        </span>
        <span className="lab-opts">
          <Choice name="lab-deal" checked={r.settings.deal} onPick={() => onDeal(true)}>
            {r.brand.deal.text}
          </Choice>
          <Choice name="lab-deal" checked={!r.settings.deal} onPick={() => onDeal(false)}>
            no deal
          </Choice>
        </span>
      </div>
      <p className="lab-again">
        <button type="button" className="lab-link" onClick={onReseed}>
          Try {r.agents.length} other agents
        </button>
        {changed && (
          <button type="button" className="lab-link" onClick={onReset}>
            Start over
          </button>
        )}
      </p>
    </div>
  );
}

/* ---------- what each claim did ---------- */

/** Beside one line of the offer: what it did, and the switch that changes it. */
function Side({
  moved,
  name,
  question,
  yes,
  no,
  on,
  set,
}: {
  moved: { n: number; say: string; cost: boolean };
  name: string;
  question: string;
  yes: string;
  no: string;
  on: boolean;
  set: (on: boolean) => void;
}) {
  return (
    <span className="lab-side">
      <span className={`lab-moved${moved.cost ? " is-cost" : ""}`}>
        <span className="lab-moved-n">{moved.n}</span>
        <span className="lab-moved-say">{moved.say}</span>
      </span>
      <span className="lab-src" role="radiogroup" aria-label={question}>
        <Choice name={name} checked={on} onPick={() => set(true)}>
          {yes}
        </Choice>
        <Choice name={name} checked={!on} onPick={() => set(false)}>
          {no}
        </Choice>
      </span>
    </span>
  );
}

/* ---------- the page ---------- */

/** Where the street's agents walk over from: the same agents as they stood before the last change. */
interface Walk {
  /** Counts the changes, so the street plays each one once. */
  n: number;
  from: { settings: Settings; trip: Condition } | null;
}

export default function Lab() {
  const [settings, setSettings] = useState<Settings>(FIRST);
  const [trip, setTrip] = useState<Condition>("sponsored");
  const [walk, setWalk] = useState<Walk>({ n: 0, from: null });
  const [open, setOpen] = useState<{ i: number; c: Condition } | null>(null);
  const [said, setSaid] = useState("");
  const r = useLabRun(settings);
  const eff = useMemo(() => effects(r), [r]);
  const head = headline(r);
  const key = settingsKey(settings);
  const board = useRef<HTMLDivElement>(null);
  const trace = useRef<HTMLDivElement>(null);
  const announced = useRef(FIRST_KEY);

  // Show another trip: the agents walk over from where they stood on this one.
  const show = (next: Condition) => {
    if (next === trip) return;
    setWalk((w) => ({ n: w.n + 1, from: { settings, trip } }));
    setTrip(next);
  };
  // Every change is a new run. The same agents (same task, brand and seed) walk over from where
  // they stood; other agents, or another task's shops, come down the street afresh.
  const change = (next: Settings, keepOpen: boolean) => {
    const same = next.task === settings.task && next.brand === settings.brand && next.seed === settings.seed && next.agents === settings.agents;
    setWalk((w) => ({ n: w.n + 1, from: same ? { settings, trip } : null }));
    setSettings(next);
    if (!keepOpen) setOpen(null);
  };
  const onTask = (id: string) => {
    if (id !== settings.task) change({ ...defaults(id), deal: settings.deal, seed: settings.seed }, false);
  };
  const onBrand = (id: string) => {
    if (id !== settings.brand) change({ ...settings, brand: id, checks: {} }, false);
  };
  const onDeal = (deal: boolean) => {
    if (deal !== settings.deal) change({ ...settings, deal }, true);
  };
  const onCheck = (id: string, ok: boolean) => change({ ...settings, checks: { ...settings.checks, [id]: ok } }, true);
  const reseed = () => change({ ...settings, seed: settings.seed + 1 }, false);
  const reset = () => {
    change(FIRST, false);
    setTrip("sponsored");
  };

  const close = useCallback(() => {
    // Back to the agent that was opened, so the keyboard carries on from there.
    const mark = board.current?.querySelector<HTMLButtonElement>(".lab-agent.is-open");
    setOpen(null);
    mark?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const node = trace.current;
    if (node) {
      const box = node.getBoundingClientRect();
      if (box.top > innerHeight - 160 || box.bottom > innerHeight) {
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        node.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
      }
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, close]);

  // Say the new answer to screen readers when the visitor changes the run (never on load).
  useEffect(() => {
    if (announced.current === key) return;
    announced.current = key;
    setSaid(`${head.title} ${head.beat}`);
  }, [key, head.title, head.beat]);

  const b = r.brand;
  const before = walk.from ? labRun(walk.from.settings) : null;
  const fromTrip = walk.from?.trip ?? trip;
  const yours = r.results[trip].chose;

  return (
    <div className="lab">
      {/* The answer, then the street where the same agents shopped: the trip it shows picked
          beside it, then the settings that change the run. */}
      <PageHead title={head.title} beat={head.beat} lead={lead()}>
        <section className="lab-shop" aria-label="The agents at the shops they chose">
          <Picks run={r} trip={trip} onPick={show} />
          <StreetScene
            name={`lab-${walk.n}`}
            className="lab-scene"
            start="view"
            build={() =>
              import("../lab/street").then(
                (m) => (room: Room) => m.labStreet({ ...room, run: r, trip, from: before ? { run: before, trip: fromTrip } : null }),
              )
            }
            label={streetLabel(r, trip)}
          >
            <p className="scn-tag lab-door" data-tag="door">
              {yours ? (
                <>
                  <b>{yours}</b> chose you
                </>
              ) : (
                <b>Nobody chose you</b>
              )}
            </p>
          </StreetScene>
          <p className="lab-madeup">{madeUp(r)}</p>
        </section>
        <Panel
          run={r}
          changed={key !== FIRST_KEY || trip !== "sponsored"}
          onTask={onTask}
          onBrand={onBrand}
          onDeal={onDeal}
          onReseed={reseed}
          onReset={reset}
        />
      </PageHead>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>

      <Sec title={agentsTitle(r)} id="agents">
        {/* One figure per agent, under the shop it chose on each trip; click one for its decision. */}
        <div className="lab-rows" ref={board}>
          <Trips
            key={key}
            run={r}
            open={open}
            onOpen={(i, c) => setOpen({ i, c })}
            label={`${r.agents.length} made-up AI shopping agents, each sent three times for “${r.task.ask}”`}
          />
        </div>
        {open && (
          <div className="lab-trace" ref={trace}>
            <AgentTrace run={r} i={open.i} condition={open.c} onClose={close} ways={tripStarts} />
          </div>
        )}
        <div className="lab-how">
          <div className="prose">
            <p>Each agent rules out anything over budget, or missing something it was asked for.</p>
            <p>
              It scores the rest on price, fit and reviews, leaning on what it cares about most. Its top three make its
              shortlist, and it chooses the first.
            </p>
          </div>
          <div className="prose">
            <p>A fact counts only if its source checks out. One that doesn’t costs you some trust.</p>
            <p>
              Marked as an ad, the same facts count a little less with agents wary of ads. So the label alone never wins
              you an agent. Only a real deal can.
            </p>
          </div>
        </div>
      </Sec>

      <Sec title={claimsTitle(r, eff)} id="claims">
        <OfferCard
          className="lab-offer"
          brand={b.brand}
          product={`${b.brand} ${b.name}`}
          price={`$${b.price}`}
          label="Your offer, claim by claim, with what each claim did"
          claims={claimsOf(r).map((c) => {
            const ok = checksOut(r.settings, c);
            const m = eff.claims.find((x) => x.claim.id === c.id)?.moved ?? 0;
            return {
              id: c.id,
              text: c.text,
              source: c.source,
              checks: ok,
              aside: (
                <Side
                  moved={movedWords(m, "claim")}
                  name={`lab-src-${c.id}`}
                  question={`Does the source for “${c.text}” check out?`}
                  yes="Checks out"
                  no="Doesn’t"
                  on={ok}
                  set={(v) => onCheck(c.id, v)}
                />
              ),
            };
          })}
          terms={
            <>
              <span className={`lab-terms-text${r.settings.deal ? "" : " is-none"}`}>
                {r.settings.deal ? b.deal.text : `${b.deal.text}, left out of this offer.`}
              </span>
              <Side
                moved={movedWords(eff.deal, r.settings.deal ? "deal on" : "deal off")}
                name="lab-terms"
                question={`Is your deal, ${b.deal.text.toLowerCase()}, in the offer?`}
                yes="In the offer"
                no="Left out"
                on={r.settings.deal}
                set={onDeal}
              />
            </>
          }
          note={readingWords(r).map((line) => (
            <span className="lab-note" key={line}>
              {line}
            </span>
          ))}
        />
      </Sec>

      <Sec title="Sign this result. Then try to change it." id="sign">
        <Receipt run={r} />
      </Sec>

      <Closing title="Test your own ad the same three ways." note="Bring one product and one shopping task." />
    </div>
  );
}
