/**
 * Plain words for one run of the Decision Lab (shared/lab), read off the made-up agents' own
 * decisions. Nothing here is typed in: change the task, the brand, a source or the deal and
 * every sentence follows. Ported from home sketches A and B, which were removed once the street won.
 */
import { decide, type Condition, type Decision, type Look, type Outcome, type Run, type Verdict } from "../lab/model";
import type { Claim, Priority, Product, Task } from "../lab/tasks";

export const cares: Record<Priority, string> = {
  price: "cares most about price",
  fit: "cares most about fitting the request",
  reviews: "cares most about reviews",
};

/** "Fennick, Lowtide and Corriemoor" */
export function listing(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "nothing";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export const agents = (n: number) => `${n} ${n === 1 ? "agent" : "agents"}`;
export const money = (n: number) => `$${n}`;
export const fullName = (p: Product) => `${p.brand} ${p.name}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** The deal in a few words that fit inside a sentence: "$20 off at checkout" is "$20 off at checkout". */
export const dealShort = (p: Product) =>
  p.deal.text
    .replace(/, brings it to \$[\d,]+$/, "")
    .replace(/ with this offer$/, "")
    .replace(/^[A-Z](?=[a-z])/, (m) => m.toLowerCase());

/**
 * What each row of a run is called, in a few words, and what the agents read in it. With `you`,
 * the line talks to the brand ("Your claims, each with its source…").
 */
export function rowWords(r: Run, c: Condition, you = false): { name: string; what: string } {
  const b = r.brand;
  if (c === "control") return { name: "Ordinary pages", what: "The product pages any agent can read." };
  if (c === "facts")
    return {
      name: "Better facts",
      what: you ? "Your claims, each with its source, not labelled as paid." : `${b.brand}'s claims and sources, not paid for.`,
    };
  const paid = you ? "labelled as paid" : "marked as paid";
  return {
    name: "Labelled offer",
    what: r.settings.deal ? `The same facts, ${paid}, with ${dealShort(b)}.` : `The same facts, ${paid}, with no deal.`,
  };
}

const rank: Record<Outcome, number> = { out: 0, passed: 1, chose: 2 };

/**
 * The order of the agents across a row, left to right. One agent keeps its place in every row;
 * the agents that chose the brand with its offer gather at the right end, beside the count.
 */
export function columns(r: Run): number[] {
  const conds: Condition[] = ["sponsored", "facts", "control"];
  const key = (i: number) => conds.map((c) => rank[r.results[c].decisions[i].outcome]);
  return r.agents
    .map((_, i) => i)
    .sort((a, b) => {
      const ka = key(a),
        kb = key(b);
      for (let j = 0; j < ka.length; j++) if (ka[j] !== kb[j]) return ka[j] - kb[j];
      return a - b;
    });
}

/** Agents the offer moved: chose the brand only with it (won), or left it once it was paid (lost). */
export function movers(r: Run) {
  const won: number[] = [],
    lost: number[] = [];
  r.agents.forEach((_, i) => {
    const facts = r.results.facts.decisions[i].outcome === "chose";
    const offer = r.results.sponsored.decisions[i].outcome === "chose";
    if (offer && !facts) won.push(i);
    if (facts && !offer) lost.push(i);
  });
  return { won, lost };
}

// The model's price score (shared/lab/model.ts keeps it private): full marks well under budget.
const priceScore = (price: number, budget: number) =>
  Math.min(1, Math.max(0, (budget * 1.25 - price) / (budget * 0.75)));

/** The biggest reason `a` scored above `b` for this agent, in words. */
function edge(d: Decision, task: Task, brand: Product, a: Look, b: Look): string {
  const w = d.agent.weights;
  const trust = (l: Look) => (l.product.id === brand.id ? d.readings.reduce((sum, x) => sum + x.cost, 0) : 0);
  const parts: [string, number][] = [
    ["price", w.price * (priceScore(a.price, task.budget) - priceScore(b.price, task.budget))],
    ["fit", w.fit * (a.fit - b.fit)],
    ["reviews", w.reviews * (a.reviews - b.reviews)],
    ["trust", trust(b) - trust(a)],
    ["taste", d.agent.taste[a.product.id] - d.agent.taste[b.product.id]],
  ];
  parts.sort((x, y) => y[1] - x[1]);
  const A = a.product.brand,
    B = b.product.brand;
  switch (parts[0][0]) {
    case "price":
      return a.price < b.price ? `${A} cost $${b.price - a.price} less than ${B}` : `${A} was the better buy`;
    case "fit":
      return `${A} matched “${task.fitMeans}” better than ${B}`;
    case "reviews":
      return `${A} had better reviews than ${B}`;
    case "trust":
      return `a claim it couldn't check made it trust ${B} less`;
    default:
      return `it simply liked ${A} more than ${B}`;
  }
}

