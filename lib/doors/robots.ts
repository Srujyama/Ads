/**
 * Reads a robots.txt the way RFC 9309 says a crawler should, far enough to answer one question:
 * what does this file tell a given agent about the whole site?
 */

export type Rule = { allow: boolean; path: string };
export type Group = { agents: string[]; rules: Rule[]; signals: string[] };
export type Robots = { groups: Group[]; comments: string[] };

/** shut: the file disallows "/" for this agent. partly: some paths are disallowed. open: none are. */
export type Verdict = "shut" | "partly" | "open";
export type Standing = { named: boolean; verdict: Verdict; disallows: number; allows: number };

export function parseRobots(text: string): Robots {
  const groups: Group[] = [];
  const comments: string[] = [];
  let current: Group | null = null;
  let sawRule = false;
  for (const raw of text.split(/\r?\n/)) {
    const hash = raw.indexOf("#");
    if (hash >= 0) {
      const c = raw.slice(hash + 1).trim();
      if (c) comments.push(c);
    }
    const line = (hash >= 0 ? raw.slice(0, hash) : raw).trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (!current || sawRule) {
        current = { agents: [], rules: [], signals: [] };
        groups.push(current);
        sawRule = false;
      }
      if (value) current.agents.push(value);
    } else if (key === "allow" || key === "disallow") {
      if (!current) continue;
      sawRule = true;
      // An empty Disallow means "nothing is disallowed"; it is not a rule about any path.
      if (value) current.rules.push({ allow: key === "allow", path: value });
    } else if (key === "content-signal") {
      (current ?? (current = pushed(groups))).signals.push(value);
    }
  }
  return { groups, comments };
}

function pushed(groups: Group[]): Group {
  const g: Group = { agents: ["*"], rules: [], signals: [] };
  groups.push(g);
  return g;
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = new RegExp("^" + body.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (anchored ? "$" : ""));
  return re.test(path);
}

/** Longest matching rule wins; on a tie, allow wins (RFC 9309, section 2.2.2). */
export function allowed(rules: Rule[], path: string): boolean {
  let best: Rule | null = null;
  for (const r of rules) {
    if (!matches(r.path, path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow && !best.allow)) best = r;
  }
  return best ? best.allow : true;
}

export function rulesFor(robots: Robots, token: string): { named: boolean; rules: Rule[] } {
  const t = token.toLowerCase();
  const own = robots.groups.filter((g) => g.agents.some((a) => a.toLowerCase() === t));
  const use = own.length ? own : robots.groups.filter((g) => g.agents.includes("*"));
  return { named: own.length > 0, rules: use.flatMap((g) => g.rules) };
}

export function standing(robots: Robots, token: string): Standing {
  const { named, rules } = rulesFor(robots, token);
  const disallows = rules.filter((r) => !r.allow).length;
  const allows = rules.filter((r) => r.allow).length;
  const verdict: Verdict = !allowed(rules, "/") ? "shut" : disallows > 0 ? "partly" : "open";
  return { named, verdict, disallows, allows };
}

/** Every agent the file names, apart from the wildcard, in the file's own spelling. */
export function namedTokens(robots: Robots): string[] {
  const seen = new Map<string, string>();
  for (const g of robots.groups) for (const a of g.agents) if (a !== "*" && !seen.has(a.toLowerCase())) seen.set(a.toLowerCase(), a);
  return [...seen.values()];
}

/** True when the body is a web page, not a robots file: a bot wall answered in the file's place. */
export function looksLikeHtml(body: string): boolean {
  return /^\s*(<!doctype html|<html|<head|<body|<script)/i.test(body);
}
