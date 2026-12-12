/**
 * The street's simulation: agents from the made-up day walk up, the eye reads each one, and the
 * visit plays out exactly as lib/eyeball decided it. Time is in seconds; positions in world units.
 */
import type { Visit } from "@/lib/eyeball/sim";
import { CATALOGUE } from "@/lib/eyeball/world";
import { DOOR_X, EYE, GROUND, SCAN_X, SLOT, WINDOW, type Kind } from "./art";

export type Phase = "queue" | "toScan" | "scan" | "reject" | "coin" | "enter" | "inside" | "exit" | "deliver" | "leave" | "gone";

export type Actor = {
  id: number;
  v: Visit;
  kind: Kind;
  x: number;
  y: number;
  hop: number;
  phase: Phase;
  pt: number;
  walk: number;
  alpha: number;
  badge: number;
  card: string | null;
  bubble: { text: string; life: number } | null;
};

type Fly = { kind: "coin" | "card"; x0: number; y0: number; x1: number; y1: number; t: number; dur: number; text?: string; land: () => void };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
type Float = { x: number; y: number; text: string; life: number; tone: "brass" | "iris" | "bad" };

export type Tally = { n: number; paid: number; earned: number; minute: number };

const NAME = (id: string) => {
  const p = CATALOGUE.find((x) => x.id === id)!;
  return `${p.brand} ${p.name}`;
};

export class Street {
  visits: Visit[];
  next = 0;
  actors: Actor[] = [];
  flies: Fly[] = [];
  sparks: Spark[] = [];
  floats: Float[] = [];
  t = 0;
  spawnClock = 99;
  door = 0;
  doorTarget = 0;
  slotFlash = 0;
  homeGlow = 0;
  parcel = 0;
  look = { x: 0, y: 0 };
  open = 1;
  openTarget = 1;
  blink = 0;
  tone = 0;
  toneTarget = 0;
  toneClock = 0;
  dilate = 0;
  beamK = 0;
  beamTone = 1;
  pointer: { x: number; y: number; at: number } | null = null;
  hover: number | null = null;
  tally: Tally = { n: 0, paid: 0, earned: 0, minute: 0 };
  spawnLeft = -80;
  private ids = 0;
  onEvent: ((text: string) => void) | null = null;

  constructor(visits: Visit[]) {
    this.visits = visits;
  }

  /** New terms: agents not yet read by the eye take their re-decided visit. */
  retime(visits: Visit[]) {
    this.visits = visits;
    for (const a of this.actors) {
      if (a.phase === "queue" || a.phase === "toScan") {
        const nv = visits[a.v.n - 1];
        if (nv) a.v = nv;
      }
    }
  }

  private queue() {
    return this.actors.filter((a) => a.phase === "queue" || a.phase === "toScan");
  }

  private busy() {
    return this.actors.some((a) => a.phase === "toScan" || a.phase === "scan" || a.phase === "coin" || a.phase === "enter" || a.phase === "inside" || (a.phase === "reject" && a.pt < 0.5));
  }

  private say(a: Actor, text: string, life = 3) {
    a.bubble = { text, life };
    this.onEvent?.(text);
  }