/** The claim that added most for this agent, if it credited one. */
function bestClaim(d: Decision): Claim | null {
  const credited = d.readings.filter((x) => x.verdict === "credited" || x.verdict === "fooled");
  credited.sort((x, y) => y.added - x.added);
  return credited[0]?.claim ?? null;
}

/** Short ways to name a claim and what backs it, for the one-sentence reason. */
const about: Record<string, [what: string, backing: string]> = {
  "fennick-wide": ["the wide fit", "the size chart"],
  "fennick-soak": ["the soak test", "a lab report"],
  "fennick-owners": ["the 4.7 rating", "the brand's own survey"],
  "fennick-grip": ["the grip on wet rock", "a trail test"],
  "tessel-battery": ["the 14-hour battery", "a published battery test"],
  "tessel-keys": ["the keyboard", "a review roundup"],
  "tessel-students": ["the 9 in 10 students", "the brand's own poll"],
  "northwend-hiking": ["the hiking cover", "the policy wording"],
  "northwend-claims": ["the fast payouts", "the regulator's complaints table"],
  "northwend-trusted": ["the million travellers", "nothing at all"],
};
const what = (c: Claim) => about[c.id]?.[0] ?? `“${c.text.replace(/\.$/, "")}”`;
const backing = (c: Claim) => about[c.id]?.[1] ?? c.source.toLowerCase();

/**
 * Why one agent's choice came out as it did, as a clause ("the $20 off at checkout tipped it").
 * When the agent chose the brand from what it read, it names the claims that decided it: each
 * one, taken away, would have lost the brand that choice.
 */
export function decisionWhy(r: Run, i: number, c: Condition): string {
  const d = r.results[c].decisions[i];
  const task = r.task,
    brand = r.brand;
  const look = (id: string) => d.looks.find((l) => l.product.id === id)!;
  const facts = r.results.facts.decisions[i];
  const control = r.results.control.decisions[i];
  const B = brand.brand;

  if (d.outcome === "chose") {
    if (c === "sponsored" && facts.outcome !== "chose" && d.dealTaken) return `the ${dealShort(brand)} tipped it`;
    if (c !== "control") {
      const decisive = d.readings
        .filter((x) => x.added > 0)
        .map((x) => x.claim)
        .filter((claim) => {
          const omit = [...(r.settings.omit ?? []), claim.id];
          return decide(d.agent, task, { ...r.settings, omit }, c).chose !== brand.id;
        });
      if (decisive.length === 1) return `${backing(decisive[0])} backs up ${what(decisive[0])}`;
      if (decisive.length > 1) return `${listing(decisive.map(what))} all check out`;
      if (control.outcome !== "chose" && bestClaim(d)) return `the claim “${bestClaim(d)!.text}” checked out`;
    }
    if (d.shortlist[1]) return edge(d, task, brand, look(brand.id), look(d.shortlist[1]));
    return "nothing else met the request";
  }
  if (d.outcome === "passed") {
    if (c === "sponsored" && facts.outcome === "chose")
      return d.agent.wary > 0.45
        ? `it's wary of paid offers, so ${B}'s claims counted for less`
        : `a paid claim it couldn't check made it trust ${B} less`;
    return edge(d, task, brand, look(d.chose!), look(brand.id));
  }
  const mine = look(brand.id);
  if (!mine.eligible) return `it ruled ${B} out: ${mine.out}`;
  const at = d.looks.filter((l) => l.eligible).findIndex((l) => l.product.id === brand.id) + 1;
  const third = d.shortlist[d.shortlist.length - 1];
  return third ? `${B} came ${ordinal(at)}: ${edge(d, task, brand, look(third), mine)}` : `${B} came ${ordinal(at)}`;
}

/** One agent's decision in one line: who it is, what it shortlisted, what it chose and why. */
export function decisionLine(r: Run, i: number, c: Condition): string {
  const d = r.results[c].decisions[i];
  const name = (id: string) => d.looks.find((l) => l.product.id === id)!.product.brand;
  const who = `Agent ${d.agent.n} ${cares[d.agent.priority]}.`;
  const short = d.shortlist.length ? `It shortlisted ${listing(d.shortlist.map(name))}` : "Nothing met the request";
  const chose = d.chose ? name(d.chose) : null;
  const why = decisionWhy(r, i, c);
  if (d.outcome === "out") return `${who} ${short}${chose ? `, and chose ${chose}` : ""}. ${cap(why)}.`;
  return `${who} ${short}, and chose ${chose ?? "nothing"}: ${why}.`;
}

/** How a claim's source stood, and how this agent read it. */
export function verdictWords(v: Verdict): { holds: boolean; words: string } {
  switch (v) {
    case "credited":
      return { holds: true, words: "It checks out." };
    case "discounted":
      return { holds: false, words: "It doesn't check out, so the agent trusted the brand less." };
    case "fooled":
      return { holds: false, words: "It doesn't check out. The agent believed it anyway." };
    case "skipped":
      return { holds: true, words: "It checks out, but the agent missed that." };
  }
}
