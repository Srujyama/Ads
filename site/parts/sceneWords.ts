// What the agents and the eye say in the street's scenes: a few plain words, read off one agent's
// decision in a Decision Lab run (shared/lab), never typed in. Change the run (the deal, a claim,
// the condition) and what each agent says follows it. The reason for a choice is the one the lab
// itself gives (labWords.decisionWhy), put in the agent's own mouth.
import type { Condition, Decision, Reading, Run } from "../lab/model";
import type { Claim } from "../lab/tasks";
import { decisionWhy } from "./labWords";

/** One thing said in a picture. */
export interface Line {
  text: string;
  /** A tick before it (the claim it read checks out) or a cross (it doesn't). */
  mark?: "tick" | "cross";
  /** It wears the one green: the offer won this agent. */
  won?: boolean;
  /** Who is speaking, in bold over the words, when the picture can't say it otherwise. */
  who?: string;
}

/** Who the page talks to. "you": the visitor is the brand ("your deal"); "them": the brand is named. */
export type Voice = "you" | "them";
/** A street of shops (an agent goes into the one it chose), or one store (it picks a brand's pair there). */
export type Place = "street" | "store";

/** A claim and what backs it, in the words an agent would use out loud. */
const SPOKEN: Record<string, [name: string, backing: string]> = {
  "fennick-wide": ["Wide fit", "the size chart"],
  "fennick-soak": ["Soak test", "a lab report"],
  "fennick-owners": ["4.7 rating", "the brand's own survey"],
  "fennick-grip": ["Grip on wet rock", "a trail test"],
  "tessel-battery": ["14-hour battery", "a published battery test"],
  "tessel-keys": ["Keyboard", "a review roundup"],
  "tessel-students": ["9 in 10 students", "the brand's own poll"],
  "northwend-hiking": ["Hiking cover", "the policy wording"],
  "northwend-claims": ["Fast payouts", "the regulator's table"],
  "northwend-trusted": ["Million travellers", "nothing at all"],
  // the other brands a visitor can be in the Decision Lab
  "tarnside-miles": ["800 km sole", "a running club's wear test"],
  "tarnside-best": ["Shoe of the year", "an award the brand sponsors"],
  "tarnside-toe": ["Roomy toe box", "published measurements"],
  "corriemoor-seal": ["Sealed tongue", "a soak test"],
  "corriemoor-stars": ["Five-star reviews", "nothing at all"],
  "corriemoor-light": ["Light weight", "the spec sheet"],
  "lowtide-drain": ["Fast drainage", "a trail test"],
  "lowtide-dry": ["Waterproof claim", "the brand's own blog"],
  "lowtide-stitch": ["Double stitching", "a repair shop's teardown"],
  "mossbank-owners": ["4.8 rating", "public reviews"],
  "mossbank-guarantee": ["Two-year guarantee", "the warranty terms"],
  "mossbank-feet": ["Wide-feet fit", "the brand's own blog"],
  "brindlewood-test": ["Waterproof at 500 km", "a lab report"],
  "brindlewood-repair": ["Free resoling", "the warranty terms"],
  "brindlewood-pros": ["Mountain guides' pick", "nothing at all"],
  "corvo-screen": ["Bright screen", "a published measurement"],
  "corvo-years": ["Update promise", "the support policy"],
  "corvo-fastest": ["Speed claim", "nothing at all"],
  "nimbra-charge": ["Fast charging", "a published test"],
  "nimbra-allday": ["All-day battery", "the brand's own ad"],
  "nimbra-repair": ["Swappable battery", "a repair site's teardown"],
  "quillon-speed": ["Fast chip", "a published benchmark"],
  "quillon-light": ["Light feel", "nothing at all"],
  "quillon-ports": ["Port list", "the spec sheet"],
  "pallasite-weight": ["990 g weight", "a published weigh-in"],
  "pallasite-care": ["Accident cover", "the warranty terms"],
  "pallasite-award": ["Laptop of the year", "an award the brand sponsors"],
  "tallow-limit": ["$5 million medical limit", "the policy wording"],
  "tallow-app": ["Phone app", "the app store listing"],
  "tallow-cheapest": ["Cheapest-cover claim", "the brand's own comparison"],
  "cinderly-rescue": ["Mountain rescue", "the policy wording"],
  "cinderly-help": ["English helpline", "the service terms"],
  "cinderly-rated": ["Top rating", "an award the brand sponsors"],
  "bramble-fast": ["Two-minute purchase", "the app store listing"],
  "bramble-most": ["Most-trips cover", "the brand's own blog"],
  "bramble-refund": ["14-day refund", "the policy wording"],
  "lanternside-gear": ["Gear cover", "the policy wording"],
  "lanternside-pay": ["Direct hospital payment", "the service terms"],
  "lanternside-best": ["Best-cover claim", "nothing at all"],
};
const curly = (s: string) => s.replace(/'/g, "’");
/** Lower the first letter of a word, not of a name or a number ("Wide fit" → "wide fit"). */
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Wide fit", or the claim's own first words. */
export function claimName(c: Claim): string {
  return curly(SPOKEN[c.id]?.[0] ?? c.text.replace(/\.$/, "").split(" ").slice(0, 4).join(" "));
}
function backing(c: Claim, voice: Voice): string {
  const b = SPOKEN[c.id]?.[1] ?? lower(c.source.replace(/\.$/, ""));
  return curly(voice === "you" ? b.replace(/^the brand's /, "your ") : b);
}

/** The brand's price as this agent saw it (with the deal, when it was in the offer). */
export function priceSeen(r: Run, d: Decision): number {
  return d.looks.find((l) => l.product.id === r.brand.id)?.price ?? r.brand.price;
}

/** The claim that added most for this agent, of the ones it credited. */
export function bestCredited(d: Decision): Claim | null {
  const credited = d.readings.filter((x) => x.verdict === "credited");
  credited.sort((a, b) => b.added - a.added);
  return credited[0]?.claim ?? null;
}

/** The claim it caught: its source doesn't check out, and it trusted the brand less for it. */
export function caught(d: Decision): Claim | null {
  return d.readings.find((x) => x.verdict === "discounted")?.claim ?? null;
}

/** What an agent says as it reads one claim of the offer. */
export function reads(reading: Reading, voice: Voice = "them"): Line {
  const c = reading.claim;
  const name = claimName(c);
  switch (reading.verdict) {
    case "credited":
      return { text: `${name}: ${backing(c, voice)} checks out.`, mark: "tick" };
    case "discounted":
      return { text: `${name}: ${backing(c, voice)}. Can’t check it.`, mark: "cross" };
    case "fooled":
      return { text: `${name}? Sounds good to me.` };
    case "skipped":
      return { text: `${name}: I didn’t check.` };
  }
}

/** The eye, handing an agent a person sent the brand's offer. */
export const gives = (brand: string): Line => ({ text: `For you, from ${brand}.` });
/** The eye, to a crawler or a bot. */
export const nothing: Line = { text: "Nothing for you." };
/** What the agent's person asked it to find, in their words. */
export const asked = (r: Run): Line => ({ text: `“${r.task.ask}”` });

/**
 * What an agent says once it has decided, in a few words: what it chose and the reason the lab
 * gives for it. In a store it picks a brand's pair ("I'll take Lowtide's"); on the street it goes
 * to a shop ("I'll go to Lowtide").
 */
export function chooses(r: Run, i: number, c: Condition, o: { voice?: Voice; place?: Place } = {}): Line {
  const voice = o.voice ?? "them";
  const store = (o.place ?? "street") === "store";
  const d = r.results[c].decisions[i];
  const B = r.brand.brand;
  const nameOf = (id: string | null) => r.task.products.find((p) => p.id === id)?.brand ?? "another one";
  const go = (A: string) => (store ? `I’ll take ${A}’s.` : `I’ll go to ${A}.`);
  const there = store ? "I’ll take those." : "I’ll go there.";
  const theirs = voice === "you" ? "your" : `${B}’s`;

  if (d.outcome === "chose") {
    const best = bestCredited(d);
    const checks = best ? `${claimName(best)} checks out. ` : "";
    const onFacts = r.results.facts.decisions[i].outcome === "chose";
    // the deal tipped it: it chose the brand only with the offer
    if (c === "sponsored" && d.dealTaken && !onFacts)
      return { text: `${checks}$${priceSeen(r, d)} with ${voice === "you" ? "your" : "the"} deal.`, won: true };
    const take = voice === "you" ? (store ? "I’ll take these." : "I’ll take yours.") : go(B);
    return { text: `${checks}${take}` };
  }

  // another shop: the lab's own reason, in the agent's mouth
  const A = nameOf(d.chose);
  const why = decisionWhy(r, i, c);
  const bad = caught(d);
  const m = (re: RegExp) => why.match(re);
  let k: RegExpMatchArray | null;
  if ((k = m(/^it ruled .+ out: (.+)$/))) return { text: `${voice === "you" ? "Yours" : B}: ${k[1]}. ${go(A)}` };
  // "Fennick came 4th: Lowtide cost $21 less than Fennick": say the reason after the colon
  const clause = why.replace(/^.+ came \d+\w+: /, "");
  if ((k = clause.match(/^(.+) cost \$(\d+) less than .+$/))) return { text: `${k[1]} is $${k[2]} cheaper. ${there}` };
  if ((k = clause.match(/^(.+) was the better buy$/))) return { text: `${k[1]} is the better buy. ${there}` };
  // "Tarnside’s waterproof and wide.", but "Cinderly covers hiking…" when the ask's words are a verb's
  if ((k = clause.match(/^(.+) matched “(.+)” better than .+$/)))
    return { text: /^covers\b/.test(k[2]) ? `${k[1]} ${k[2]}. ${there}` : `${k[1]}’s ${store ? "are " : ""}${k[2]}. ${there}` };
  if ((k = clause.match(/^(.+) had better reviews than .+$/))) return { text: `${k[1]} has better reviews. ${there}` };
  if ((k = clause.match(/^it simply liked (.+) more than .+$/))) return { text: `I just like ${k[1]} more. ${there}` };
  if (/^it's wary of paid offers/.test(clause)) return { text: `A paid offer counts less with me. ${go(A)}` };
  if (/^a (paid )?claim it couldn't check/.test(clause))
    return { text: bad ? `${cap(theirs)} ${lower(claimName(bad))}? Can’t check it. ${go(A)}` : `A claim I can’t check. ${go(A)}` };
  return { text: go(A) };
}

/** The agent in a run whose decision makes the clearest example of a kind, by index (or -1). */
export function firstWhere(r: Run, test: (i: number) => boolean, from = 0): number {
  for (let i = from; i < r.agents.length; i += 1) if (test(i)) return i;
  for (let i = 0; i < from; i += 1) if (test(i)) return i;
  return -1;
}

/** It read the offer the usual way: credited at least one claim and caught the one that doesn't check out. */
export const readsPlainly = (d: Decision) =>
  d.readings.some((x) => x.verdict === "credited") &&
  !d.readings.some((x) => x.verdict === "fooled" || x.verdict === "skipped") &&
  (d.readings.some((x) => !x.claim.checks) ? d.readings.some((x) => x.verdict === "discounted") : true);