  private money(x: number, y: number, amount: number) {
    this.tally.paid += 1;
    this.tally.earned = Math.round((this.tally.earned + amount) * 100) / 100;
    this.dilate = 1;
    this.floats.push({ x, y, text: amount < 1 ? `+${Math.round(amount * 100)}¢` : `+$${amount.toFixed(2)}`, life: 1.6, tone: "brass" });
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 70;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0.6 + Math.random() * 0.5, color: "#e5bb66" });
    }
  }

  step(dt: number) {
    this.t += dt;
    const ease = (k: number) => 1 - Math.exp(-k * dt);

    // spawn
    this.spawnClock += dt;
    if (this.spawnClock > 1.9 && this.queue().length < 5) {
      this.spawnClock = 0;
      const v = this.visits[this.next % this.visits.length];
      this.next++;
      this.actors.push({ id: this.ids++, v, kind: (v.agentId as Kind), x: this.spawnLeft, y: GROUND, hop: 0, phase: "queue", pt: 0, walk: 0, alpha: 1, badge: 0, card: null, bubble: null });
    }

    // the front of the line steps up when the door is free
    const q = this.queue().filter((a) => a.phase === "queue");
    if (q.length && !this.busy()) {
      const front = q[0];
      if (Math.abs(front.x - slotX(0)) < 30) { front.phase = "toScan"; front.pt = 0; }
    }

    let qi = 0;
    for (const a of this.actors) {
      a.pt += dt;
      if (a.bubble) { a.bubble.life -= dt; if (a.bubble.life <= 0) a.bubble = null; }
      switch (a.phase) {
        case "queue": walk(a, slotX(qi++), 150, dt); break;
        case "toScan":
          if (walk(a, SCAN_X, 140, dt)) { a.phase = "scan"; a.pt = 0; }
          break;
        case "scan": {
          const ok = a.v.state !== "turned";
          this.beamTone = ok ? 1 : -1;
          if (a.pt > 1.0) {
            this.tally.minute = a.v.minute;
            if (!ok) {
              a.phase = "reject"; a.pt = 0;
              this.toneTarget = -1; this.toneClock = 1.4; this.openTarget = 0.36;
              this.tally.n += 1;
              this.say(a, a.v.says, 2.6);
              this.floats.push({ x: a.x, y: GROUND - 150, text: "Turned away", life: 1.4, tone: "bad" });
            } else {
              a.badge = 1;
              this.toneTarget = 1; this.toneClock = 1.2;
              if (a.v.paidBy === "toll") { a.phase = "coin"; a.pt = 0; this.launchCoin(a); }
              else { a.phase = "enter"; a.pt = 0; }
            }
          }
          break;
        }
        case "reject":
          if (a.pt < 0.45) { a.hop = Math.sin((a.pt / 0.45) * Math.PI) * 30; a.x -= 120 * dt; }
          else { a.hop = 0; a.x -= 250 * dt; a.walk += dt * 11; }
          if (a.x < this.spawnLeft + 160) a.alpha = Math.max(0, a.alpha - dt * 2);
          if (a.alpha <= 0) a.phase = "gone";
          break;
        case "coin":
          if (a.pt > 1.05) { a.phase = "enter"; a.pt = 0; }
          break;
        case "enter":
          this.doorTarget = 1;
          if (walk(a, DOOR_X, 130, dt)) { a.phase = "inside"; a.pt = 0; }
          break;
        case "inside":
          a.alpha = Math.max(0, 1 - a.pt / 0.3);
          if (a.pt > 0.6) this.doorTarget = 0;
          if (a.pt > 1.25) {
            this.doorTarget = 1;
            a.phase = "exit"; a.pt = 0; a.alpha = 1;
            a.card = a.v.shown[0] ? NAME(a.v.shown[0]) : null;
            this.tally.n += 1;
            if (a.v.state === "dropped" || a.v.state === "toll") this.say(a, a.v.says, 3);
            else this.say(a, a.v.says, 3.2);
          }
          break;
        case "exit": {
          if (a.x > DOOR_X + 70) this.doorTarget = 0;
          const goal = a.card ? WINDOW.x - 70 : 1760;
          if (walk(a, goal, 150, dt)) {
            if (a.card) { a.phase = "deliver"; a.pt = 0; this.launchCard(a); }
            else a.phase = "gone";
          }
          break;
        }
        case "deliver":
          if (a.pt > 0.9) { a.phase = "leave"; a.pt = 0; }
          break;
        case "leave":
          if (walk(a, 1760, 170, dt)) a.phase = "gone";
          break;
      }
    }
    this.actors = this.actors.filter((a) => a.phase !== "gone");

    // flying coins and cards
    for (const f of this.flies) {
      f.t += dt;
      if (f.t >= f.dur) f.land();
    }
    this.flies = this.flies.filter((f) => f.t < f.dur);
    for (const s of this.sparks) { s.life -= dt; s.vy += 420 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const f of this.floats) { f.life -= dt; f.y -= 34 * dt; }
    this.floats = this.floats.filter((f) => f.life > 0);

    // the eye: who it watches
    const reading = this.actors.find((a) => a.phase === "scan" || a.phase === "coin" || a.phase === "enter" || (a.phase === "reject" && a.pt < 1.2));
    let tx: number, ty: number;
    if (reading) { tx = reading.x; ty = GROUND - 80; }
    else if (this.pointer && this.t - this.pointer.at < 2.5) { tx = this.pointer.x; ty = this.pointer.y; }
    else {
      const w = this.actors.find((a) => a.phase === "exit" || a.phase === "deliver");
      if (w) { tx = w.x; ty = GROUND - 90; } else { tx = EYE.x - 240; ty = GROUND - 60; }
    }
    const dx = tx - EYE.x, dy = ty - EYE.y;
    const d = Math.hypot(dx, dy) || 1;
    const m = Math.min(d * 0.16, EYE.r * 0.36);
    this.look.x += ((dx / d) * m - this.look.x) * ease(11);
    this.look.y += ((dy / d) * m * 0.75 - this.look.y) * ease(11);

    const scanning = this.actors.find((a) => a.phase === "scan");
    this.beamK += ((scanning ? 1 : 0) - this.beamK) * ease(scanning ? 10 : 6);

    this.toneClock -= dt;
    if (this.toneClock <= 0) { this.toneTarget = 0; this.openTarget = 1; }
    this.tone += (this.toneTarget - this.tone) * ease(7);
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt);
    const blinkK = this.blink > 0 ? Math.abs(Math.cos(((0.22 - this.blink) / 0.22) * Math.PI)) : 1;
    this.open += (this.openTarget - this.open) * ease(9);
    this.door += (this.doorTarget - this.door) * ease(8);
    this.slotFlash = Math.max(0, this.slotFlash - dt * 1.6);
    this.homeGlow = Math.max(0, this.homeGlow - dt * 0.8);
    this.dilate = Math.max(0, this.dilate - dt * 0.9);
    if (this.parcel > 0) this.parcel += dt;
    if (this.parcel > 1.6) this.parcel = 0;
    return blinkK;
  }

  private launchCoin(a: Actor) {
    this.flies.push({
      kind: "coin", x0: a.x + 18, y0: GROUND - 84, x1: SLOT.x, y1: SLOT.y + 2, t: 0, dur: 0.75,
      land: () => { this.slotFlash = 1; this.money(SLOT.x, SLOT.y - 10, a.v.earned); },
    });
  }

  private launchCard(a: Actor) {
    const text = a.card!;
    a.card = null;
    const bought = a.v.state === "bought";
    const price = a.v.bought ? CATALOGUE.find((p) => p.id === a.v.bought)!.price : 0;
    this.flies.push({
      kind: "card", x0: a.x, y0: GROUND - 146, x1: WINDOW.x, y1: WINDOW.y, t: 0, dur: 0.8, text,
      land: () => {
        this.homeGlow = 1;
        this.blink = 0.22;
        this.money(WINDOW.x, WINDOW.y - 70, a.v.earned);
        if (bought) {
          this.parcel = 0.01;
          this.floats.push({ x: WINDOW.x + 40, y: WINDOW.y - 110, text: `Sold, $${price}`, life: 2, tone: "iris" });
        }
      },
    });
  }

  /** Where a flying thing is now. */
  static flyAt(f: { x0: number; y0: number; x1: number; y1: number; t: number; dur: number }) {
    const u = Math.min(1, f.t / f.dur);
    const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const x = f.x0 + (f.x1 - f.x0) * e;
    const arc = Math.min(160, Math.abs(f.x1 - f.x0) * 0.6 + 60);
    const y = f.y0 + (f.y1 - f.y0) * e - Math.sin(u * Math.PI) * arc;
    return { x, y, u };
  }

  hit(x: number, y: number): Actor | null {
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      if (a.alpha < 0.3) continue;
      if (x > a.x - 34 && x < a.x + 34 && y > a.y - 150 && y < a.y + 6) return a;
    }
    return null;
  }
}

export function slotX(i: number) {
  return SCAN_X - 96 - i * 84;
}

function walk(a: Actor, goal: number, speed: number, dt: number): boolean {
  const d = goal - a.x;
  if (Math.abs(d) < 2) { a.x = goal; a.walk = 0; return true; }
  const stepX = Math.sign(d) * Math.min(Math.abs(d), speed * dt);
  a.x += stepX;
  a.walk += dt * 10;
  return false;
}
