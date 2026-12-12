/**
 * Who made a request, read from its user agent. AI agents are the ones their makers document
 * (lib/doors/agents.ts). An agent that drives an ordinary browser sends an ordinary browser's user
 * agent and is counted as a person here, so every count of agents this gives is a floor.
 */
import { KNOWN_AGENTS } from "../doors/agents.ts";

export type VisitorKind = "for a person" | "ai search" | "ai training" | "search engine" | "other bot" | "person" | "unknown";

export type Visitor = { name: string; maker: string; kind: VisitorKind };

const KIND: Record<string, VisitorKind> = { "for a person": "for a person", search: "ai search", training: "ai training" };

/** Tokens that only ever appear in robots.txt, never in a request. */
const ROBOTS_ONLY = new Set(["google-extended", "applebot-extended"]);

const AI: { needle: string; visitor: Visitor }[] = KNOWN_AGENTS.filter((a) => !ROBOTS_ONLY.has(a.token.toLowerCase()))
  // Longer tokens first, so "Claude-SearchBot" is not read as "ClaudeBot" and so on.
  .sort((a, b) => b.token.length - a.token.length)
  .map((a) => ({ needle: a.token.toLowerCase(), visitor: { name: a.token, maker: a.maker, kind: KIND[a.kind] } }));

const SEARCH_ENGINES: [RegExp, string, string][] = [
  [/googlebot|google-inspectiontool|storebot-google|adsbot-google/i, "Googlebot", "Google"],
  [/bingbot|bingpreview|msnbot/i, "bingbot", "Microsoft"],
  [/applebot/i, "Applebot", "Apple"],
  [/duckduckbot/i, "DuckDuckBot", "DuckDuckGo"],
  [/yandex(bot|images)/i, "YandexBot", "Yandex"],
  [/baiduspider/i, "Baiduspider", "Baidu"],
];

const OTHER_BOT = /bot\b|bot\/|crawl|spider|slurp|scrap|fetch|monitor|uptime|pingdom|headless|phantomjs|puppeteer|playwright|selenium|python|curl\/|wget|libwww|httpclient|http-client|okhttp|axios|node-fetch|undici|go-http|java\/|ruby|aiohttp|httpx|postman|insomnia|facebookexternalhit|slackbot|twitterbot|linkedinbot|discordbot|whatsapp|telegram|pinterest|embedly|preview|feed|rss|lighthouse|pagespeed|gtmetrix|datadog|newrelic|statuscake|zabbix|nagios/i;

export function whoIs(ua: string, signatureAgent?: string): Visitor {
  if (signatureAgent) {
    const host = signatureAgent.replace(/^["']|["']$/g, "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    return { name: `signed by ${host}`, maker: host, kind: "for a person" };
  }
  if (!ua || ua === "-") return { name: "no user agent", maker: "", kind: "unknown" };
  const low = ua.toLowerCase();
  for (const a of AI) if (low.includes(a.needle)) return a.visitor;
  for (const [re, name, maker] of SEARCH_ENGINES) if (re.test(ua)) return { name, maker, kind: "search engine" };
  if (OTHER_BOT.test(ua)) return { name: "other bots", maker: "", kind: "other bot" };
  if (/mozilla\/|opera\/|safari\//i.test(ua)) return { name: "people", maker: "", kind: "person" };
  return { name: "other bots", maker: "", kind: "other bot" };
}

export function isAi(kind: VisitorKind): boolean {
  return kind === "for a person" || kind === "ai search" || kind === "ai training";
}
