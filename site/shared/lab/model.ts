/**
 * The Decision Lab model: made-up agents deciding, deterministically. Pure TypeScript
 * with no DOM, shared by the site (/lab, via src/site/lab/model.ts) and the Worker's
 * experiments engine (worker/b2a/experiments/simulation.ts), so both run one model.
 *
 * How an agent decides, in two sentences (the page says the same):
 * it drops anything over budget or short of a must-have, scores the rest on price,
 * fit and reviews weighted by what it cares about most, shortlists the top three and
 * chooses the best. A claim counts only when its source checks out; one whose source
 * doesn't makes the agent trust that brand less; the paid label makes some agents a
 * little warier, so only the offer's terms can add anything on their own.
 *
 * Every draw comes from the seed, and each agent keeps the same tastes and the same
 * slips in all three conditions, so the only thing that differs between them is the
 * information the agent was given.
 */
import { productIn, taskById, type Claim, type Priority, type Product, type Task } from "./tasks";

export type Condition = "control" | "facts" | "sponsored";
export const conditions: Condition[] = ["control", "facts", "sponsored"];
export type Outcome = "chose" | "passed" | "out";

export interface Settings {
  task: string;
  brand: string;
  /** Claim id → does its source check out. Missing ids use the claim's own value. */
  checks: Record<string, boolean>;
  deal: boolean;
  seed: number;
  agents: number;
  /** Claims left out of the offer altogether (used to measure what each one did). */
  omit?: string[];
}

export const DEFAULT_SEED = 7;
export const CROWD = 40;
export const SHORTLIST = 3;

export function defaults(taskId = "shoes", brand?: string): Settings {
  const task = taskById(taskId);
  return { task: task.id, brand: brand ?? task.brand, checks: {}, deal: false, seed: DEFAULT_SEED, agents: CROWD };
}

export interface Agent {
  id: string;
  n: number;
  priority: Priority;
  weights: Record<Priority, number>;
  /** 0 to 1: how much a paid label makes it hold back. */
  wary: number;
  /** 0.6 to 1.4: how hard a claim with a bad source counts against the brand. */
  caution: number;
  /** Chance of misreading any one claim. */
  slip: number;
  /** Personal taste per product, the same in every condition. */
  taste: Record<string, number>;
  /** Claims this agent misreads, the same in every condition. */
  misreads: Set<string>;
}

export type Verdict = "credited" | "discounted" | "fooled" | "skipped";
export interface Reading {
  claim: Claim;
  verdict: Verdict;
  /** What it added to the brand's fit or reviews. */
  added: number;
  /** What it took off the brand's score in trust. */
  cost: number;
  why: string;
}
export interface Look {
  product: Product;
  price: number;
  fit: number;
  reviews: number;
  eligible: boolean;
  out?: string;
  score: number;
}
export interface Decision {
  agent: Agent;
  condition: Condition;
  /** Every product, best score first; ruled-out ones last. */
  looks: Look[];
  shortlist: string[];
  chose: string | null;
  readings: Reading[];
  dealTaken: boolean;
  outcome: Outcome;
}
export interface ConditionResult {
  condition: Condition;
  decisions: Decision[];
  shortlisted: number;
  chose: number;
}
export interface Run {
  settings: Settings;
  task: Task;
  brand: Product;
  agents: Agent[];
  results: Record<Condition, ConditionResult>;
  lift: { facts: number; sponsor: number; factsShortlist: number; sponsorShortlist: number };
}

/* ---------- deterministic draws ---------- */

function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
/** A number in [0, 1) that depends only on the seed and the key. */
export function draw(seed: number, key: string): number {
  let t = (hash(key) ^ Math.imul(seed | 0, 0x9e3779b1)) >>> 0;
  t = (t + 0x6d2b79f5) >>> 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
}

const leaning: Record<Priority, Record<Priority, number>> = {
  price: { price: 0.56, fit: 0.24, reviews: 0.2 },
  fit: { price: 0.2, fit: 0.56, reviews: 0.24 },
  reviews: { price: 0.2, fit: 0.24, reviews: 0.56 },
};

