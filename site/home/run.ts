// The site's one result (CONCEPT.md section 3), read off the Decision Lab's run: trail shoes,
// Fennick's offer with its $20 off, seed 7, 40 made-up agents. Every number on the home and
// every choice on its street comes from here; nothing is typed in. The home talks to the brand
// (CONCEPT.md section 8): its offer is "your offer", its shop is "you". Fennick is named on the
// shop's sign, in what the booth's eye says to each agent ("For you, from Fennick.", section 9),
// and once in the lead, in the one short line that says the test is made-up.
import type { Run } from "../lab/model";
import { decisionWhy, movers } from "../parts/labWords";
import { chooses, gives, nothing } from "../parts/sceneWords";
import { labRun, siteSettings } from "../parts/useLabRun";

/** What one agent did once Fennick's offer reached it, as the street and the tally tell it. */
export type Kind =
  /** chose Fennick on its facts alone (unpaid), and with the offer too */
  | "kept"
  /** chose Fennick only with the offer: the offer won it */
  | "won"
  /** chose Fennick on its facts alone, and left once they came as a paid offer */
  | "lost"
  /** chose another shop both times */
  | "other";

export interface Walker {
  /** Index into the run's agents. */
  i: number;
  /** The agent's number, 1…40. */
  n: number;
  kind: Kind;
  /** What it cares about most in the run: the street builds it to match (world.js agent). */
  cares: Run["agents"][number]["priority"];
  /** It chose the brand with the offer in hand (kept or won). */
  mine: boolean;
  /** The shop it went into with the offer in hand (a lab product id). */
  shop: string;
  /** The shop's name. */
  shopName: string;
  /** Why it chose what it chose, said to the brand ("the $20 off at checkout tipped it"). */
  why: string;
  /** What it says out loud once it has decided, in a few words of its own, from the same decision
   * (parts/sceneWords.ts, the voice every scene on the site uses): "Wide fit checks out. $119 with
   * your deal." at your door, or "Lowtide is $21 cheaper. I'll go there." on its way. */
  says: string;
}

/** A run of marks in the tally with its words under it. */
export interface Group {
  /** "kept" and "won" are your shop's two groups; "shop" is everyone who went into another. */
  kind: "kept" | "won" | "shop";
  /** The number said before the words (your two groups); another shop is named, not counted, so
   * no other number stands beside the headline's. */
  n: number | null;
  /** The words after it: "chose you on your facts alone", "won by your offer", "Tarnside". */
  say: string;
  walkers: Walker[];
}

/** One shop in the street, and the agents that went into it. */
export interface Shop {
  /** A lab product id ("fennick"). */
  id: string;
  name: string;
  /** The brand under test: the visitor's own shop. */
  mine: boolean;
  /** Agents that went in. */
  n: number;
  /** Its marks with their words: in yours, the ones that chose you on your facts alone, then the
   * ones your offer won, all together; another shop's, any your offer lost you first. */
  groups: Group[];
  /** Its agents in the tally's order, group by group. */
  walkers: Walker[];
}

export interface StreetRun {
  run: Run;
  brand: string;
  /** What the visitor sells, as the page says it to them: "your shoes". */
  yours: string;
  ask: string;
  agents: number;
  /** Chose the brand with the offer, of all the agents. */
  chose: number;
  won: number;
  lost: number;
  /** Chose the brand on its facts alone and with the offer. */
  kept: number;
  /** Chose another shop both times. */
  other: number;
  /** In the order the agents come down the street: the run's own order. */
  walkers: Walker[];
  /** The tally's groups, left to right: your shop first, then the shop the offer lost you
   * agents to, then the rest by how many went in. */
  shops: Shop[];
  /** Every agent in the tally's order: shop by shop, as `shops` lays them out. */
  tally: Walker[];
  /** The line under the tally: the agents the paid offer lost you (the marks drawn as an outline),
   * or nothing when it lost none. The tally's own words say the rest. */
  line: string | null;
  /** Said once, in the lead, after what Eyeball does: that this is made-up, and who "you" are. */
  madeUp: string;
  /** What Eyeball's eye says as it hands an agent your offer: "For you, from Fennick." */
  give: string;
  /** What it says to a crawler or a bot going by: they get nothing. */
  none: string;
}

/** What "your" product is, as the page says it to the brand. */
const yoursFor: Record<string, string> = { shoes: "your shoes", laptop: "your laptop", insurance: "your cover" };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A reason in the lab's words ("Lowtide cost $41 less than Fennick") said to the brand itself
 * ("Lowtide cost $41 less than yours"). The lab names the brand in a handful of set phrases
 * (parts/labWords.ts decisionWhy); each has its own second-person form here.
 */
