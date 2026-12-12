/**
 * The Decision Lab's sentences, read off one run of shared/lab. Nothing is typed in: the
 * headline, the lead, each trip's name and the claims' heading follow the task, the brand, the
 * sources, the deal and the agents the visitor sets. The page talks to the brand under test
 * ("you"); its name is on its shop's sign and in the line under the street, the one place the page
 * says the agents are made up. What an agent says out loud is the street's own (parts/sceneWords.ts).
 */
import { checksOut, offerClaims, reliability, type Condition, type effects, type Run } from "./model";
import type { Claim, Product, Task } from "./tasks";
import { dealShort, movers } from "../parts/labWords";

type Effects = ReturnType<typeof effects>;

export const agentsWord = (n: number) => `${n} ${n === 1 ? "agent" : "agents"}`;

/** What the visitor sells in each task, said to them (the home's words). */
const sells: Record<string, { yours: string; label: string }> = {
  shoes: { yours: "your shoes", label: "Your shoes" },
  laptop: { yours: "your laptop", label: "Your laptop" },
  insurance: { yours: "your cover", label: "Your cover" },
};
const sold = (t: Task) => sells[t.id] ?? { yours: "your product", label: "Your product" };

/** The shopping task as an option: "Trail shoes", "A laptop", "Travel insurance". */
const taskWords: Record<string, string> = { shoes: "Trail shoes", laptop: "A laptop", insurance: "Travel insurance" };
export const taskWord = (t: Task) => taskWords[t.id] ?? t.word.charAt(0).toUpperCase() + t.word.slice(1);

/** The brand picker's name: "Your shoes", "Your laptop", "Your cover". */
export const yourWord = (t: Task) => sold(t).label;

/**
 * The page's answer, in the order the trips run: what facts they could check did over your product
 * page (in ink), then what your ad did over those same facts (in grey). The default run says
 * "Facts they could check won you 19 agents." and "Your ad with $20 off took it to 24."; with the
 * deal left out, "As an ad, it fell to 16.": the ad's label alone cost you 3. Each number is the
 * run's, so the first beat is the jump from your product page (0 to 19) and the second the step
 * from the facts to your ad, never the ad against your product page.
 */
export function headline(r: Run): { title: string; beat: string } {
  // One read: how many chose you with your offer, then the same facts without it. The jury read
  // "Facts they could check won you 19 agents." twice; the offer against the facts is the answer.
  const n = r.agents.length;
  const facts = r.results.facts.chose;
  const ad = r.results.sponsored.chose;
  const title = ad ? `${ad} of ${n} agents chose you with your offer.` : `None of the ${n} agents chose you with your offer.`;
  const beat =
    !ad && !facts ? "None did on the same facts without it, either." : `On the same facts without it, ${facts || "none"} did${facts === ad ? " too" : ""}.`;
  return { title, beat };
}

/** Under the headline: what Eyeball does for you, and nothing about the test. */
export function lead(): string {
  return "Eyeball hands your ad to the AI shopping agents people send, then shows you what it changed.";
}

/** Over the three trips you can watch: the same agents each time, and only what they read changed. */
export const tripsTitle = (r: Run) => `What the same ${r.agents.length} agents read about you`;

/** The one line that says who you are here and what is made up: under the street, said once. */
export const madeUp = (r: Run) => `Here you’re ${r.brand.brand}. Every shop on this street and all ${r.agents.length} agents are made up.`;

/** How the agents were sent on a trip, as the end of a sentence: "from your product page". */
const choseWhen = (r: Run, c: Condition) =>
  c === "control"
    ? "from your product page"
    : c === "facts"
      ? "from facts it could check"
      : `from the same facts, as an ad${r.settings.deal ? ` with ${dealAfter(r.brand)}` : ""}`;

/** What the street shows on one trip, for screen readers: who stands at which shop. */
export function streetLabel(r: Run, c: Condition): string {
  const n = r.agents.length;
  const count = new Map<string, number>();
  for (const d of r.results[c].decisions) if (d.chose) count.set(d.chose, (count.get(d.chose) ?? 0) + 1);
  const yours = count.get(r.brand.id) ?? 0;
  const others = [...count.entries()]
    .filter(([id]) => id !== r.brand.id)
    .sort((a, b) => b[1] - a[1])
    .map(([id, k]) => `${k} at ${r.task.products.find((p) => p.id === id)?.brand ?? "another shop"}`);
  const where = [yours ? `${yours} at your shop` : "none at your shop", ...others];
  const list = where.length > 1 ? `${where.slice(0, -1).join(", ")} and ${where[where.length - 1]}` : where[0];
  return `A street of shops with ${n} made-up shopping agents, each standing at the shop it chose ${choseWhen(r, c)}: ${list}.`;
}

/** Over the agents shown one by one: what your ad did to them, agent by agent (won 6, lost 1). */
export function agentsTitle(r: Run): string {
  const { won, lost } = movers(r);
  if (won.length && lost.length) return `Agent by agent, your ad won ${agentsWord(won.length)} and lost ${lost.length}.`;
  if (won.length) return `Agent by agent, your ad won ${agentsWord(won.length)} and lost none.`;
  if (lost.length) return `Agent by agent, your ad lost ${agentsWord(lost.length)} and won none.`;
  return "Agent by agent, your ad changed no one’s choice.";
}

/** The deal in the fewest words: "$20 off at checkout" and "Free returns for 60 days and $10 off" are
 *  "$20 off" and "$10 off" here (the money is what the agents weigh); "$80 student discount" stays. */
export const dealTiny = (p: Product) => dealShort(p).match(/\$[\d,]+ off\b/)?.[0] ?? dealShort(p);