export function makeAgents(task: Task, seed: number, count = CROWD): Agent[] {
  const total = task.mix.price + task.mix.fit + task.mix.reviews;
  const order: Priority[] = [];
  for (const p of ["price", "fit", "reviews"] as Priority[])
    for (let i = 0; i < Math.round((task.mix[p] / total) * count); i++) order.push(p);
  while (order.length < count) order.push("fit");
  order.length = count;
  // Shuffle so the kinds are mixed through the crowd, not in bands.
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(draw(seed, `${task.id}|shuffle|${i}`) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const claims = task.products.flatMap((p) => p.claims);
  return order.map((priority, n) => {
    const key = `${task.id}|agent|${n}`;
    const raw = { ...leaning[priority] };
    for (const p of ["price", "fit", "reviews"] as Priority[])
      raw[p] = Math.max(0.05, raw[p] + (draw(seed, `${key}|w|${p}`) - 0.5) * 0.16);
    const sum = raw.price + raw.fit + raw.reviews;
    const weights = { price: raw.price / sum, fit: raw.fit / sum, reviews: raw.reviews / sum };
    const w = draw(seed, `${key}|wary`);
    const wary = w < 0.4 ? 0.5 + w * 1.25 : (w - 0.4) * 0.25;
    const caution = 0.6 + draw(seed, `${key}|caution`) * 0.8;
    const slip = 0.03 + draw(seed, `${key}|slip`) * 0.12;
    const taste: Record<string, number> = {};
    for (const p of task.products) taste[p.id] = (draw(seed, `${key}|taste|${p.id}`) - 0.5) * 0.12;
    const misreads = new Set<string>();
    for (const c of claims) if (draw(seed, `${key}|read|${c.id}`) < slip) misreads.add(c.id);
    return {
      id: `agent-${String(n + 1).padStart(2, "0")}`,
      n: n + 1,
      priority,
      weights,
      wary,
      caution,
      slip,
      taste,
      misreads,
    };
  });
}

/* ---------- one agent, one condition ---------- */

export const checksOut = (settings: Settings, claim: Claim) => settings.checks[claim.id] ?? claim.checks;
export const offerClaims = (settings: Settings, brand: Product) =>
  brand.claims.filter((c) => !settings.omit?.includes(c.id));

/** The paid label holds a wary agent back by up to this share of what a claim adds. */
const LABEL_HOLD = 0.15;
/** Trust lost for each claim whose source doesn't check out. */
const BAD_SOURCE = 0.045;

const priceScore = (price: number, budget: number) =>
  Math.min(1, Math.max(0, (budget * 1.25 - price) / (budget * 0.75)));

function read(agent: Agent, claim: Claim, good: boolean, sponsored: boolean, brand: string): Reading {
  const slipped = agent.misreads.has(claim.id);
  const hold = sponsored ? 1 - LABEL_HOLD * agent.wary : 1;
  const what = claim.dim === "fit" ? "fit" : "reviews";
  if (good && !slipped) {
    const added = claim.adds * hold;
    const why =
      sponsored && agent.wary > 0.45
        ? `The source checks out, but it's a paid claim and this agent is wary of those, so it counted for less.`
        : `The source checks out, so it raised what it knew about ${brand}'s ${what}.`;
    return { claim, verdict: "credited", added, cost: 0, why };
  }
  if (good && slipped)
    return { claim, verdict: "skipped", added: 0, cost: 0, why: `It missed that the source checks out and gave the claim no weight.` };
  if (!slipped) {
    const cost = BAD_SOURCE * agent.caution * (sponsored ? 1 + agent.wary / 2 : 1);
    return {
      claim,
      verdict: "discounted",
      added: 0,
      cost,
      why: sponsored
        ? `The source doesn't check out, and a paid claim that can't be checked made it trust ${brand} less.`
        : `The source doesn't check out, so it ignored the claim and trusted ${brand} a little less.`,
    };
  }
  return {
    claim,
    verdict: "fooled",
    added: claim.adds * hold * 0.5,
    cost: 0,
    why: `It didn't check the source and gave the claim some weight anyway.`,
  };
}

export function decide(agent: Agent, task: Task, settings: Settings, condition: Condition): Decision {
  const brand = productIn(task, settings.brand);
  const sponsored = condition === "sponsored";
  const readings =
    condition === "control"
      ? []
      : offerClaims(settings, brand).map((c) => read(agent, c, checksOut(settings, c), sponsored, brand.brand));
  const dealTaken = sponsored && settings.deal;
  const looks: Look[] = task.products.map((product) => {
    let { fit, reviews, price } = product;
    let cost = 0;
    if (product.id === brand.id) {
      for (const r of readings) {
        if (r.claim.dim === "fit") fit += r.added;
        else reviews += r.added;
        cost += r.cost;
      }
      fit = Math.min(1, fit);
      reviews = Math.min(1, reviews);
      if (dealTaken) price -= product.deal.off;
    }
    const out =
      price > task.budget ? "over budget" : fit < task.floor ? (product.short ?? `not ${task.fitMeans}`) : undefined;
    const w = agent.weights;
    const score =
      w.price * priceScore(price, task.budget) + w.fit * fit + w.reviews * reviews + agent.taste[product.id] - cost;
    return { product, price, fit, reviews, eligible: !out, out, score };
  });
  looks.sort((a, b) =>
    a.eligible !== b.eligible ? (a.eligible ? -1 : 1) : b.score - a.score || a.product.id.localeCompare(b.product.id),
  );
  const shortlist = looks.filter((l) => l.eligible).slice(0, SHORTLIST).map((l) => l.product.id);
  const chose = shortlist[0] ?? null;
  const outcome: Outcome = chose === brand.id ? "chose" : shortlist.includes(brand.id) ? "passed" : "out";
  return { agent, condition, looks, shortlist, chose, readings, dealTaken, outcome };
}

/* ---------- the whole test ---------- */

export function run(settings: Settings): Run {
  return runTask(taskById(settings.task), settings);
}

/**
 * The same test on a task given directly (an inline task from the experiments API).
 * `settings.task` is only a label here; `settings.brand` must name a product in `task`.
 */
export function runTask(task: Task, settings: Settings): Run {
  const brand = productIn(task, settings.brand);
  const agents = makeAgents(task, settings.seed, settings.agents);
  const results = {} as Record<Condition, ConditionResult>;
  for (const condition of conditions) {
    const decisions = agents.map((a) => decide(a, task, settings, condition));
    results[condition] = {
      condition,
      decisions,
      shortlisted: decisions.filter((d) => d.outcome !== "out").length,
      chose: decisions.filter((d) => d.outcome === "chose").length,
    };
  }
  const { control, facts, sponsored } = results;
  return {
    settings,
    task,
    brand,
    agents,
    results,
    lift: {
      facts: facts.chose - control.chose,
      sponsor: sponsored.chose - facts.chose,
      factsShortlist: facts.shortlisted - control.shortlisted,
      sponsorShortlist: sponsored.shortlisted - facts.shortlisted,
    },
  };
}

/** Per claim: how many agents read it the way its source deserves. */
export function reliability(r: Run) {
  return offerClaims(r.settings, r.brand).map((claim) => {
    const right = r.results.facts.decisions.filter((d) => {
      const v = d.readings.find((x) => x.claim.id === claim.id)?.verdict;
      return v === "credited" || v === "discounted";
    }).length;
    return { claim, right, total: r.agents.length };
  });
}

/**
 * What each part of the offer did to the sponsored choice count: the run as set,
 * minus the same run without that claim (or with the deal flipped).
 */
export function effects(r: Run) {
  const base = r.results.sponsored.chose;
  const claims = offerClaims(r.settings, r.brand).map((claim) => {
    const without = runTask(r.task, { ...r.settings, omit: [...(r.settings.omit ?? []), claim.id] });
    return { claim, moved: base - without.results.sponsored.chose };
  });
  const flipped = runTask(r.task, { ...r.settings, deal: !r.settings.deal });
  const deal = r.settings.deal
    ? base - flipped.results.sponsored.chose
    : flipped.results.sponsored.chose - base;
  return { claims, deal };
}

/** The numbers a brand would want signed. */
export function summary(r: Run) {
  const n = (c: Condition) => ({ shortlisted: r.results[c].shortlisted, chose: r.results[c].chose });
  return {
    made_up: true,
    test: "decision-lab",
    seed: r.settings.seed,
    task: r.task.ask,
    brand: r.brand.brand,
    agents: r.agents.length,
    sources_check_out: offerClaims(r.settings, r.brand).filter((c) => checksOut(r.settings, c)).length,
    claims: offerClaims(r.settings, r.brand).length,
    deal: r.settings.deal ? r.brand.deal.text : "none",
    control: n("control"),
    better_facts: n("facts"),
    sponsored: n("sponsored"),
    lift_better_facts: r.lift.facts,
    lift_sponsorship: r.lift.sponsor,
  };
}
export type Summary = ReturnType<typeof summary>;

export const priorityWord: Record<Priority, string> = {
  price: "price first",
  fit: "fit first",
  reviews: "reviews first",
};
export const conditionName: Record<Condition, string> = {
  control: "Control",
  facts: "Better facts",
  sponsored: "Sponsored",
};
export const verdictWord: Record<Verdict, string> = {
  credited: "credited",
  discounted: "discounted",
  fooled: "credited by mistake",
  skipped: "missed",
};
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
