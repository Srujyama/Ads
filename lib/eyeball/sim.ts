/**
 * One made-up day at Halden Goods: every agent visit, decided by the same rules the API applies.
 * Deterministic: the same terms always give the same day, so a number on one page matches the
 * same number on every other page.
 */
import {
  AGENTS, CATALOGUE, ERRANDS, EYEBALL_FEE, TERMS_DEFAULT,
  type Agent, type Product, type Task, type Terms, productName,
} from "./world";

export const VISITS_PER_DAY = 240;
const SEED = 20261205;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type State = "bought" | "carried" | "toll" | "dropped" | "turned";

export type Drop = { productId: string; reason: string };

export type Visit = {
  id: string;
  n: number;
  minute: number; // minutes after midnight
  agentId: string;
  task: Task;
  state: State;
  /** How the agent ended up paying its way, if it did. */
  paidBy: "listings" | "toll" | null;
  organic: string[]; // product ids, best fit first
  sponsored: string[]; // what the store put in the sponsored slots
  shown: string[]; // sponsored listings the agent showed its person
  dropped: Drop[];
  bought: string | null; // product id the person bought, if any
  /** Dollars the store earned from this visit before Eyeball's fee. */
  earned: number;
  /** Per shown listing: what its advertiser paid. */
  charges: { productId: string; amount: number }[];
  /** The agent's own words about what it decided. */
  says: string;
  /** Why it was turned away, when it was. */
  turnedFor?: "unsigned" | "toll";
};

export function fits(p: Product, t: Task): string | null {
  if (p.category !== t.category) return "wrong kind of thing";
  if (p.price > t.maxPrice) return `$${p.price} is over the $${t.maxPrice} cap`;
  if (t.size && p.sizes && !p.sizes.includes(t.size)) return `no size ${t.size}`;
  const missing = t.mustHave.find((f) => !p.features.includes(f));
  if (missing) return `not ${missing}`;
  return null;
}

function money(n: number): string {
  return n < 1 ? `${Math.round(n * 100)}¢` : `$${n.toFixed(2)}`;
}

/** Clearing price: the next bid up a cent, never below the floor, never above the bid itself. */
function clearing(bid: number, next: number | undefined, floor: number): number {
  const c = Math.max(floor, (next ?? 0) + 0.01);
  return Math.round(Math.min(bid, c) * 100) / 100;
}

export function simulateDay(terms: Terms = TERMS_DEFAULT): Visit[] {
  const r = rng(SEED);
  const visits: Visit[] = [];
  for (let n = 1; n <= VISITS_PER_DAY; n++) {
    // Draws happen in a fixed order whatever the terms, so changing a price changes outcomes,
    // never which agent came or what its person asked for.
    const pick = r();
    const errandRoll = r();
    const capRoll = r();
    const sizeRoll = r();
    const buyRoll = r();
    const minute = Math.floor(((n - 1 + r()) / VISITS_PER_DAY) * 1440);

    let acc = 0;
    let a: Agent = AGENTS[AGENTS.length - 1];
    for (const x of AGENTS) {
      acc += x.share;
      if (pick < acc) { a = x; break; }
    }
    const e = ERRANDS[Math.floor(errandRoll * ERRANDS.length)];
    const task: Task = {
      category: e.category,
      text: e.text,
      maxPrice: e.caps[Math.floor(capRoll * e.caps.length)],
      size: e.sized ? 8 + Math.floor(sizeRoll * 5) : undefined,
      mustHave: e.mustHave,
    };
    visits.push(decide(n, minute, a, task, terms, buyRoll));
  }
  return visits;
}

