/**
 * The audit: count the AI agents already in a store's own access log, and what their visits to
 * listing pages would have earned had a person made them. Every number comes from the reader's log
 * and the reader's own prices; nothing here is assumed on their behalf.
 */
import { createLineReader } from "./parse.ts";
import { isAi, whoIs, type VisitorKind } from "./visitors.ts";

/** Paths that usually carry sponsored listings: search results, category and product pages. The reader should replace these with their own. */
export const LISTING_DEFAULT = ["/s?", "/s/", "/search", "/browse", "/c/", "/category", "/categories", "/collections/", "/shop/", "/b/", "/p/", "/dp/", "/ip/", "/itm/", "/product", "/listing", "/site/"];

export type AgentRow = {
  name: string;
  maker: string;
  kind: VisitorKind;
  visits: number;
  listing: number;
  /** Answered 401, 403 or 429: already turned away. */
  refused: number;
  topPaths: { path: string; n: number }[];
};

export type Audit = {
  lines: number;
  read: number;
  from: string | null;
  to: string | null;
  byKind: Record<VisitorKind, number>;
  /** AI agents only, busiest first. */
  agents: AgentRow[];
  ai: number;
  forPerson: number;
  forPersonListing: number;
  forPersonRefused: number;
  people: number;
  /** Requests that carried a Signature-Agent header, where the log records it. */
  signed: number;
  /** The order the for-a-person visits came in, as indexes into `agents`, capped for drawing. */
  strip: number[];
};

const KINDS: VisitorKind[] = ["for a person", "ai search", "ai training", "search engine", "other bot", "person", "unknown"];
const STRIP_MAX = 600;

export function isListing(path: string, patterns: string[]): boolean {
  const p = path.toLowerCase();
  return patterns.some((x) => p.includes(x.toLowerCase()));
}

export function createAudit(opts: { listing?: string[] } = {}) {
  const listing = opts.listing?.length ? opts.listing : LISTING_DEFAULT;
  const read = createLineReader();
  const byKind = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<VisitorKind, number>;
  const rows = new Map<string, AgentRow & { paths: Map<string, number> }>();
  const order: string[] = [];
  let lines = 0, ok = 0, signed = 0;
  let from: string | null = null, to: string | null = null;

  return {
    add(line: string) {
      lines++;
      const hit = read(line);
      if (!hit) return;
      ok++;
      if (hit.time) { from ??= hit.time; to = hit.time; }
      if (hit.signatureAgent) signed++;
      const who = whoIs(hit.ua, hit.signatureAgent);
      byKind[who.kind]++;
      if (!isAi(who.kind)) return;
      let row = rows.get(who.name);
      if (!row) {
        row = { name: who.name, maker: who.maker, kind: who.kind, visits: 0, listing: 0, refused: 0, topPaths: [], paths: new Map() };
        rows.set(who.name, row);
      }
      row.visits++;
      if (isListing(hit.path, listing)) row.listing++;
      if (hit.status === 401 || hit.status === 403 || hit.status === 429) row.refused++;
      const bare = hit.path.split("?")[0];
      if (row.paths.size < 5000 || row.paths.has(bare)) row.paths.set(bare, (row.paths.get(bare) ?? 0) + 1);
      if (who.kind === "for a person" && order.length < STRIP_MAX) order.push(who.name);
    },
    result(): Audit {
      const agents: AgentRow[] = [...rows.values()]
        .map(({ paths, ...r }) => ({ ...r, topPaths: [...paths.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([path, n]) => ({ path, n })) }))
        .sort((a, b) => b.visits - a.visits);
      const person = agents.filter((a) => a.kind === "for a person");
      const sum = (xs: AgentRow[], f: (a: AgentRow) => number) => xs.reduce((s, a) => s + f(a), 0);
      return {
        lines,
        read: ok,
        from,
        to,
        byKind,
        agents,
        ai: sum(agents, (a) => a.visits),
        forPerson: sum(person, (a) => a.visits),
        forPersonListing: sum(person, (a) => a.listing),
        forPersonRefused: sum(person, (a) => a.refused),
        people: byKind.person,
        signed,
        strip: order.map((n) => agents.findIndex((a) => a.name === n)),
      };
    },
  };
}

export function auditText(text: string, opts: { listing?: string[] } = {}): Audit {
  const a = createAudit(opts);
  for (const line of text.split(/\r?\n/)) a.add(line);
  return a.result();
}

export type Money = {
  /** What people's visits to the same listing pages would have earned in sponsored listings. */
  skipped: number;
  /** What the agents' visits would have paid at the reader's toll. */
  atToll: number;
};

/** perThousand: what the reader's sponsored listings earn per 1,000 listing-page views by people. */
export function money(audit: Pick<Audit, "forPerson" | "forPersonListing">, perThousand: number, toll: number): Money {
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return { skipped: r2((audit.forPersonListing / 1000) * perThousand), atToll: r2(audit.forPerson * toll) };
}
