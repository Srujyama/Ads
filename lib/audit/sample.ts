/**
 * A made-up day of access log for Halden Goods, the made-up store, so the audit has something to
 * read before you give it your own. The user agents are written the way each maker documents them;
 * the visits are invented.
 */
const UA = {
  chrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  chatgptUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  claudeUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  perplexityUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
  metaFetcher: "meta-externalfetcher/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
  googleAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 (compatible; Google-Agent)",
  mistralUser: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; MistralAI-User/1.0; +https://docs.mistral.ai/robots)",
  oaiSearch: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  perplexityBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  claudeSearch: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)",
  gptbot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
  claudebot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  ccbot: "CCBot/2.0 (https://commoncrawl.org/faq/)",
  bytespider: "Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)",
  metaAgent: "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
  amazonbot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot) Chrome/119.0.6045.214 Safari/537.36",
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  bingbot: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  ahrefs: "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
  python: "python-requests/2.32.3",
};

const MIX: [keyof typeof UA, number, number][] = [
  // user agent, visits, share answered 403
  ["chrome", 760, 0], ["safari", 610, 0], ["firefox", 130, 0],
  ["chatgptUser", 148, 0], ["perplexityUser", 61, 0], ["claudeUser", 44, 0], ["metaFetcher", 33, 0.2], ["googleAgent", 26, 0], ["mistralUser", 7, 0],
  ["oaiSearch", 72, 0], ["perplexityBot", 49, 0], ["claudeSearch", 21, 0],
  ["gptbot", 93, 0], ["claudebot", 64, 0], ["ccbot", 22, 0], ["bytespider", 41, 1], ["metaAgent", 28, 0], ["amazonbot", 19, 0],
  ["googlebot", 124, 0], ["bingbot", 43, 0], ["ahrefs", 31, 0], ["python", 27, 1],
];

const PAGES = [
  "/", "/c/boots", "/c/jackets", "/c/tents", "/c/stoves",
  "/search?q=waterproof+hiking+boots", "/search?q=rain+jacket+with+hood", "/search?q=two+person+tent", "/search?q=backpacking+stove",
  "/p/trailmark-ridge", "/p/fellwalk-low", "/p/corrie-alpine", "/p/northpine-shell", "/p/kestrel-rain", "/p/cairn-two", "/p/bivy-solo", "/p/cinder-micro",
  "/cart", "/help/returns", "/stores",
];
/** Agents and crawlers go to listing pages far more often than people do. */
const AGENT_PAGES = PAGES.slice(1, 17);
const OTHER_PAGES = ["/", "/help/returns", "/stores"];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cached: string | null = null;

export function sampleLog(): string {
  if (cached) return cached;
  const r = rng(20261209);
  const rows: { at: number; line: string }[] = [];
  for (const [who, visits, refusedShare] of MIX) {
    const person = who === "chrome" || who === "safari" || who === "firefox";
    for (let i = 0; i < visits; i++) {
      const pages = person ? PAGES : r() < 0.12 ? OTHER_PAGES : AGENT_PAGES;
      const at = Math.floor(r() * 86400);
      const path = pages[Math.floor(r() * pages.length)];
      const status = r() < refusedShare ? 403 : 200;
      const ip = `203.0.113.${1 + Math.floor(r() * 250)}`;
      const hh = String(Math.floor(at / 3600)).padStart(2, "0"), mm = String(Math.floor((at % 3600) / 60)).padStart(2, "0"), ss = String(at % 60).padStart(2, "0");
      rows.push({ at, line: `${ip} - - [05/Dec/2026:${hh}:${mm}:${ss} +0000] "GET ${path} HTTP/1.1" ${status} ${status === 200 ? 18000 + Math.floor(r() * 9000) : 512} "-" "${UA[who]}"` });
    }
  }
  rows.sort((a, b) => a.at - b.at);
  cached = rows.map((x) => x.line).join("\n") + "\n";
  return cached;
}
