/**
 * The shadow door: price a day of agent visits at a store's own terms, without touching the site.
 * In: the audit's extract (one line per AI agent visit) and the store's sponsored campaigns.
 * Out: what each visit would have been offered and what it would have paid.
 *
 * It is a tally, not a forecast. Nobody knows yet how many agents will carry a listing, so the
 * result gives the two ends: every visit pays the toll, or every visit carries what there is to carry.
 * Matching is plain keyword matching on the words of the path. A store's ad server will do better.
 */
import type { ExtractLine } from "../audit/extract.ts";

export type Campaign = { id: string; name: string; advertiser: string; bid: number; keywords: string[] };
export type ShadowTerms = { toll: number; floor: number; slots: number };
export const SHADOW_DEFAULT: ShadowTerms = { toll: 0.02, floor: 0.25, slots: 2 };

const QUERY_KEYS = ["q", "query", "k", "keyword", "keywords", "search", "s", "term", "text"];
const NOT_WORDS = new Set(["the", "and", "for", "with", "search", "category", "categories", "product", "products", "shop", "collections", "browse", "listing", "site", "html", "page"]);
/** tents and tent are the same word here. */
const stem = (w: string) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !NOT_WORDS.has(w)).map(stem);

/** What the visit was after: the search words when the path has them, otherwise the words of the path itself. */
export function wordsOf(path: string): string[] {
  const cut = path.indexOf("?");
  if (cut >= 0) {
    for (const pair of path.slice(cut + 1).split("&")) {
      const [k, v = ""] = pair.split("=");
      if (QUERY_KEYS.includes(k.toLowerCase()) && v) {
        let text = v.replace(/\+/g, " ");
        try { text = decodeURIComponent(text); } catch { /* keep it as written */ }
        return [...new Set(words(text))];
      }
    }
  }
  return [...new Set(words(cut >= 0 ? path.slice(0, cut) : path))];
}

/** One CSV row into cells, with quoted cells allowed. */
function cells(row: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false;
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (quoted) {
      if (ch === '"' && row[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') quoted = false; else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/**
 * Campaigns from a CSV export. Needs the columns id, name, bid and keywords (any order, any case);
 * advertiser is optional. Keywords are separated by ; or spaces. A bid is dollars per listing shown.
 */
export function parseCampaigns(csv: string): Campaign[] {
  const rows = csv.split(/\r?\n/).filter((r) => r.trim());
  if (rows.length < 2) return [];
  const head = cells(rows[0]).map((h) => h.toLowerCase());
  const col = (name: string) => head.indexOf(name);
  const need = ["id", "name", "bid", "keywords"].filter((n) => col(n) < 0);
  if (need.length) throw new Error(`The campaign file has no ${need.join(", ")} column. It needs id, name, bid and keywords.`);
  const out: Campaign[] = [];
  for (const row of rows.slice(1)) {
    const c = cells(row);
    const bid = Number(c[col("bid")].replace(/[$,]/g, ""));
    if (!c[col("id")] || !Number.isFinite(bid) || bid <= 0) continue;
    out.push({ id: c[col("id")], name: c[col("name")], advertiser: col("advertiser") >= 0 ? c[col("advertiser")] : "", bid, keywords: [...new Set(words(`${c[col("keywords")]} ${c[col("name")]}`))] });
  }
  return out;
}

export type Offer = { id: string; name: string; advertiser: string; bid: number; clears: number };

/** The listings a visit would have been offered: best bids first, never under the floor, each paying just over the next bid down. */
export function offersFor(visitWords: string[], campaigns: Campaign[], terms: ShadowTerms): Offer[] {
  const match = campaigns.filter((c) => c.bid >= terms.floor && c.keywords.some((k) => visitWords.includes(k))).sort((a, b) => b.bid - a.bid || a.id.localeCompare(b.id));
  return match.slice(0, terms.slots).map((c, i) => {
    const next = match[i + 1]?.bid ?? 0;
    return { id: c.id, name: c.name, advertiser: c.advertiser, bid: c.bid, clears: Math.round(Math.min(c.bid, Math.max(terms.floor, next + 0.01)) * 100) / 100 };
  });
}

export type Shadow = {
  /** Visits by agents acting for a person that the site let in. */
  visits: number;
  /** Visits by those agents that the site had already turned away. Priced at nothing. */
  refused: number;
  /** Let-in visits to a listing page with at least one listing to offer. */
  withOffer: number;
  offers: number;
  /** Dollars if every let-in visit had paid the toll. */
  ifTolled: number;
  /** Dollars if every visit had carried what there was to offer, and paid the toll when there was nothing. */
  ifCarried: number;
  /** Of ifCarried, the part that is advertisers paying for listings. */
  fromListings: number;
  byCampaign: { id: string; name: string; advertiser: string; offered: number; value: number }[];
  byAgent: { agent: string; visits: number; withOffer: number; value: number }[];
  /** What agents looked for on listing pages where there was nothing to offer, most often first. */
  nothingFor: { words: string; n: number }[];
};

const r2 = (x: number) => Math.round(x * 100) / 100;
const REFUSED = new Set([401, 403, 429]);

export function shadow(lines: ExtractLine[], campaigns: Campaign[], terms: ShadowTerms = SHADOW_DEFAULT): Shadow {
  const byCampaign = new Map<string, Shadow["byCampaign"][number]>();
  const byAgent = new Map<string, Shadow["byAgent"][number]>();
  const nothing = new Map<string, number>();
  let visits = 0, refused = 0, withOffer = 0, offers = 0, fromListings = 0;
  for (const line of lines) {
    if (line.kind !== "for a person") continue;
    if (line.status !== null && REFUSED.has(line.status)) { refused++; continue; }
    visits++;
    const agent = byAgent.get(line.agent) ?? { agent: line.agent, visits: 0, withOffer: 0, value: 0 };
    agent.visits++;
    byAgent.set(line.agent, agent);
    if (!line.listing) continue;
    const w = wordsOf(line.path);
    const offered = offersFor(w, campaigns, terms);
    if (!offered.length) { if (w.length) nothing.set(w.join(" "), (nothing.get(w.join(" ")) ?? 0) + 1); continue; }
    withOffer++;
    agent.withOffer++;
    for (const o of offered) {
      offers++;
      fromListings += o.clears;
      agent.value += o.clears;
      const c = byCampaign.get(o.id) ?? { id: o.id, name: o.name, advertiser: o.advertiser, offered: 0, value: 0 };
      c.offered++;
      c.value += o.clears;
      byCampaign.set(o.id, c);
    }
  }
  return {
    visits, refused, withOffer, offers,
    ifTolled: r2(visits * terms.toll),
    ifCarried: r2(fromListings + (visits - withOffer) * terms.toll),
    fromListings: r2(fromListings),
    byCampaign: [...byCampaign.values()].map((c) => ({ ...c, value: r2(c.value) })).sort((a, b) => b.value - a.value || a.id.localeCompare(b.id)),
    byAgent: [...byAgent.values()].map((a) => ({ ...a, value: r2(a.value) })).sort((a, b) => b.visits - a.visits || a.agent.localeCompare(b.agent)),
    nothingFor: [...nothing.entries()].map(([w, n]) => ({ words: w, n })).sort((a, b) => b.n - a.n || a.words.localeCompare(b.words)).slice(0, 10),
  };
}
