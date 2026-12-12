/** Reads the made-up day from one advertiser's side. Every figure comes from lib/eyeball. */
import { clock, fits, simulateDay, today, type Visit } from "@/lib/eyeball/sim";
import { agent, CATALOGUE, TERMS_DEFAULT, type Product } from "@/lib/eyeball/world";
import { errandLine } from "@/lib/eyeball/view";

export type Brand = { slug: string; name: string; products: Product[] };

/** Every advertiser that bids for sponsored slots, in catalogue order. */
export const BRANDS: Brand[] = [...new Set(CATALOGUE.filter((p) => p.bid !== undefined).map((p) => p.brand))].map((name) => ({
  slug: name.split(" ")[0].toLowerCase(),
  name,
  products: CATALOGUE.filter((p) => p.brand === name && p.bid !== undefined),
}));

export function brandFor(q: string | undefined): Brand {
  const k = (q ?? "").toLowerCase().trim();
  return BRANDS.find((b) => b.slug === k || b.name.toLowerCase() === k) ?? BRANDS[0];
}

/** "boots" for one pair of Ridge boots, "tents" for two kinds of tent. */
export function noun(b: Brand): { word: string; them: string } {
  const word = b.products.length > 1 ? b.products[0].category : b.products[0].name.split(" ").pop()!.toLowerCase();
  return { word, them: word.endsWith("s") ? "them" : "it" };
}

export type Outcome = "bought" | "shown" | "left" | "bot";
/** Which part of the listing the agent's check turned on: the price, a size, a feature, or the slot itself. */
export type Field = "fit" | "price" | "size" | `feature:${string}` | "slot";
export type Met = { id: string; outcome: Outcome; reason: string; line: string; minute: number; agent: string; who: string; product: string; field: Field };
export type Group = { key: string; title: string; outcome: Outcome; errands: Met[] };

function names(ids: string[]) {
  const bs = [...new Set(ids.map((id) => CATALOGUE.find((p) => p.id === id)!.brand))];
  return bs.length > 1 ? `${bs.slice(0, -1).join(", ")} and ${bs[bs.length - 1]}` : bs[0];
}

function fieldOf(reason: string): Field {
  if (/ cap$|more than the best plain fit$/.test(reason)) return "price";
  if (/^no size /.test(reason)) return "size";
  const m = /^not (.+)$/.exec(reason);
  return m ? `feature:${m[1]}` : "slot";
}

/** What happened to this brand's listing on one errand, from the brand's side. */
export function met(v: Visit, b: Brand): Met {
  const m = metBare(v, b);
  return { ...m, field: m.outcome === "bought" || m.outcome === "shown" ? "fit" : fieldOf(m.reason) };
}

function metBare(v: Visit, b: Brand): Omit<Met, "field"> {
  const ids = b.products.map((p) => p.id);
  const a = agent(v.agentId);
  const base = { id: v.id, line: `${clock(v.minute)}. ${a.name}, for ${errandLine(v)}.`, minute: v.minute, agent: a.id, who: a.name, product: ids[0] };
  const shownId = v.shown.find((x) => ids.includes(x));
  if (shownId) {
    return v.bought && ids.includes(v.bought) ? { ...base, product: v.bought, outcome: "bought", reason: "Bought" } : { ...base, product: shownId, outcome: "shown", reason: "Shown" };
  }
  if (v.turnedFor === "unsigned") return { ...base, outcome: "bot", reason: "the bot had no signature, so the store turned it away" };
  if (v.turnedFor === "toll") return { ...base, outcome: "left", reason: `${a.name} would not pay the toll and left` };
  if (v.paidBy === "toll") return { ...base, outcome: "left", reason: "the agent paid the toll and took no sponsored listings" };
  const drop = v.dropped.find((d) => ids.includes(d.productId));
  if (drop) return { ...base, product: drop.productId, outcome: "left", reason: drop.reason };
  const fitting = b.products.filter((p) => !fits(p, v.task));
  if (fitting.length) {
    const under = fitting.filter((p) => p.bid! < TERMS_DEFAULT.floor);
    if (under.length === fitting.length) return { ...base, product: under[0].id, outcome: "left", reason: `your bid is under the store's ${Math.round(TERMS_DEFAULT.floor * 100)}¢ floor` };
    return { ...base, product: fitting[0].id, outcome: "left", reason: `${names(v.sponsored)} bid more and fit too` };
  }
  const cheapest = [...b.products].sort((x, y) => x.price - y.price)[0];
  return { ...base, product: cheapest.id, outcome: "left", reason: fits(cheapest, v.task)! };
}

export function groups(day: Visit[], b: Brand): Group[] {
  const cat = b.products[0].category;
  const all = day.filter((v) => v.task.category === cat).map((v) => met(v, b));
  const shown = all.filter((m) => m.outcome === "bought" || m.outcome === "shown");
  const left = new Map<string, Met[]>();
  for (const m of all) {
    if (m.outcome === "bought" || m.outcome === "shown") continue;
    left.set(m.reason, [...(left.get(m.reason) ?? []), m]);
  }
  const out: Group[] = [];
  if (shown.length) out.push({ key: "shown", title: "Shown", outcome: "shown", errands: shown });
  for (const [reason, errands] of [...left].sort((x, y) => y[1].length - x[1].length)) {
    out.push({ key: reason, title: `Left out: ${reason}`, outcome: errands[0].outcome, errands });
  }
  return out;
}

export type Reach = {
  errands: number;
  inSlots: number;
  shown: number;
  bought: number;
  leftOut: number;
  paid: number;
  sales: number;
  reasons: { reason: string; n: number }[];
};

export function reach(day: Visit[], b: Brand): Reach {
  const ids = b.products.map((p) => p.id);
  const cat = b.products[0].category;
  const reasons = new Map<string, number>();
  for (const v of day) for (const d of v.dropped) if (ids.includes(d.productId)) reasons.set(d.reason, (reasons.get(d.reason) ?? 0) + 1);
  // Bought through the sponsored listing: the agent showed it, and the person bought it.
  const boughtVisits = day.filter((v) => v.bought && ids.includes(v.bought) && v.shown.includes(v.bought));
  return {
    errands: day.filter((v) => v.task.category === cat).length,
    inSlots: day.filter((v) => v.sponsored.some((x) => ids.includes(x))).length,
    shown: day.filter((v) => v.shown.some((x) => ids.includes(x))).length,
    bought: boughtVisits.length,
    leftOut: day.filter((v) => v.dropped.some((d) => ids.includes(d.productId))).length,
    paid: Math.round(day.flatMap((v) => v.charges).filter((c) => ids.includes(c.productId)).reduce((s, c) => s + c.amount, 0) * 100) / 100,
    sales: boughtVisits.reduce((s, v) => s + CATALOGUE.find((p) => p.id === v.bought)!.price, 0),
    reasons: [...reasons].map(([reason, n]) => ({ reason, n })).sort((x, y) => y.n - x.n),
  };
}

export function byBidAlone(): Visit[] {
  return simulateDay({ ...TERMS_DEFAULT, fill: "bid" });
}

export { today };

/** The listing exactly as the store's slate carries it to an agent. */
export function slateEntry(p: Product) {
  return { id: p.id, name: `${p.brand} ${p.name}`, price: p.price, features: p.features, label: "Sponsored", advertiser: p.brand };
}