/** A deal named by its noun takes "the" after "with" or "or": "$20 off", but "the $80 student discount". */
const theDeal = (s: string) => (/\bdiscount$/.test(s) ? `the ${s}` : s);

/** The deal in the fewest words, ready to follow "with" or "or". */
export const dealAfter = (p: Product) => theDeal(dealTiny(p));

/**
 * Each trip's name: what the agents read about you on it. "Your product page", "Facts they could
 * check", "The same facts, as an ad with $20 off". Facts they could check, not "claims with
 * sources": each fact comes with where to check it, and checking it is what an agent does. An
 * ad, not a "paid offer": the deal is the offer a shopper knows, the ad is what you paid for. The
 * comma keeps "the same facts as an ad" from reading as "facts like an ad's".
 */
export function rowName(r: Run, c: Condition): string {
  if (c === "control") return "Your product page";
  if (c === "facts") return "Facts they could check";
  return r.settings.deal ? `The same facts, as an ad with ${dealAfter(r.brand)}` : "The same facts, as an ad";
}

/** What chose you on each trip, as the end of a line on the signed result: "chose you from your product page". */
export function choseFrom(r: Run, c: Condition): string {
  return `chose you ${choseWhen(r, c)}`;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * One agent's reason in the lab's words ("Lowtide cost $41 less than Fennick"), said to the
 * brand itself ("Lowtide cost $41 less than yours"). The lab names the brand in a handful of set
 * phrases (parts/labWords.ts); each has its own second-person form. The home says it the same way.
 */
export function toYou(line: string, brand: string): string {
  const B = esc(brand);
  return line
    .replace(new RegExp(`${B}'s claims`, "g"), "your claims")
    .replace(new RegExp(`${B}'s`, "g"), "your")
    .replace(new RegExp(`than ${B}\\b`, "g"), "than yours")
    .replace(new RegExp(`ruled ${B} out`, "g"), "ruled you out")
    .replace(new RegExp(`trust ${B} less`, "g"), "trust you less")
    .replace(new RegExp(`liked ${B} more`, "g"), "liked yours more")
    .replace(new RegExp(`\\b${B} (was|cost|had|matched)\\b`, "g"), "yours $1")
    .replace(new RegExp(`\\b${B} came`, "g"), "you came")
    .replace(new RegExp(`\\b${B}\\b`, "g"), "you");
}

/** What one claim, or the deal, did to the count with the offer: the run as set, minus the run without it. */
export function movedWords(moved: number, part: "claim" | "deal on" | "deal off") {
  const n = Math.abs(moved);
  if (part === "deal off")
    return moved > 0
      ? { n, say: "more would choose you with it", cost: false }
      : { n: 0, say: "would change no one’s choice", cost: false };
  if (moved > 0) return { n, say: "fewer chose you without it", cost: false };
  if (moved < 0) return { n, say: "more chose you without it", cost: true };
  return { n: 0, say: "no change without it", cost: false };
}

/**
 * The claims section's heading: the claim that cost you most, or the one that won you most. The
 * count is what it did in the run as set, so with the deal in, the heading says so: the same claim
 * costs a different number without it.
 */
export function claimsTitle(r: Run, e: Effects): string {
  const costly = e.claims.filter((x) => x.moved < 0 && !checksOut(r.settings, x.claim)).sort((x, y) => x.moved - y.moved);
  const evenWith = r.settings.deal ? `Even with ${dealAfter(r.brand)}, ` : "";
  const the = evenWith ? "the" : "The";
  if (costly.length === 1) return `${evenWith}${the} claim you couldn’t back up cost you ${agentsWord(-costly[0].moved)}.`;
  if (costly.length > 1) return `${evenWith}${evenWith ? "claims" : "Claims"} you couldn’t back up cost you up to ${agentsWord(-costly[0].moved)} each.`;
  const best = [...e.claims].sort((x, y) => y.moved - x.moved)[0];
  if (best && best.moved > 0) return `Your strongest claim won you ${agentsWord(best.moved)}.`;
  return "None of your claims changed a single choice.";
}

/** How the agents read the claims (on the facts): who saw through a bad source, who believed a good one. */
export function readingWords(r: Run): string[] {
  const n = r.agents.length;
  const reads = reliability(r);
  const out: string[] = [];
  const good: number[] = [];
  for (const { claim, right } of reads) {
    if (checksOut(r.settings, claim)) {
      good.push(right);
      continue;
    }
    out.push(
      `${right} of ${n} agents saw that “${claim.text}” doesn’t check out.` +
        (right < n ? ` ${n - right} believed it anyway.` : ""),
    );
  }
  if (good.length) {
    const lo = Math.min(...good),
      hi = Math.max(...good);
    const each = good.length > 1 ? "Each claim that checks out" : "The claim that checks out";
    out.push(
      lo === n
        ? `${each} was believed by every agent.`
        : `${each} was believed by ${lo === hi ? lo : `${lo} to ${hi}`} of them.`,
    );
  }
  return out;
}

/** The claims of a brand's offer as the settings send them. */
export const claimsOf = (r: Run): Claim[] => offerClaims(r.settings, r.brand);

/** "with $20 off at checkout" / "with $50 off" / "with the $80 student discount" / "with no deal" */
export const dealWords = (p: Product, deal: boolean) => (deal ? `with ${theDeal(dealShort(p))}` : "with no deal");

/** How the agents were sent on each trip, as the start of a sentence about one of them (the trace). */
export const tripStarts: Record<Condition, string> = {
  control: "From your product page",
  facts: "From facts it could check",
  sponsored: "From the same facts, as an ad",
};
