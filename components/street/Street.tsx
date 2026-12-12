"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { simulateDay, summarise, clock } from "@/lib/eyeball/sim";
import { AGENTS, TERMS_DEFAULT } from "@/lib/eyeball/world";
import { Odometer } from "../Odometer";
import * as art from "./art";
import * as px from "./pixel";
import { Street as Sim } from "./engine";
import s from "./street.module.css";

const TOLLS = [0.02, 0.04, 0.08, 0.12, 0.16, 0.2, 0.3, 0.45, 0.6];

function cents(n: number) {
  return n < 1 ? `${Math.round(n * 100)}¢` : `$${n.toFixed(2)}`;
}

/** What the toll-paying agents do at this price, in their own terms. */
function reaction(toll: number): string {
  const ferry = AGENTS.find((a) => a.id === "ferry")!;
  const quill = AGENTS.find((a) => a.id === "quill")!;
  if (toll > quill.maxToll) return `At ${cents(toll)}, Ferry carries your listings instead, and Quill walks away.`;
  if (toll > ferry.maxToll) return `At ${cents(toll)}, Ferry would rather carry your listings than pay. Quill still pays.`;
  return `At ${cents(toll)}, Ferry and Quill pay to shop without listings.`;
}

export function StreetHero() {
  const router = useRouter();
  const [ti, setTi] = useState(2);
  const toll = TOLLS[ti];
  const terms = useMemo(() => ({ ...TERMS_DEFAULT, toll }), [toll]);
  const day = useMemo(() => simulateDay(terms), [terms]);
  const sum = useMemo(() => summarise(day), [day]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const bubbles = useRef<(HTMLDivElement | null)[]>([]);
  const sim = useRef<Sim | null>(null);
  const [paused, setPaused] = useState(false);
  const [fast, setFast] = useState(false);
  const [still, setStill] = useState(false);
  const [live, setLive] = useState({ n: 0, paid: 0, earned: 0, minute: 0 });
  const [said, setSaid] = useState("");
  const pausedRef = useRef(false);
  const fastRef = useRef(false);
  const termsRef = useRef(terms);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { fastRef.current = fast; }, [fast]);
  useEffect(() => { termsRef.current = terms; }, [terms]);
  useEffect(() => { sim.current?.retime(day); }, [day]);

  useEffect(() => {
    const cv = canvas.current!, el = box.current!;
    const c = cv.getContext("2d")!;
    const st = (sim.current ??= new Sim(day));
    const css = getComputedStyle(document.documentElement);
    art.FONT.d = css.getPropertyValue("--f-display").trim() || "sans-serif";
    art.FONT.t = css.getPropertyValue("--f-text").trim() || "sans-serif";
    art.FONT.m = css.getPropertyValue("--f-mono").trim() || "monospace";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) queueMicrotask(() => setStill(true));
    st.onEvent = (text) => setSaid(text);

    let w = 0, h = 0, dpr = 1, sc = 1, ox = 0, oy = 0;
    // pixel art: P device pixels per art pixel, always a whole number
    let P = 3, aw = 1, ah = 1, offX = 0, offY = 0;
    const artCv = document.createElement("canvas");
    const ac = artCv.getContext("2d")!;
    const still = document.createElement("canvas");
    const fit = () => {
      const r = el.getBoundingClientRect();
      w = r.width; h = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      let want: number, cx: number, gy: number;
      if (w < 760) {
        want = w / 780; cx = w * 0.5 - 1110 * want; gy = h - 44 * want;
      } else {
        want = Math.max(0.6, Math.min((w * 0.6) / 880, (h - 40) / 480));
        cx = w + 6 - 1600 * want; gy = h - 52 * want;
      }
      P = Math.max(2, Math.round(want * px.ART * dpr));
      sc = P / (px.ART * dpr);
      aw = Math.ceil((w * dpr) / P); ah = Math.ceil((h * dpr) / P);
      const ox0 = w < 760 ? w * 0.5 - 1110 * sc : w + 6 - 1600 * sc;
      offX = Math.round((ox0 * dpr) / P);
      offY = Math.round(((gy - art.GROUND * sc) * dpr) / P);
      void cx;
      ox = (offX * P) / dpr; oy = (offY * P) / dpr;
      artCv.width = aw; artCv.height = ah;
      still.width = aw; still.height = ah;
      const sctx = still.getContext("2d")!;
      sctx.setTransform(1, 0, 0, 1, offX, offY);
      px.paintStatic(sctx, -offX, -offY, aw, ah);
      st.spawnLeft = Math.min(-80, -ox / sc - 80);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);

    const toWorld = (cx: number, cy: number) => {
      const r = cv.getBoundingClientRect();
      return { x: (cx - r.left - ox) / sc, y: (cy - r.top - oy) / sc };
    };
    const onMove = (e: PointerEvent) => {
      const p = toWorld(e.clientX, e.clientY);
      st.pointer = { ...p, at: st.t };
      const a = st.hit(p.x, p.y);
      st.hover = a ? a.id : null;
      cv.style.cursor = a ? "pointer" : "default";
    };
    const onLeave = () => { st.hover = null; };
    const onClick = (e: PointerEvent) => {
      const p = toWorld(e.clientX, e.clientY);
      const a = st.hit(p.x, p.y);
      if (a) router.push(`/visits/${a.v.id}`);
    };
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerleave", onLeave);
    cv.addEventListener("click", onClick as EventListener);

    const draw = (blinkK: number) => {
      ac.setTransform(1, 0, 0, 1, 0, 0);
      ac.drawImage(still, 0, 0);
      ac.setTransform(1, 0, 0, 1, offX, offY);
      const scanning = st.actors.find((a) => a.phase === "scan");
      px.paintLive(ac, {
        door: st.door, slotFlash: st.slotFlash, toll: cents(termsRef.current.toll), homeGlow: st.homeGlow, parcel: st.parcel,
        look: st.look, open: st.open * blinkK, tone: st.tone, dilate: st.dilate,
        beam: scanning ? { x: scanning.x, k: st.beamK, tone: st.beamTone } : null, t: st.t,
      });
      for (const a of st.actors) {
        px.agent(ac, a.kind, a.x, a.y - a.hop, a.walk, a.alpha, a.badge, !!a.card, st.hover === a.id);
        if (st.hover === a.id) px.agentName(ac, a.kind, a.x, a.y, a.alpha, true);
      }
      for (const f of st.flies) {
        const p = Sim.flyAt(f);
        if (f.kind === "coin") px.coin(ac, p.x, p.y, st.t * 14);
        else px.card(ac, p.x, p.y, 1 - p.u * 0.6);
      }
      for (const sp of st.sparks) px.spark(ac, sp.x, sp.y, Math.min(1, sp.life * 1.6), sp.color);
      for (const f of st.floats) {
        if (f.life < 0.2) continue;
        const color = f.tone === "brass" ? "#f0cc7a" : f.tone === "iris" ? "#86dcc0" : "#e2695c";
        const tw = px.textWidth(f.text);
        px.text(ac, f.text, Math.round(f.x / px.ART - tw / 2), Math.round(f.y / px.ART), color);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.imageSmoothingEnabled = false;
      c.drawImage(artCv, 0, 0, aw * P, ah * P);

      // speech, as real text over the canvas
      const speakers = st.actors.filter((a) => a.bubble || st.hover === a.id).slice(-3);
      bubbles.current.forEach((b, i) => {
        if (!b) return;
        const a = speakers[i];
        if (!a) { b.style.opacity = "0"; return; }
        const hovered = st.hover === a.id && !a.bubble;
        const text = hovered ? `${AGENTS.find((x) => x.id === a.v.agentId)!.name}: ${a.v.task.text}, up to $${a.v.task.maxPrice}` : a.bubble!.text;
        if (b.dataset.text !== text) { b.dataset.text = text; b.textContent = text; }
        const life = hovered ? 1 : Math.min(1, a.bubble!.life * 2.5);
        const bx = ox + a.x * sc, by = oy + (a.y - a.hop - (a.card ? 136 : 104)) * sc;
        b.style.opacity = String(life);
        b.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px) translate(-50%, -100%) translateY(${Math.round((1 - life) * 6)}px)`;
        b.dataset.tone = a.v.state === "turned" ? "bad" : a.v.paidBy ? "paid" : "plain";
      });
    };

    let raf = 0, last = performance.now(), visible = true, uiClock = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let blinkK = 1;
      if (!pausedRef.current) {
        const n = fastRef.current ? 3 : 1;
        for (let i = 0; i < n; i++) blinkK = st.step(dt);
      }
      draw(blinkK);
      uiClock += dt;
      if (uiClock > 0.25) { uiClock = 0; setLive({ ...st.tally }); }
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    if (reduce) {
      for (let i = 0; i < 60 * 7.2; i++) st.step(1 / 60);
      draw(1);
      queueMicrotask(() => setLive({ ...st.tally }));
    } else {
      // start mid-scene so the first frame already has agents in line
      for (let i = 0; i < 60 * 3.4; i++) st.step(1 / 60);
      raf = requestAnimationFrame(loop);
    }

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !document.hidden;
      if (visible && !raf && !reduce) { last = performance.now(); raf = requestAnimationFrame(loop); }
    });
    io.observe(el);
    const onVis = () => { visible = !document.hidden; if (visible && !raf && !reduce) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    document.addEventListener("visibilitychange", onVis);

    (el as HTMLDivElement & { __step?: () => void }).__step = () => {
      for (let i = 0; i < 60 * 3; i++) st.step(1 / 60);
      draw(1);
      setLive({ ...st.tally });
    };

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("pointerleave", onLeave);
      cv.removeEventListener("click", onClick as EventListener);
    };
    // the scene is built once; terms reach it through retime and the toll plate reads terms below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className={s.hero} aria-label="Your store's door, tonight">
      <div className={s.scene}>
        <div ref={box} className={s.stage}>
          <canvas ref={canvas} className={s.canvas} aria-hidden="true" />
          {[0, 1, 2].map((i) => (
            <div key={i} ref={(el) => { bubbles.current[i] = el; }} className={s.bubble} aria-hidden="true" />
          ))}
        </div>
        <div className={`wrap ${s.copyWrap}`}>
          <div className={s.copy}>
            <h1 className={`display ${s.h1}`}>
              <Odometer value={String(sum.visits)} /> agents came to shop today.{" "}
              <span className="paid"><Odometer value={String(sum.paid)} /> paid their way.</span>
              <span className="beat">
                <Odometer value={String(sum.carried)} /> carried your sponsored listings to a person. <Odometer value={String(sum.toll)} /> paid the toll.
              </span>
            </h1>
            <p className={s.lead}>
              You run a store. AI agents shop it for people now and skip your ads, so you block them.
              Eyeball lets them in only if they pay their way.
            </p>
            <p className={s.madeUp}>A made-up night at Halden Goods, a made-up store. The rules and the signatures are real.</p>
          </div>
        </div>
      </div>

      <div className={s.bar}>
        <div className={`wrap ${s.cells}`}>
          <div className={`${s.cell} ${s.toll}`}>
            <span className={s.label} id="toll-label">Your toll, for agents that carry nothing</span>
            <div className={s.tollRow}>
              <button className={s.tollBtn} onClick={() => setTi((i) => Math.max(0, i - 1))} disabled={ti === 0} aria-label="Lower the toll">−</button>
              <output className={`${s.tollNum} paid`} aria-labelledby="toll-label" aria-live="polite">{cents(toll)}</output>
              <button className={s.tollBtn} onClick={() => setTi((i) => Math.min(TOLLS.length - 1, i + 1))} disabled={ti === TOLLS.length - 1} aria-label="Raise the toll">+</button>
            </div>
          </div>
          <div className={s.cell}>
            <span className={s.label}>What the agents do</span>
            <p className={s.reaction}>{reaction(toll)} You keep <b className="paid">{cents(sum.kept)}</b> a day.</p>
          </div>
          <div className={s.cell}>
            <span className={s.label}>Tonight so far</span>
            <p className={s.ticker}><span className={s.clock}>{clock(live.minute)}</span> <span className="paid">{cents(live.earned)}</span></p>
          </div>
          <div className={`${s.cell} ${s.controls}`}>
            {still ? (
              <button className="btn quiet" onClick={() => (box.current as HTMLDivElement & { __step?: () => void })?.__step?.()}>Next visit</button>
            ) : (
              <>
                <button className="btn quiet" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>{paused ? "Play" : "Pause"}</button>
                <button className="btn quiet" onClick={() => setFast((f) => !f)} aria-pressed={fast}>{fast ? "Normal speed" : "Faster"}</button>
              </>
            )}
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
    </section>
  );
}
