import { describe, expect, test } from "vitest";
import survey from "@/data/door-survey/latest.json";
import { FOR_A_PERSON, KNOWN_AGENTS } from "@/lib/doors/agents";
import { allowed, looksLikeHtml, namedTokens, parseRobots, standing } from "@/lib/doors/robots";
import { doorOf, readRobots, summariseSurvey, type DoorRecord } from "@/lib/doors/survey";

const FILE = `
# Keep AI agents out
User-agent: GPTBot
User-agent: ChatGPT-User
Disallow: /

User-agent: PerplexityBot
Disallow: /checkout
Allow: /

User-agent: *
Disallow: /cart
Disallow: /account/
Content-Signal: ai-train=no, search=yes
`;

describe("reading a robots.txt", () => {
  const r = parseRobots(FILE);
  test("an agent named with Disallow: / is shut out", () => {
    expect(standing(r, "ChatGPT-User")).toMatchObject({ named: true, verdict: "shut" });
    expect(standing(r, "chatgpt-user").verdict).toBe("shut"); // tokens match whatever their case
  });
  test("an agent the file does not name gets the wildcard's rules", () => {
    expect(standing(r, "Claude-User")).toMatchObject({ named: false, verdict: "partly" });
  });
  test("the longest rule wins, and allow wins a tie", () => {
    expect(standing(r, "PerplexityBot")).toMatchObject({ named: true, verdict: "partly" });
    expect(allowed([{ allow: false, path: "/" }, { allow: true, path: "/" }], "/")).toBe(true);
    expect(allowed([{ allow: false, path: "/" }, { allow: true, path: "/p/" }], "/p/boots")).toBe(true);
    expect(allowed([{ allow: false, path: "/*.json$" }], "/api/x.json")).toBe(false);
  });
  test("an empty Disallow shuts nothing", () => {
    expect(standing(parseRobots("User-agent: *\nDisallow:"), "GPTBot").verdict).toBe("open");
  });
  test("names, signals and comments are kept as written", () => {
    expect(namedTokens(r)).toEqual(["GPTBot", "ChatGPT-User", "PerplexityBot"]);
    expect(r.groups.at(-1)!.signals).toEqual(["ai-train=no, search=yes"]);
    expect(r.comments).toContain("Keep AI agents out");
  });
  test("a web page in the file's place is a wall, not a robots file", () => {
    expect(looksLikeHtml("<!DOCTYPE html><html>")).toBe(true);
    const rec = readRobots({ name: "X", domain: "x.example", kind: "store" }, "https://x.example/robots.txt", 200, "<html>blocked</html>", "now", "0");
    expect(rec.served).toBe("wall");
    expect(doorOf(rec)).toBe("unread");
  });
  test("a store that shuts an agent that comes for a person has a shut door", () => {
    const rec = readRobots({ name: "X", domain: "x.example", kind: "store" }, "https://x.example/robots.txt", 200, FILE, "now", "0");
    expect(rec.shutNamed).toEqual(["GPTBot", "ChatGPT-User"]);
    expect(doorOf(rec)).toBe("shut");
  });
});

describe("the survey as captured", () => {
  const records = survey.records as DoorRecord[];
  const sum = summariseSurvey(records);
  test("every record names where it was read and when", () => {
    expect(survey.capturedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const r of records) {
      expect(r.url.startsWith("https://")).toBe(true);
      expect(r.fetchedAt).toMatch(/^\d{4}-/);
    }
  });
  test("doors add up", () => {
    const unread = records.filter((r) => doorOf(r) === "unread").length;
    expect(sum.shut + sum.ajar + sum.open + unread).toBe(sum.stores);
    expect(sum.read + sum.wall + records.filter((r) => r.served === "error" || r.served === "missing").length).toBe(sum.stores);
  });
  test("every agent that comes for a person is one a maker documents", () => {
    for (const t of FOR_A_PERSON) expect(KNOWN_AGENTS.find((a) => a.token === t)?.doc).toMatch(/^https:\/\//);
  });
});
