/**
 * The AI agents this project can name with a source: each token is the one its maker documents.
 * "for a person" means the maker says it fetches a page because a person asked, which is the kind of
 * visit Eyeball is about. Tokens a robots.txt names that are not listed here are still counted, but
 * only by the name the file gives them.
 */
export type AgentKind = "for a person" | "search" | "training";

export type KnownAgent = { token: string; maker: string; kind: AgentKind; doc: string | null };

export const KNOWN_AGENTS: KnownAgent[] = [
  { token: "ChatGPT-User", maker: "OpenAI", kind: "for a person", doc: "https://platform.openai.com/docs/bots" },
  { token: "Claude-User", maker: "Anthropic", kind: "for a person", doc: "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler" },
  { token: "Perplexity-User", maker: "Perplexity", kind: "for a person", doc: "https://docs.perplexity.ai/guides/bots" },
  { token: "meta-externalfetcher", maker: "Meta", kind: "for a person", doc: "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers" },
  { token: "MistralAI-User", maker: "Mistral", kind: "for a person", doc: "https://docs.mistral.ai/robots" },
  { token: "Amzn-User", maker: "Amazon", kind: "for a person", doc: "https://developer.amazon.com/amazonbot" },
  { token: "Google-Agent", maker: "Google", kind: "for a person", doc: "https://developers.google.com/crawling/docs/crawlers-fetchers/allow-google-agent" },

  { token: "OAI-SearchBot", maker: "OpenAI", kind: "search", doc: "https://platform.openai.com/docs/bots" },
  { token: "Claude-SearchBot", maker: "Anthropic", kind: "search", doc: "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler" },
  { token: "PerplexityBot", maker: "Perplexity", kind: "search", doc: "https://docs.perplexity.ai/guides/bots" },
  { token: "DuckAssistBot", maker: "DuckDuckGo", kind: "search", doc: "https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot" },
  { token: "Amzn-SearchBot", maker: "Amazon", kind: "search", doc: "https://developer.amazon.com/amazonbot" },

  { token: "GPTBot", maker: "OpenAI", kind: "training", doc: "https://platform.openai.com/docs/bots" },
  { token: "ClaudeBot", maker: "Anthropic", kind: "training", doc: "https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler" },
  { token: "anthropic-ai", maker: "Anthropic", kind: "training", doc: null },
  { token: "Google-Extended", maker: "Google", kind: "training", doc: "https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers" },
  { token: "meta-externalagent", maker: "Meta", kind: "training", doc: "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers" },
  { token: "Applebot-Extended", maker: "Apple", kind: "training", doc: "https://support.apple.com/en-us/119829" },
  { token: "Amazonbot", maker: "Amazon", kind: "training", doc: "https://developer.amazon.com/amazonbot" },
  { token: "CCBot", maker: "Common Crawl", kind: "training", doc: "https://commoncrawl.org/ccbot" },
  { token: "Bytespider", maker: "ByteDance", kind: "training", doc: null },
  { token: "cohere-ai", maker: "Cohere", kind: "training", doc: null },
];

export const FOR_A_PERSON = KNOWN_AGENTS.filter((a) => a.kind === "for a person").map((a) => a.token);

export function known(token: string): KnownAgent | undefined {
  const t = token.toLowerCase();
  return KNOWN_AGENTS.find((a) => a.token.toLowerCase() === t);
}