export function toYou(clause: string, brand: string): string {
  const B = esc(brand);
  return clause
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

/** "1 left you for Tarnside once it saw your offer was paid for." */
function lostLine(lost: Walker[]): string | null {
  if (!lost.length) return null;
  const where = new Set(lost.map((w) => w.shopName));
  const to = where.size === 1 ? [...where][0] : "other shops";
  return `${lost.length} left you for ${to} once ${lost.length === 1 ? "it" : "they"} saw your offer was paid for.`;
}

let kept: StreetRun | null = null;

export function streetRun(): StreetRun {
  if (kept) return kept;
  const r = labRun(siteSettings(true));
  const { won, lost } = movers(r);
  const wonSet = new Set(won);
  const lostSet = new Set(lost);
  const brandId = r.brand.id;
  const brand = r.brand.brand;
  const name = (id: string | null) => r.task.products.find((p) => p.id === id)?.brand ?? "another shop";
  const walkers: Walker[] = r.agents.map((a, i) => {
    const d = r.results.sponsored.decisions[i];
    const kind: Kind = wonSet.has(i) ? "won" : lostSet.has(i) ? "lost" : d.chose === brandId ? "kept" : "other";
    return {
      i,
      n: a.n,
      kind,
      cares: a.priority,
      mine: d.chose === brandId,
      shop: d.chose ?? "",
      shopName: name(d.chose),
      why: toYou(decisionWhy(r, i, "sponsored"), brand),
      says: chooses(r, i, "sponsored", { voice: "you" }).text,
    };
  });
  const count = (k: Kind) => walkers.filter((w) => w.kind === k).length;
  /** Order inside a shop. Yours: chose you on your facts alone, then won by the offer. Another:
   * lost to it by the paid offer first, beside yours. */
  const inShop: Record<Kind, number> = { kept: 0, won: 1, lost: 0, other: 1 };
  const ids = [...new Set(walkers.map((w) => w.shop))];
  const shops: Shop[] = ids
    .map((id) => {
      const here = walkers.filter((w) => w.shop === id).sort((a, b) => inShop[a.kind] - inShop[b.kind] || a.i - b.i);
      const mine = id === brandId;
      const of = (k: Kind) => here.filter((w) => w.kind === k);
      const groups: Group[] = mine
        ? [
            { kind: "kept" as const, n: of("kept").length, say: "chose you on your facts alone", walkers: of("kept") },
            { kind: "won" as const, n: of("won").length, say: "won by your offer", walkers: of("won") },
          ].filter((g) => g.walkers.length)
        : [{ kind: "shop", n: null, say: name(id), walkers: here }];
      return { id, name: name(id), mine, n: here.length, groups, walkers: groups.flatMap((g) => g.walkers) };
    })
    .sort(
      (a, b) =>
        Number(b.mine) - Number(a.mine) ||
        Number(b.walkers.some((w) => w.kind === "lost")) - Number(a.walkers.some((w) => w.kind === "lost")) ||
        b.n - a.n,
    );
  const nKept = count("kept");
  kept = {
    run: r,
    brand,
    yours: yoursFor[r.task.id] ?? "your product",
    ask: r.task.ask,
    agents: r.agents.length,
    chose: r.results.sponsored.chose,
    won: won.length,
    lost: lost.length,
    kept: nKept,
    other: count("other"),
    walkers,
    shops,
    tally: shops.flatMap((s) => s.walkers),
    line: lostLine(walkers.filter((w) => w.kind === "lost")),
    madeUp: `In this made-up test, you’re ${brand}.`,
    give: gives(brand).text,
    none: nothing.text,
  };
  return kept;
}

/** One agent's decision in a sentence, said to the brand, the way the street says it. */
export function said(w: Walker): string {
  const why = w.why.charAt(0).toUpperCase() + w.why.slice(1);
  if (w.kind === "won") return `Agent ${w.n} chose you only once your offer came. ${why}.`;
  if (w.kind === "kept") return `Agent ${w.n} chose you on your facts alone, and again with your offer. ${why}.`;
  if (w.kind === "lost") return `Agent ${w.n} chose you on your facts alone, then ${w.shopName} once it saw your offer was paid for. ${why}.`;
  return `Agent ${w.n} chose ${w.shopName}. ${why}.`;
}