export function decide(n: number, minute: number, a: Agent, task: Task, terms: Terms, buyRoll: number): Visit {
  const id = `v${String(n).padStart(3, "0")}`;
  const base = { id, n, minute, agentId: a.id, task, organic: [], sponsored: [], shown: [], dropped: [], bought: null, earned: 0, charges: [] };

  if (!a.signed) {
    return { ...base, state: "turned", paidBy: null, turnedFor: "unsigned", says: "Came without a signature. The door stayed shut." };
  }

  const organic = CATALOGUE.filter((p) => !fits(p, task)).sort((x, y) => x.price - y.price).map((p) => p.id);

  let mode = a.mode;
  if (mode === "toll" && terms.toll > a.maxToll) {
    if (a.overLimit === "leave") {
      return { ...base, organic: [], state: "turned", paidBy: null, turnedFor: "toll", says: `${money(terms.toll)} is over my ${money(a.maxToll)} limit. Leaving.` };
    }
    mode = "carry";
  }

  if (mode === "toll") {
    const best = organic[0] ? productName(CATALOGUE.find((p) => p.id === organic[0])!) : null;
    const bought = best && buyRoll < 0.34 ? organic[0] : null;
    return {
      ...base, organic, state: "toll", paidBy: "toll", earned: terms.toll, bought,
      says: best ? `Paid the ${money(terms.toll)} toll. Showing ${best}, no sponsored listings.` : `Paid the ${money(terms.toll)} toll. Nothing here fits; moving on.`,
    };
  }

  // Carry: the store fills its sponsored slots by bid, from campaigns in this category at or over the floor.
  const eligible = CATALOGUE.filter((p) => p.category === task.category && p.bid !== undefined && p.bid >= terms.floor)
    .filter((p) => terms.fill === "bid" || !fits(p, task))
    .sort((x, y) => y.bid! - x.bid!);
  const sponsored = eligible.slice(0, terms.maxSponsored);
  const bestPlain = organic.map((id) => CATALOGUE.find((p) => p.id === id)!).find((p) => !p.bid);

  const shown: string[] = [];
  const dropped: Drop[] = [];
  for (const p of sponsored) {
    const miss = fits(p, task);
    if (miss) { dropped.push({ productId: p.id, reason: miss }); continue; }
    if (bestPlain && p.price > bestPlain.price * a.priceTolerance) {
      dropped.push({ productId: p.id, reason: `$${p.price - bestPlain.price} more than the best plain fit` });
      continue;
    }
    shown.push(p.id);
  }

  const charges = shown.map((pid) => {
    const p = CATALOGUE.find((x) => x.id === pid)!;
    const next = eligible.find((x) => x.bid! < p.bid!);
    return { productId: pid, amount: clearing(p.bid!, next?.bid, terms.floor) };
  });
  const earned = Math.round(charges.reduce((s, c) => s + c.amount, 0) * 100) / 100;

  const first = shown[0] ? CATALOGUE.find((p) => p.id === shown[0])! : null;
  const bought = first && buyRoll < 0.22 ? first.id : null;

  let state: State;
  let says: string;
  const dropLine = dropped[0] ? `Left out ${productName(CATALOGUE.find((p) => p.id === dropped[0].productId)!)}: ${dropped[0].reason}.` : "";
  if (bought && first) {
    state = "bought";
    says = `They bought the ${productName(first)}. $${first.price}.`;
  } else if (first) {
    state = "carried";
    const why = task.size ? `Size ${task.size}, $${first.price}` : `$${first.price}`;
    says = `Showing your ${productName(first)}. ${why}, under the $${task.maxPrice} cap.`;
  } else {
    state = "dropped";
    says = dropLine || `Nothing sponsored fits a $${task.maxPrice} cap. Plain results only.`;
  }

  return { ...base, organic, sponsored: sponsored.map((p) => p.id), shown, dropped, bought, charges, earned, state, paidBy: shown.length ? "listings" : null, says };
}

export type DaySummary = {
  visits: number;
  paid: number; // carried + bought + toll
  carried: number; // visits where a sponsored listing reached a person (carried + bought)
  bought: number;
  toll: number;
  dropped: number;
  turned: number;
  turnedUnsigned: number;
  turnedToll: number;
  listingsShown: number;
  earned: number; // dollars, before fee
  kept: number; // dollars, after Eyeball's fee
  fromListings: number;
  fromTolls: number;
  sponsoredSales: number; // dollars of goods sold through sponsored listings
};

export function summarise(day: Visit[]): DaySummary {
  const count = (s: State) => day.filter((v) => v.state === s).length;
  const earned = day.reduce((s, v) => s + v.earned, 0);
  const fromTolls = day.filter((v) => v.paidBy === "toll").reduce((s, v) => s + v.earned, 0);
  const sponsoredSales = day.filter((v) => v.state === "bought").reduce((s, v) => s + CATALOGUE.find((p) => p.id === v.bought)!.price, 0);
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return {
    visits: day.length,
    paid: count("carried") + count("bought") + count("toll"),
    carried: count("carried") + count("bought"),
    bought: count("bought"),
    toll: count("toll"),
    dropped: count("dropped"),
    turned: count("turned"),
    turnedUnsigned: day.filter((v) => v.turnedFor === "unsigned").length,
    turnedToll: day.filter((v) => v.turnedFor === "toll").length,
    listingsShown: day.reduce((s, v) => s + v.shown.length, 0),
    earned: r2(earned),
    kept: r2(earned * (1 - EYEBALL_FEE)),
    fromListings: r2(earned - fromTolls),
    fromTolls: r2(fromTolls),
    sponsoredSales,
  };
}

let defaultDay: Visit[] | null = null;
export function today(): Visit[] {
  return (defaultDay ??= simulateDay());
}

export function visitById(id: string): Visit | undefined {
  return today().find((v) => v.id === id);
}

export function clock(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  const ap = h < 12 ? "am" : "pm";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
}
