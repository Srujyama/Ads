/**
 * The door survey: what real stores' robots.txt files tell AI agents, as observed on a stated date.
 * This is observed data, kept apart from the made-up day. Every record names the URL it was read from.
 */
import { FOR_A_PERSON, KNOWN_AGENTS } from "./agents.ts";
import { looksLikeHtml, namedTokens, parseRobots, standing, type Verdict } from "./robots.ts";

export type StoreKind = "store" | "grocery" | "marketplace" | "delivery" | "travel" | "forum" | "publisher";
export type Store = { name: string; domain: string; kind: StoreKind };

/** robots: a robots file came back. wall: a refusal or a web page came back in its place. */
export type Served = "robots" | "wall" | "missing" | "error";

export type DoorRecord = Store & {
  url: string;
  fetchedAt: string;
  http: number | null;
  served: Served;
  bytes: number;
  sha256: string | null;
  /** What the file tells an agent it does not name. */
  wildcard: Verdict | null;
  /** For each agent this project can name with a source. */
  agents: Record<string, { named: boolean; verdict: Verdict }>;
  /** Every agent the file names and shuts out of the whole site, in the file's own spelling. */
  shutNamed: string[];
  namedCount: number;
  signals: string[];
  /** Comment lines in the file that speak about AI, quoted as written. */
  aiLines: string[];
  /** Which client read the file. */
  reader?: string;
  note?: string;
};

export type Survey = { capturedOn: string; reader: string; records: DoorRecord[] };

const AI_WORDS = /\b(a\.?i\.?|artificial intelligence|llms?|large language|machine learning|generative|gen-?ai|training|agents?|agentic|scrap(e|ing|ers?))\b/i;

export function readRobots(store: Store, url: string, http: number, body: string, fetchedAt: string, sha256: string): DoorRecord {
  const base = { ...store, url, fetchedAt, http, bytes: body.length, sha256 };
  const empty = { wildcard: null, agents: {}, shutNamed: [], namedCount: 0, signals: [], aiLines: [] };
  if (http === 404 || http === 410) return { ...base, served: "missing", ...empty };
  if (http !== 200 || looksLikeHtml(body)) return { ...base, served: "wall", ...empty };
  const robots = parseRobots(body);
  const tokens = namedTokens(robots);
  const agents: DoorRecord["agents"] = {};
  for (const a of KNOWN_AGENTS) {
    const s = standing(robots, a.token);
    agents[a.token] = { named: s.named, verdict: s.verdict };
  }
  return {
    ...base,
    served: "robots",
    wildcard: standing(robots, "*").verdict,
    agents,
    shutNamed: tokens.filter((t) => standing(robots, t).verdict === "shut"),
    namedCount: tokens.length,
    signals: [...new Set(robots.groups.flatMap((g) => g.signals))].slice(0, 6),
    // "User-agent" is robots.txt's own word for any client, so it is taken out before looking for talk of AI agents.
    aiLines: robots.comments.filter((c) => AI_WORDS.test(c.replace(/user[- ]?agents?/gi, ""))).slice(0, 6).map((c) => c.slice(0, 240)),
  };
}

/** How one store's door stands for agents that come because a person asked. */
export type Door = "shut" | "ajar" | "open" | "unread";

export function doorOf(r: DoorRecord): Door {
  if (r.served !== "robots") return r.served === "missing" ? "open" : "unread";
  const forPerson = FOR_A_PERSON.map((t) => r.agents[t]).filter(Boolean);
  if (forPerson.some((s) => s.verdict === "shut")) return "shut";
  if (r.shutNamed.some((t) => KNOWN_AGENTS.some((a) => a.token.toLowerCase() === t.toLowerCase()))) return "ajar";
  return "open";
}

export type Summary = {
  stores: number;
  read: number; // a robots file came back
  wall: number; // the reader was refused the file
  shut: number; // shuts out at least one agent that comes for a person
  ajar: number; // shuts out a named AI crawler, but none that comes for a person
  open: number;
  shutAnyNamedAi: number; // shuts out at least one AI agent this project can name
  byToken: { token: string; shut: number; known: boolean }[];
  signals: number;
  aiLines: number;
};

export function summariseSurvey(records: DoorRecord[]): Summary {
  const read = records.filter((r) => r.served === "robots");
  const doors = records.map(doorOf);
  const count = new Map<string, { token: string; shut: number }>();
  for (const r of read) {
    for (const t of r.shutNamed) {
      const k = t.toLowerCase();
      const e = count.get(k) ?? { token: t, shut: 0 };
      e.shut++;
      count.set(k, e);
    }
  }
  const knownSet = new Set(KNOWN_AGENTS.map((a) => a.token.toLowerCase()));
  return {
    stores: records.length,
    read: read.length,
    wall: records.filter((r) => r.served === "wall").length,
    shut: doors.filter((d) => d === "shut").length,
    ajar: doors.filter((d) => d === "ajar").length,
    open: doors.filter((d) => d === "open").length,
    shutAnyNamedAi: read.filter((r) => r.shutNamed.some((t) => knownSet.has(t.toLowerCase()))).length,
    byToken: [...count.values()].map((e) => ({ ...e, known: knownSet.has(e.token.toLowerCase()) })).sort((a, b) => b.shut - a.shut || a.token.localeCompare(b.token)),
    signals: read.filter((r) => r.signals.length > 0).length,
    aiLines: read.filter((r) => r.aiLines.length > 0).length,
  };
}
