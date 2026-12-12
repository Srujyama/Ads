/**
 * What a store hands over for the shadow door: one line per AI agent visit, and nothing that could
 * name a person. The log's IP addresses, cookies and referrers never reach this file because the
 * parser does not keep them; query strings are cut down to the words that say what was looked for.
 */
import { isListing } from "./audit.ts";
import type { Hit } from "./parse.ts";
import { isAi, whoIs, type VisitorKind } from "./visitors.ts";

/** Query parameters that say what the agent was shopping for. Everything else in a query string is dropped. */
export const KEPT_PARAMS = ["q", "query", "k", "keyword", "keywords", "search", "s", "term", "text", "category", "cat", "brand", "sort", "page", "min", "max", "price"];

/** The path with only the shopping words of its query string left. */
export function safePath(path: string): string {
  const cut = path.indexOf("?");
  if (cut < 0) return path.split("#")[0];
  const kept: string[] = [];
  for (const pair of path.slice(cut + 1).split("#")[0].split("&")) {
    const name = pair.split("=")[0].toLowerCase();
    if (KEPT_PARAMS.includes(name)) kept.push(pair);
  }
  return kept.length ? `${path.slice(0, cut)}?${kept.join("&")}` : path.slice(0, cut);
}

export type ExtractLine = { time: string | null; agent: string; maker: string; kind: VisitorKind; path: string; listing: boolean; status: number | null; signed: boolean };

/** One extract line for a hit, or null when the visitor is not an AI agent. */
export function extractLine(hit: Hit, listing: string[]): ExtractLine | null {
  const who = whoIs(hit.ua, hit.signatureAgent);
  if (!isAi(who.kind)) return null;
  return { time: hit.time, agent: who.name, maker: who.maker, kind: who.kind, path: safePath(hit.path), listing: isListing(hit.path, listing), status: hit.status, signed: Boolean(hit.signatureAgent) };
}
