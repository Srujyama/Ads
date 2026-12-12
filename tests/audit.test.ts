import { describe, expect, test } from "vitest";
import { auditText, isListing, money } from "@/lib/audit/audit";
import { extractLine, safePath } from "@/lib/audit/extract";
import { reportMarkdown } from "@/lib/audit/report";
import { createLineReader } from "@/lib/audit/parse";
import { sampleLog } from "@/lib/audit/sample";
import { whoIs } from "@/lib/audit/visitors";

describe("who made the request", () => {
  test("names the agents their makers document", () => {
    expect(whoIs("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot")).toMatchObject({ name: "ChatGPT-User", maker: "OpenAI", kind: "for a person" });
    expect(whoIs("Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)")).toMatchObject({ name: "Claude-SearchBot", kind: "ai search" });
    expect(whoIs("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")).toMatchObject({ name: "ClaudeBot", kind: "ai training" });
    expect(whoIs("meta-externalfetcher/1.1")).toMatchObject({ maker: "Meta", kind: "for a person" });
    expect(whoIs("meta-externalagent/1.1")).toMatchObject({ maker: "Meta", kind: "ai training" });
  });
  test("keeps search engines, other bots and people apart", () => {
    expect(whoIs("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)").kind).toBe("search engine");
    expect(whoIs("python-requests/2.32.3").kind).toBe("other bot");
    expect(whoIs("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36").kind).toBe("person");
    expect(whoIs("-").kind).toBe("unknown");
  });
  test("a signed request is an agent whatever its user agent says", () => {
    expect(whoIs("Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36", '"https://chatgpt.com"')).toMatchObject({ maker: "chatgpt.com", kind: "for a person" });
  });
});

describe("reading a log line", () => {
  test("nginx and Apache combined", () => {
    const read = createLineReader();
    const hit = read('203.0.113.9 - - [05/Dec/2026:10:02:11 +0000] "GET /p/trailmark-ridge?size=10 HTTP/1.1" 200 18233 "-" "Mozilla/5.0 (compatible; Perplexity-User/1.0)"');
    expect(hit).toMatchObject({ path: "/p/trailmark-ridge?size=10", status: 200, ua: "Mozilla/5.0 (compatible; Perplexity-User/1.0)" });
  });
  test("Cloudflare Logpush JSON, with a signature header", () => {
    const read = createLineReader();
    const hit = read(JSON.stringify({ ClientRequestUserAgent: "Mozilla/5.0 Chrome/131", ClientRequestURI: "/search?q=tent", EdgeResponseStatus: 403, EdgeStartTimestamp: "2026-12-05T10:00:00Z", RequestHeaders: { "signature-agent": '"https://chatgpt.com"' } }));
    expect(hit).toMatchObject({ path: "/search?q=tent", status: 403, signatureAgent: '"https://chatgpt.com"' });
  });
  test("Google Cloud load balancer JSON, nested", () => {
    const read = createLineReader();
    const hit = read(JSON.stringify({ httpRequest: { requestUrl: "https://store.example/c/boots?page=2", status: 200, userAgent: "GPTBot/1.2" }, timestamp: "2026-12-05T10:00:00Z" }));
    expect(hit).toMatchObject({ path: "/c/boots?page=2", status: 200, ua: "GPTBot/1.2" });
  });
  test("CloudFront, with its #Fields line and encoded user agent", () => {
    const read = createLineReader();
    expect(read("#Version: 1.0")).toBeNull();
    expect(read("#Fields: date time cs-method cs-uri-stem sc-status cs(User-Agent)")).toBeNull();
    const hit = read("2026-12-05\t10:00:00\tGET\t/dp/B0TEST\t200\tMozilla/5.0%20(compatible;%20ClaudeBot/1.0)");
    expect(hit).toMatchObject({ path: "/dp/B0TEST", status: 200, ua: "Mozilla/5.0 (compatible; ClaudeBot/1.0)" });
  });
  test("CSV with a header", () => {
    const read = createLineReader();
    expect(read("timestamp,path,status,user_agent")).toBeNull();
    expect(read('2026-12-05T10:00:00Z,/p/x,200,"Mozilla/5.0 (compatible; ChatGPT-User/1.0, like so)"')).toMatchObject({ path: "/p/x", ua: "Mozilla/5.0 (compatible; ChatGPT-User/1.0, like so)" });
  });
  test("a line it cannot read is skipped, not guessed", () => {
    expect(createLineReader()("hello world")).toBeNull();
  });
});

describe("the audit of the made-up sample day", () => {
  const a = auditText(sampleLog());
  test("is the same every time and every line is read", () => {
    expect(auditText(sampleLog())).toEqual(a);
    expect(a.read).toBe(a.lines - 1); // the file ends with a newline
  });
  test("kinds add up to the lines read", () => {
    expect(Object.values(a.byKind).reduce((s, n) => s + n, 0)).toBe(a.read);
    expect(a.agents.reduce((s, r) => s + r.visits, 0)).toBe(a.ai);
    expect(a.forPerson).toBe(a.byKind["for a person"]);
  });
  test("listing visits never exceed visits, and the strip indexes real rows", () => {
    for (const r of a.agents) expect(r.listing).toBeLessThanOrEqual(r.visits);
    expect(a.forPersonListing).toBeLessThan(a.forPerson);
    expect(a.strip.length).toBe(Math.min(600, a.forPerson));
    for (const i of a.strip) expect(a.agents[i].kind).toBe("for a person");
  });
  test("the money is the reader's own arithmetic", () => {
    expect(money(a, 18, 0.08)).toEqual({ skipped: Math.round(a.forPersonListing * 18) / 1000, atToll: Math.round(a.forPerson * 8) / 100 });
    expect(money(a, 0, 0)).toEqual({ skipped: 0, atToll: 0 });
  });
  test("your own listing paths replace the defaults", () => {
    expect(isListing("/p/trailmark-ridge", ["/p/"])).toBe(true);
    expect(auditText(sampleLog(), { listing: ["/nothing-matches-this"] }).forPersonListing).toBe(0);
  });
});


describe("the extract a store hands over", () => {
  test("keeps the shopping words of a query string and drops everything else", () => {
    expect(safePath("/search?q=trail+shoes&session=abc123&email=a%40b.com&page=2")).toBe("/search?q=trail+shoes&page=2");
    expect(safePath("/p/corrie-alpine?utm_source=x&token=secret")).toBe("/p/corrie-alpine");
    expect(safePath("/c/tents#reviews")).toBe("/c/tents");
  });
  test("writes a line for an AI agent and none for a person", () => {
    const agent = extractLine({ ua: "Mozilla/5.0 AppleWebKit/537.36; compatible; ChatGPT-User/1.0; +https://openai.com/bot", path: "/search?q=stove&sid=9", status: 200, time: "t" }, ["/search"]);
    expect(agent).toMatchObject({ agent: "ChatGPT-User", kind: "for a person", path: "/search?q=stove", listing: true, signed: false });
    expect(Object.keys(agent!)).not.toContain("ip");
    expect(extractLine({ ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15", path: "/", status: 200, time: "t" }, ["/search"])).toBeNull();
  });
});

describe("the one-page report", () => {
  const a = auditText(sampleLog());
  test("leads with the count from the log and says once that the sample is made up", () => {
    const md = reportMarkdown(a, { store: "Halden Goods", perThousand: 18, toll: 0.02, sample: true });
    expect(md).toContain(`**${a.forPerson} visits came from an AI agent acting for a person.**`);
    expect(md.match(/made up/g)).toHaveLength(1);
    expect(md).toContain("It is a floor.");
  });
  test("prices nothing unless the reader gave a price", () => {
    expect(reportMarkdown(a)).not.toContain("$");
  });
});
