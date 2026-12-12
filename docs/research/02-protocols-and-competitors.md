# 02 · Protocols and competitors

Researched on 2026-12-09 between 23:37 and 23:53 PST, in one pass of about 15 minutes.
The session's web search allowance ran out at about 23:44, so three planned searches never ran.
Section 5 ends with what that left unchecked.

Confidence marks: `fetched` = I opened the page and read it. `snippet` = seen only in a search
result. `memory` = from training data, not checked today. Most rows are `snippet`. Open a `snippet`
row yourself before you quote it to a buyer.

## 1. The finding that matters most

**I found nobody selling what Eyeball does**: labelled sponsored listings carried by outside AI
agents, with a signed or verified record of what the agent showed. The parts exist, in different
hands, and none of them has the receipt.

| Part of Eyeball | Who already has it | What they do not have |
|---|---|---|
| A store's existing sponsored campaigns handed to an agent over a machine interface | Topsort (Sponsored Prompts over its MCP server), Mirakl Ads (MCP tool "Get Sponsored Products") | Both are described for the store's own on-site assistant. No check of who the agent is, no toll, no record of what the agent showed. |
| A retail media company supplying product picks to outside assistants | Criteo (Agentic Commerce Recommendation Service; first ad tech partner in OpenAI's ChatGPT ad pilot) | Not a store-side door. Nothing found on a signed record. Criteo's own 2026 guidance assumes no revenue from it. |
| Ads written into pages that outside agents read | Mobian, for TIME | The agent never agreed to carry them. Perplexity blocked them. Counting is Mobian tracking how often AI engines surface the text. |
| A store's ad arm putting its ads inside an outside assistant | Target and Roundel in ChatGPT (pilot, February 2026) | A two-party deal on OpenAI's surface. How it is paid for and measured is not disclosed. |
| Ads placed "within AI chatbots and to agents", with retailers as the advertisers | Gravity ($30.5M Series A reported 2026-08-06; clients include Best Buy and Target) | It buys space in AI apps for brands. It is not a store's own door. Seen in a search result only; open the source before relying on it. |
| An agent proving who it is | Web Bot Auth (IETF working group draft); Cloudflare signed agents; ChatGPT agent signs today | Says nothing about commerce terms or ads. |
| An agent paying to get in | Cloudflare pay per crawl, TollBit, x402, RSL | Price only. No "carry my ads instead". |
| A signed record of what an agent did | Four individual IETF drafts on agent receipts | None adopted, none about advertising. |

Searches I ran for this exact thing, and what came back:

- `"sponsored listings" OR "sponsored products" AI shopping agents retail media protocol startup verified impression agent 2026` → Topsort, Mirakl, Criteo, Google. No verified-impression product.
- `"AI agents" ads "signed receipt" OR "cryptographic receipt" OR "proof of impression" OR "verified impression" sponsored agent shown 2026` → only general agent-receipt drafts at the IETF and one blockchain test for human-verified ads. Nothing joining the two.
- `Topsort OR Koddi OR Kevel AI agents agentic retail media sponsored listings MCP 2026` → MCP servers for running campaigns (Topsort, Kevel) and a Koddi survey. No door for outside agents.

A search that finds nothing in 15 minutes is weak proof. A stealth company, or a feature inside a
Criteo or Topsort contract, would not show up.

## 2. Which standard already covers which Eyeball message

| Eyeball message | Already covered by | Not covered by anything I found |
|---|---|---|
| 1. Terms (`/.well-known/eyeball.json`: toll, floor, slots, labels) | A price for access: Cloudflare pay per crawl (HTTP 402), x402, RSL 1.0 (pay per crawl, pay per inference), IAB Tech Lab CoMP (commercial agreement before crawling) | "Carry my sponsored listings instead of paying" as a published term. A floor price and a slot count for agents. |
| 2. Signed visit (who the agent is, the errand, carry or toll) | Who the agent is: Web Bot Auth. Intent to pay: Visa Trusted Agent Protocol, Mastercard Agent Pay, Google AP2, x402 | The carry-or-toll offer. The person's limits stated to the store before it picks listings. |
| 3. Signed slate (plain results plus labelled sponsored listings) | Product results for agents: Google UCP, OpenAI ACP, Shopify Catalog, MCP tools. Sponsored products over MCP: Mirakl, Topsort (vendor interfaces, not standards) | A standard field that marks a listing as sponsored for an outside agent. A store signature over the slate. |
| 4. Signed report of what was shown | Nothing in any commerce or ad standard I found. Closest: AdCP delivery reporting (the seller tells the buyer what ran; no signing that I read) and individual IETF drafts for signed agent receipts | An agent's own signed statement of which listings it showed its person and which it left out. This is the unclaimed part. |

**The three the door must speak**, in order:

1. **Web Bot Auth** (HTTP Message Signatures, RFC 9421) for who the agent is. ChatGPT's agent already signs this way, and Akamai, Cloudflare, HUMAN and Vercel already verify it for stores. Visa's Trusted Agent Protocol is built on the same HTTP Message Signatures standard, with Cloudflare.
2. **HTTP 402 with x402** for the toll. Cloudflare has proposed an x402 scheme for pay per crawl, and Visa says its card specification is built to complement x402.
3. **MCP** as the way to hand over the slate. Topsort, Mirakl and Kevel already expose retail media over MCP, so a store's ad stack can be reached without new plumbing. Shape the product fields after UCP and ACP so agents do not need a second parser.

## 3. Web Bot Auth: the exact wire details

Source: draft-ietf-webbotauth-httpsig-protocol-01, "HTTP Message Signatures for automated traffic",
dated 2026-10-29, expires 2027-05-02, authors T. Meunier (Cloudflare) and S. Major (Google),
Web Bot Auth working group. https://datatracker.ietf.org/doc/html/draft-ietf-webbotauth-httpsig-protocol
(`fetched`; my read covered the first 100,000 of 110,121 characters, so the changelog was not read).

| Item | What the draft says |
|---|---|
| Headers | `Signature` and `Signature-Input` (RFC 9421), plus `Signature-Agent` |
| `Signature-Agent` | A Dictionary Structured Header (RFC 9651). Each member is a string holding an absolute `https` URI, with no parameters. Signers MUST send the dictionary form; verifiers MAY accept the older bare string. |
| Covered components | MUST cover at least one of `@authority` or `@target-uri`, and the `signature-agent` member keyed to the signature's own label, written `"signature-agent";key="sig1"`. To narrow scope, SHOULD also cover `@method`, `@path`, `@target-uri`, `@query-param`. If a body is covered, the agent MUST send and cover `Content-Digest` (RFC 9530). |
| Parameters | `created` MUST. `expires` MUST, recommended no more than 24 hours after `created`. `keyid` MUST be the base64url JWK SHA-256 thumbprint (RFC 7638; for Ed25519, RFC 8037 Appendix A.3). `tag` MUST be `web-bot-auth`. `nonce` optional. |
| Algorithms | The test vectors use `ed25519` and `rsa-pss-sha512`. My read found no stated required list. |
| Key directory | `/.well-known/http-message-signatures-directory`, served over HTTPS with status 200, media type `application/http-message-signatures-directory+json`, a JWK Set (RFC 7517). Redirects must not be followed. |

Example from section 5.2.5 of the draft (signature and key id are placeholders in the draft itself):

```
GET /path/to/resource HTTP/1.1
Host: origin.example.com
Signature: sig=abc==
Signature-Input: sig=("@authority" "signature-agent";key="sig");\
                 created=1700000000;\
                 expires=1700011111;\
                 keyid="ba3e64==";\
                 tag="web-bot-auth"
Signature-Agent: sig="https://signer.example.com"
```

Check before coding: an earlier individual draft made covering `signature-agent` conditional on the
header being present. Read section 4 of -01 to confirm the MUST. Appendix E has full test vectors.

Status and who signs:

| Fact | Source | Date | Confidence |
|---|---|---|---|
| The IETF Web Bot Auth working group is active; chairs David Schinazi and Rifaat Shekh-Yusef; area director Mike Bishop. Its charter calls for standards-track documents. | IETF Datatracker, https://datatracker.ietf.org/wg/webbotauth/about/ | checked 2026-12-09 | snippet |
| The main draft is at revision -01 and is not yet an RFC. No IESG review date found. | https://datatracker.ietf.org/doc/draft-ietf-webbotauth-httpsig-protocol/ | 2026-10-29 | fetched |
| At IETF 126 (Vienna, 2026-07-22) a commenter suggested moving this toward a general HTTP client identification mechanism in the HTTP working group. | Minutes, https://datatracker.ietf.org/doc/minutes-126-webbotauth/ | 2026-07-22 | snippet |
| Eric Rescorla and Richard Barnes have an individual draft on anonymous bot authentication. | https://datatracker.ietf.org/doc/draft-rescorla-anonymous-webbotauth/ | July 2026 | snippet |
| Cloudflare classes a "signed agent" as an agent directed by an end user whose platform signs its requests with Web Bot Auth. First cohort: ChatGPT agent, Goose from Block, Browserbase, Anchor Browser. The post does not mention Visa, Mastercard or payments. | Cloudflare blog, https://blog.cloudflare.com/signed-agents/ | 2025-08-28 | fetched |
| ChatGPT's cloud browser sends `Signature`, `Signature-Input` and `Signature-Agent`; `Signature-Agent` is exactly `"https://chatgpt.com"`; its keys are at `https://chatgpt.com/.well-known/http-message-signatures-directory`. "Akamai, Cloudflare, HUMAN, and Vercel verify ChatGPT request signatures automatically." The page names no algorithm. | OpenAI, https://developers.openai.com/commerce/agent-access (the old help article https://help.openai.com/en/articles/11845367-chatgpt-agent-allowlisting redirects here) | checked 2026-12-09 | fetched |
| The same OpenAI page offers a store nothing for the visit: no terms, ads or fees are mentioned. It says: "Sites that block access may lose users or customers who turn to other sources to make decisions." | OpenAI, https://developers.openai.com/commerce/agent-access | checked 2026-12-09 | fetched |
| Whether Google's, Anthropic's, Meta's, Perplexity's or Amazon's agents sign with Web Bot Auth | not found | | |

## 4. Protocols and standards, December 2026

| Protocol | Who is behind it | What it covers | Who has shipped it | Covers which Eyeball message | Source, date, confidence |
|---|---|---|---|---|---|
| Web Bot Auth | IETF working group; authors at Cloudflare and Google | Agent identity by signed HTTP requests | ChatGPT's agent signs; Akamai, Cloudflare, HUMAN and Vercel verify | 2 (identity only) | See section 3 |
| Cloudflare pay per crawl and AI Crawl Control | Cloudflare | A site charges crawlers per request by HTTP 402; Cloudflare is merchant of record. Added a discovery API, custom pricing and a `crawler-error` header on 2025-12-10. An April 2026 Cloudflare post proposes an x402 deferred payment scheme for it. Docs still list pay per crawl as private beta. | Cloudflare customers | 1 (toll only) | https://blog.cloudflare.com/introducing-pay-per-crawl/ (2025-07-01); https://blog.cloudflare.com/author/cam-whiteside/rss (April 2026); https://developers.cloudflare.com/changelog/post/2025-12-10-pay-per-crawl-enhancements/index.md (2025-12-10); https://developers.cloudflare.com/ai-crawl-control/llms-full.txt · snippet |
| Cloudflare Wallets, `cloudflare.pay`, Monetization Gateway | Cloudflare | Agents hold stablecoins and pay; an optional identity handle; charging any caller for any resource. Waitlist opened 2026-07-01; funding and merchant support described as future. | Announced August 2026 | 1, 2 (payment only) | Search Engine Journal, https://searchenginejournal.com/cloudflare-gives-ai-agents-wallets-that-pay-for-what-they-access/584959 (August 2026) · snippet, one secondary source |
| x402 | Created by Coinbase; given to the Linux Foundation in April 2026. The x402 Foundation launched operationally on 2026-07-14 with 40 members, 17 of them premier, including Visa, Mastercard, American Express, Stripe, Adyen, Google, AWS, Cloudflare, Shopify and Coinbase | Payment over HTTP 402, mostly machine to machine | In production; most activity on Base, Solana, Polygon | 1, 2 (toll) | Linux Foundation, https://www.linuxfoundation.org/press/linux-foundation-announces-operational-launch-of-x402-foundation-to-standardize-internet-native-payments-for-ai-agents-and-applications (2026-07-14); PYMNTS, https://pymnts.com/news/2026/40-finance-and-tech-giants-unite-to-standardize-agentic-payments; Visa, https://www.visa.com/en-us/thought-leadership/innovation/agentic-payments-from-the-ground-up · snippet |
| Visa Trusted Agent Protocol | Visa, "Developed in collaboration with Cloudflare"; early feedback from Adyen, Checkout.com, Coinbase, Fiserv, Microsoft, Shopify, Stripe, Worldpay and others | "Built upon the foundational HTTP Message Signatures standard and aligned with WebAuthn." Tells a merchant three things: the agent's intent (look up or buy a specific product), whether the consumer is known to the merchant, and optional payment data. | Launched 2025-10-14. Visa said in July 2026 that live agent transactions were running in Europe with 30+ issuers (`snippet`). | 2 (identity and intent at checkout). The nearest thing to Eyeball's signed visit, without the carry-or-toll offer. | Help Net Security, https://www.helpnetsecurity.com/2025/10/14/visa-trusted-agent-protocol/ (2025-10-14) · fetched. Visa's own release, https://corporate.visa.com/en/sites/visa-perspectives/press-releases/visa-unveils-trusted-agent-protocol-for-ai-commerce.html, returned 404 when I opened it. |
| Visa card specification for the Machine Payments Protocol | Visa | Card payments by machines; "built … to complement" x402 | Spec and developer docs live | 2 (payment) | https://corporate.visa.com/en/sites/visa-perspectives/innovation/visa-card-specification-sdk-for-machine-payments-protocol.html · snippet |
| Mastercard Agent Pay | Mastercard | Agent payments on cards; a Merchant Acceptance Framework | Launched April 2025; Citi and US Bank first issuers | 2 (payment) | https://www.digitalcommerce360.com/2025/10/16/visa-mastercard-both-launch-agentic-ai-payments-tools/ (2025-10-16) · snippet |
| Google UCP (Universal Commerce Protocol) | Google, developed with Shopify, Target, Walmart, Etsy; 20+ partners | The whole purchase flow for agents; checkout in AI Mode and Gemini. Expanding to lodging and food. | Announced 2026-01-11; simpler Merchant Center onboarding announced 2026-03-19 | 3 (plain results only). Google's UCP developer page mentions no ads, no sponsored field and no agent signing; it says "UCP is fully compatible with protocols such as" AP2, A2A and MCP (`fetched`). | https://developers.google.com/merchant/ucp (checked 2026-12-09) · fetched; https://blog.google/products/ads-commerce/agentic-commerce-ai-tools-protocol-retailers-platforms/; https://www.techcrunch.com/2026/01/11/google-announces-a-new-protocol-to-facilitate-commerce-using-ai-agents/; https://developers.google.com/merchant/ucp · snippet |
| Google AP2 | Google | How an agent is allowed to move money; narrower than UCP | Works alongside UCP, A2A, MCP | 2 (payment) | SiliconANGLE, https://siliconangle.com/2026/01/11/google-debuts-universal-commerce-protocol-streamline-agentic-shopping-automation/ (2026-01-11) · snippet |
| OpenAI ACP and Instant Checkout | OpenAI with Stripe; open source | Checkout inside ChatGPT. Merchants pay a fee on completed purchases (amount not found). OpenAI says Instant Checkout items are not ranked higher. | Launched 2025-09-29 | 3 (plain results). OpenAI's product feed schema has an Ads section: `is_ads_eligible` ("Set `true` for products Ads should process.") and `ads_metadata`. That feeds OpenAI's own ads. It is not a store's sponsored label. | https://openai.com/index/buy-it-in-chatgpt/ (2025-09-29) · snippet; https://developers.openai.com/commerce/specs/feed (checked 2026-12-09) · fetched |
| Shopify Agentic Storefronts and Catalog | Shopify | One setup sells into ChatGPT, Copilot, AI Mode, Gemini. An Agentic plan lets non-Shopify brands list in Catalog. | Announced 2026-03-24 | 3 (plain results) | https://www.shopify.com/news/ai-commerce-at-scale; https://shopify.com/news/agentic-commerce-momentum · snippet |
| AdCP (Ad Context Protocol) | AgenticAdvertising.org; founders PubMatic, Scope3, Swivel, Triton Digital, Optable, Yahoo; 150+ members reported | Agents buying and selling media. Version 3.3 (2026-12-03) added TV, print, billboards, creator posts. | Launched 2025-10-15; Prebid took over the Prebid Sales Agent 2026-01-29 | Nearer to 3 and 4 than any other standard. Its repo lists Media Buy, Creative, Signals, Accounts, Governance, Brand and Sponsored Intelligence ("conversational brand experiences"), plus Trusted Match for serve-time decisions with AI assistants and retail media among its channels. Media Buy has delivery reporting (`get_media_buy_delivery`). The repo page describes no signed record of what was shown. Its `signatures` directory is a ledger of contributors who agreed to the IPR policy, not message signing (`fetched`). It is brand agent to seller agent, not shopper's agent to store. | GitHub, https://github.com/adcontextprotocol/adcp (checked 2026-12-09) · fetched; PPC Land, https://ppc.land/adcp-3-3-lets-ai-agents-buy-tv-spots-and-print-alongside-programmatic/ (2026-12-03); Adweek, https://www.adweek.com/media/adcp-ad-context-protocol-agentic-advertising-standard/ (2025-10-15) · snippet |
| IAB Tech Lab ARTF and agentic roadmap | IAB Tech Lab | Agents taking part in real-time bidding; roadmap extends existing standards, with MCP, A2A, gRPC | ARTF v1.0 out for public comment; roadmap published 2026-01-06 | None | AdExchanger, https://www.adexchanger.com/platforms/the-iab-tech-lab-releases-its-first-framework-for-agentic-ad-buying-standards/; https://www.newscaststudio.com/2026/01/06/iab-tech-lab-releases-roadmap-to-scale-agentic-advertising (2026-01-06) · snippet |
| IAB Tech Lab CoMP (was LLM Content Ingest API) | IAB Tech Lab | LLMs must have a commercial agreement with a publisher before crawling | v1.0 out for public comment 2026-03-10. No final version found. | 1 (terms for access) | PR Newswire, https://tools.prnewswire.com/en-us/live/20823/release/20260310EN06615 (2026-03-10); https://ppc.land/iab-tech-labs-comp-spec-forces-llms-to-pay-before-they-crawl/ · snippet |
| RSL 1.0 (Really Simple Licensing) | RSL Collective; 1,500+ supporting organisations reported, including Reddit, Yahoo, Ziff Davis, O'Reilly, The Guardian | Machine-readable licence terms: attribution, pay per crawl, pay per inference | Published 2025-12-10, status "Recommendation" | 1 (terms for access) | https://rslstandard.org/rsl (2025-12-10); The Register, https://www.theregister.com/2025/12/10/really_simple_licensing_spec_takes/; https://mediacopilot.ai/rsl-licensing-standard-hits-1-0-gains-support-from-1500-publishers/ · snippet |
| MCP in retail media | Anthropic's protocol, used by Topsort, Mirakl, Kevel, Criteo | Ad servers and campaign tools callable by agents | Topsort MCP server 2026-03-27; Mirakl 2026-04-30; Kevel August 2026 | 3 (transport) | See section 5 |
| Signed agent receipts | Individual authors at the IETF | Signed records of what an agent did | Drafts only: draft-farley-acta-signed-receipts, draft-chueayen-attestation-receipts, draft-noa-scitt-ai-agent-receipt, draft-xkumakichi-xaip-receipts | 4 in spirit; none about ads | https://datatracker.ietf.org/doc/draft-farley-acta-signed-receipts/; https://datatracker.ietf.org/doc/html/draft-chueayen-attestation-receipts-05 (October 2026) · snippet |
| Amazon Ads for agentic shopping | Amazon | Sponsored ads inside Amazon's own assistants only: "Existing sponsored ads campaigns are automatically eligible to serve in Alexa for Shopping". Its MCP server "connects external AI agents to Amazon Ads API", which is for running campaigns, not for carrying Amazon's ads. | Live | None for outside agents | https://advertising.amazon.com/library/news/agentic-shopping-advertising (date not captured) · fetched |
| Meta, Reddit: a published protocol for outside shopping agents | | | | | not found |

## 5. Companies

### Closest to Eyeball

| Company | What it sells, to whom | Price, funding, traction | Overlap with Eyeball | Source, date, confidence |
|---|---|---|---|---|
| Topsort | Auction-based retail media infrastructure for marketplaces. **Sponsored Prompts**: sponsored product tiles in a marketplace chatbot's answer when the shopper's prompt matches a campaign, served through the Topsort MCP server. | "no additional platform fee"; spend "is billed as usual for sponsored listings when products from a sponsored prompt campaign are shown". Reporting is "via ad hoc reporting or data room access". No customers named. Funding not found. | High. Same buyer, same existing campaigns, agent-shaped ad slot. Missing: outside agents, identity, toll, any record of what was shown, any label rule. | https://www.topsort.com/post/introducing-sponsored-prompts-the-first-agentic-ad-format-for-retail-media (no date on page) · fetched. Press release April 2026, https://www.accessnewswire.com/newsroom/en/computers-technology-and-internet/topsort-launches-first-agentic-ad-format-for-retail-media-sponsor-1159790 · snippet. MCP server 2026-03-27, https://www.accessnewswire.com/newsroom/en/computers-technology-and-internet/topsort-launches-mcp-server-to-power-agent-operated-retail-media-1152231 · snippet |
| Mirakl Ads | Retail media ad server for retailers and marketplaces. Its ad server "is now available as a native Model Context Protocol (MCP) tool", called "Get Sponsored Products". | Existing customers switch it on "with zero changes required for your live campaigns". Price, customers, traction not found. | High. The page says it lets "retailers … retrieve and display sponsored products directly within their onsite shopping agents" and also that it is "natively callable by any LLM-based shopping agent". Says nothing on counting, billing, labels or verification. | https://www.mirakl.com/blogs/retail-media/retail-media-agentic-commerce-mcp-native-ad-serving-mirakl-ads/ (2026-04-30) · fetched |
| Criteo | Retail media and commerce ads. Agentic Commerce Recommendation Service supplies product picks to AI shopping assistants; aimed at LLM platforms and personal shopping agents. Named first ad tech partner in OpenAI's ChatGPT ad pilot. | Public company. Its CFO said 2026 guidance assumes no revenue from these. Claims up to 60% better relevancy in its own test. | High. It holds retailers' sponsored-product demand and talks to the agent makers. "The service is available through Criteo's Model Context Protocol (MCP)", and Criteo says it is testing with a major LLM platform it does not name. The release mentions no sponsored placements and no record of what the assistant showed. | https://www.criteo.com/news/press-releases/2026/02/criteo-introduces-agentic-commerce-recommendation-service-to-power-ai-shopping-assistants/ (2026-02-05) · fetched; https://finance.yahoo.com/news/criteo-q4-earnings-call-highlights-145216684.html; Digiday, https://digiday.com/media-buying/ad-tech-briefing-criteo-named-first-ad-tech-partner-to-openais-chatgpt-ad-pilot · snippet |
| Mobian | Ads for AI agents on publishers' markdown pages. Writes FAQ-style sponsored text from a brand brief, inserts it into TIME's bot-read pages, tracks how often AI engines surface it. | First buyers Ally Bank and Project Management Institute. Price and funding not found. | Medium. Same idea of ads for agents, on publishers, without the agent's consent. Perplexity blocked it on 2026-08-11. | Digiday, https://digiday.com/media/perplexity-blocks-times-ads-served-to-ai-agents-calling-them-deceptive/ (2026-08-11) · fetched; https://digiday.com/media/time-has-started-serving-ads-to-ai-agents/ · snippet |
| Kevel | Ad server APIs for retailers. Says an agent can run Kevel (inventory, campaigns, reporting) through MCP. | Not found | Medium. Agent-operated ad ops, not ads shown to shoppers' agents. | https://www.kevel.com/blog/the-buyer-is-becoming-a-bot-what-agentic-commerce-means-for-retail-media (August 2026) · snippet; the page returned 404 when I opened it |
| Koddi | Commerce media ad platform. In 2026 it published research, not an agent product that I found. | Survey of 150 commerce media leaders and 750 consumers: 70% of leaders already use AI agents for analysis and automation. | Low today. | https://koddi.com/news/new-koddi-agentic-commerce-research/ (2026-06-10) · snippet |

### The door: identity, tolls, bot management

| Company | What it sells, to whom | Price, funding, traction | Overlap | Source, date, confidence |
|---|---|---|---|---|
| Cloudflare | Bot management, signed agents, AI Crawl Control, pay per crawl, Wallets, Monetization Gateway, to any site on its network | Public company. Pay per crawl still listed as private beta. | High on the door and the toll. No ads. | Section 4 |
| TollBit | Bot paywall and analytics for publishers | Raised $24M Series A led by Lightspeed (2024-10-22) after a seed of nearly $7M. Nearly 20% of its network of nearly 7,000 publisher sites has made money from the paywall, per its CEO Toshit Panigrahi. Its site claims 2.6B+ AI bots sent to the paywall in H1 2026. | Medium. Same toll, publishers not stores, no ads. | Press Gazette, https://pressgazette.co.uk/platforms/publishers-urged-to-embrace-future-where-bot-readers-provide-majority-of-revenue/; https://tollbit.com/; https://www.cbinsights.com/company/tollbit · snippet |
| Skyfire | Agent identity and payments (KYAPay protocol, agent checkout) | About $9.5M raised, including Coinbase Ventures and a16z CSX. An F5 bot defense integration was due by 2026-04-30. No 2026 round found. | Medium. Identity and payment, no ads. | The Block, https://www.theblock.co/post/322742/coinbase-ventures-and-a16zs-csx-bring-skyfires-total-funding-raised-to-9-5-million; https://www.streetinsider.com/Business+Wire/Skyfire+Launches+Open+KYAPay+Protocol+With+Agent+Checkout/24981183.html · snippet |
| HUMAN Security | AgenticTrust: identifies and classifies 30+ consumer AI agents for commerce sites | Launched 2025-07-30; added visibility features and an Adobe integration in April 2026 | Medium. It decides who gets in; it does not monetise the visit. | https://www.humansecurity.com/platform/solutions/agentic-commerce/ · snippet |
| DataDome | "Agent Trust Management" for agentic traffic | Says its network handled nearly 8 billion AI agent requests in the first two months of 2026 | Medium, same reason | https://datadome.co/agent-trust-management/agentic-commerce-security/; https://datadome.co/changelog/agent-trust-at-datadome-the-ai-control-plane-for-managing-agentic-traffic/ · snippet |
| Akamai | Bot management; verifies ChatGPT agent signatures automatically; published a commerce attack report | Commerce the most targeted industry for AI bot activity, up 19% year over year in 2025 | Medium, same reason | https://www.akamai.com/blog/security/2026/jul/smash-grab-scale-agentic-ai-reshaping-threat-commerce (2026-07-15) · snippet |

### Agent makers and their own ads

| Company | What it has done | Overlap | Source, date, confidence |
|---|---|---|---|
| OpenAI | Ads in ChatGPT since 2026-02-09. "Sponsored ads from Target and its retail media arm Roundel will appear alongside shopping conversations on ChatGPT" (Retail Brew, `fetched`); they are marked "Sponsored"; payment and measurement are not disclosed. On 2026-09-16 it added an Ads Manager plugin, a Shopify app and HubSpot. It is testing "Sponsored Agents", which "do not support purchases". | High as a rival for the same ad money. It sells its own ad slots on its own surface and deals with retailers one by one. | eMarketer, https://www.emarketer.com/content/retailers-stress-testing-economics-of-chatgpt-ads; Retail Brew, https://www.retailbrew.com/stories/2026/02/14/target-drops-ads-within-chatgpt (2026-02-14); https://openai.com/index/reimagining-advertising-with-ai/ (2026-09-16); https://www.techrepublic.com/article/chatgpt-sponsored-agents-openai-ads/ · snippet |
| Google | "Direct Offers" pilot: advertisers show exclusive offers in AI Mode; ties to UCP checkout | High as a rival; own surface | https://blog.google/products/ads-commerce/agentic-commerce-ai-tools-protocol-retailers-platforms/ (2026-01-11) · snippet |
| Amazon | Sponsored Products prompts and Sponsored Brands prompts in its own assistant since March 2026; Rufus folded into Alexa for Shopping on 2026-05-13; existing campaigns are eligible automatically. Buy for Me reaches other merchants' sites. Blocks outside agents. | It is the model for what Eyeball offers every other store: ads inside an agent, from existing campaigns. Closed to others. | Search Engine Land, https://searchengineland.com/amazon-turns-alexa-into-a-shopping-agent-and-an-advertising-platform-479905; Adweek, https://www.adweek.com/commerce/amazon-brings-ads-to-rufus/; eMarketer, https://www.emarketer.com/content/amazon-implements-guardrails-ai-agents-threaten-traffic-ad-revenues; https://tinuiti.com/blog/amazon/amazon-agentic-commerce/ · snippet |
| Microsoft | Copilot Checkout launched 2026-01-08 with PayPal, Shopify, Stripe; Shopify merchants enrolled automatically with an opt-out | Low to medium | Axios, https://www.axios.com/2026/01/08/microsoft-ai-copilot-checkout (2026-01-08); https://www.geekwire.com/2026/microsoft-launches-copilot-checkout-joining-the-ai-shopping-race-against-amazon-google-and-openai/ · snippet |
| Perplexity | In-chat shopping with PayPal checkout; partnered with Firmly for a merchant network. Blocked TIME's agent ads and warned of a "trust score" downgrade for publishers that run them. | It is the agent maker most on record refusing ads put in front of its agent. | eMarketer, https://www.emarketer.com/content/perplexity-agentic-shopping-relaunch-paypal-black-friday · snippet; Digiday 2026-08-11 · fetched |
| Meta (Muse) | Shut out by Amazon since 2026-09-20. In talks with Amazon as of 2026-11-25 over how search results and advertising would be handled; one report says a deal could let Muse have a say in whether shoppers see Amazon's sponsored listings. No signed deal reported as of late November 2026. | A deal here would be Eyeball's exchange, struck by two giants without a middleman. | Fortune, https://fortune.com/2026/11/25/exclusive-amazon-meta-talks-deal-muse-ai-shopping-agent-blockade/ (2026-11-25) · fetched: the open points are "how the companies will handle search results and advertising in any deal", and "Amazon is worried about losing advertising revenue and about the quality of the product search results Muse would surface". TechRepublic, https://www.techrepublic.com/article/news-amazon-meta-muse-shopping-talks/; Inc., https://www.inc.com/kit-eaton/amazon-meta-ai-agents-future-shopping-technology/91443060 · snippet. A December announcement could be missing from my search. |
| Reddit | Plans to test an MCP server in 2027 so that advertisers' agents can buy ads in Reddit Max | **This is buy-side automation, not ads shown to agents that read Reddit.** See section 8. | The Keyword, https://www.thekeyword.co/news/reddit-ai-agent-ad-buying (2026-11-30), reporting a Business Insider interview with COO Jen Wong of 2026-11-25 · fetched |

### Ads inside AI apps (the other side of the market)

These pay the AI app, not the store. They show investors fund "ads meet AI"; they do not sell to a retail media head.

| Company | Funding and facts | Source, date, confidence |
|---|---|---|
| Koah | $20.5M Series A led by Theory Ventures, February 2026; over $26M total; calls itself "AdSense for AI" | Adweek, https://www.adweek.com/media/koah-adsense-for-chatgpt-series-a/ · snippet |
| Kontext | $10M seed led by M13, announced 2025-04-01 | Adweek, https://www.adweek.com/programmatic/pitch-deck-kontext-raises-10-million-funding-ads-in-ai-chatbots/; https://ppc.land/kontext-secures-10m-to-scale-ai-powered-advertising-in-genai-apps/ · snippet |
| ZeroClick | Launched with $55M, from veterans of Honey; year not in the snippet | LA Business Journal, https://labusinessjournal.com/technology/zeroclick-blends-advertising-ai/ · snippet |
| Thrad | Announced a $1M fund of advertiser spend on 2026-10-15; no round found | The Drum, https://www.thedrum.com/profile/thrad/article/thrad-launches-1-million-fund-to-support-the-next-generation-of-advertising · snippet |
| Gravity | $30.5M Series A reported 2026-08-06. A buying platform that places ads "within AI chatbots and to agents" and a selling platform for AI app developers. Clients named: Best Buy, Target, Vercel, MongoDB. Said to be exploring "agent-to-agent" ads. | Seen in a search summary only; the source page was not pinned. · snippet |
| Firsthand | $26M reported 2025-03-04. Brand agents that run on a brand's own site and on other sites as paid media. | Axios, https://www.axios.com/2025/03/04/firsthand-brand-agents-marketers · snippet |

### Payments and licensing neighbours

| Company | Facts | Overlap | Source, date, confidence |
|---|---|---|---|
| Firmly | Agentic checkout for merchants. $15M Series A led by Squarepoint Capital, with J.P. Morgan Payments, Mastercard, Samsung Next; about $20M total. Builds Perplexity's merchant network. | Low; a possible partner | GeekWire, https://geekwire.com/2026/jpmorgan-and-mastercard-back-seattle-startup-firmlys-bet-on-ai-shopping-agents/ (2026) · snippet |
| Nekuda | Agent payments. $5M led by Madrona with Amex Ventures and Visa Ventures, May 2025 | Low | Business Wire, https://www.businesswire.com/news/home/20250514808097/en · snippet |
| Nevermined | Agent-to-agent payments. $4M, January 2025 | Low | PYMNTS, https://pymnts.com/news/investment-tracker/2025/nevermined-raises-4-million-to-help-ai-agents-pay-and-get-paid · snippet |
| ProRata (Gist) | Licensed-content answer engine. Pays publishers 50% of Gist revenue; $40M Series B; reports 1,000+ advertisers | Low; publishers only | Digiday, https://digiday.com/media/boston-globe-future-vox-media-join-proratas-generative-ai-licensing-model; MediaPost, https://www.mediapost.com/publications/article/411240/publishers-payday-company-forms-content-partners.html · snippet |
| ScalePost | AI content licensing marketplace; takes roughly 15% of rights holders' revenue per one report | Low; a fee benchmark near Eyeball's 12% | Forbes Australia, https://www.forbes.com.au/news/innovation/these-startups-are-making-ai-companies-pay-up-for-taking-content/ · snippet |
| Dappier | Marketplace for publishers to sell content to LLM builders; $2M seed June 2024; nothing from 2026 found | Low | TechCrunch, https://techcrunch.com/2024/06/26/dappier-is-building-a-marketplace-for-publishers-to-sell-their-content-to-llm-builders (2024-06-26) · snippet |

**Not found.** One combined search for Epsilon Retail Media, Instacart Carrot Ads, Moloco and Rokt
returned nothing specific to any of them. Three searches never ran because the search allowance was
used up: (a) PubMatic, Magnite, Kite and Paid; (b) whether Walmart Connect or Instacart sell
sponsored products inside ChatGPT or Gemini; (c) whether Visa's Trusted Agent Protocol is built on
Web Bot Auth. I answered (c) by opening a page instead (section 4: it is built on HTTP Message
Signatures with Cloudflare; the article does not name Web Bot Auth). Treat (a) and (b) as open
questions, not as "nothing there". Gravity's source page could not be found either: the two result
links I tried were a 404 and an article about a different company.

## 6. Verdict

| Competitor | Threat | Why | What Eyeball should do |
|---|---|---|---|
| Topsort | High | Already serves sponsored products into agent conversations from existing campaigns, at no extra fee, to the same buyer | Partner first, beat second. Offer the door and the receipt as the layer that lets Sponsored Prompts reach outside agents. |
| Mirakl Ads | High | Its MCP tool is already "callable by any LLM-based shopping agent" | Same as Topsort: partner. |
| Criteo | High | Powers sponsored listings for many retailers and is inside OpenAI's ad pilot | Avoid a head-on fight. Sell the receipt as something Criteo does not sign. Expect it to copy. |
| Cloudflare | High | Owns the door on a large part of the web; co-author of the identity draft; has tolls and wallets | Adopt its standards (Web Bot Auth, 402). Run behind it, not against it. |
| OpenAI, Google, Amazon | High | They sell their own ads on the agent's surface and cut deals with big retailers directly | Avoid. Do not pitch an agent ad network. Sell to stores that are too small for a bilateral deal. |
| Mobian | Medium | First to sell ads for agents; got blocked | Beat on consent: the agent chooses to carry, and reports. Use the Perplexity block as the cautionary tale. |
| TollBit | Medium | Has the toll and 7,000 publisher sites; could add ads | Avoid publishers as a first market; partner later. |
| HUMAN, DataDome, Akamai | Medium | They already decide which agents get in at large retailers | Partner. Read their signals instead of rebuilding detection. |
| Kevel, Koddi | Low to medium | Hold the ad server at retailers; nothing agent-facing for outside agents found | Partner as channels. |
| Skyfire, Visa, Mastercard, x402 | Low | Identity and payment rails, no ads | Adopt. |
| AdCP | Medium | 150+ members, already has delivery reporting and lists AI assistants and retail media as channels. It could define the "what was shown" message itself. | Adopt its vocabulary where it fits. Read its delivery-reporting spec this week. Propose the signed report there once a pilot exists. |
| IAB Tech Lab | Low | Real-time bidding and crawl licensing, a different conversation | Watch. |
| Gravity | Medium, unverified | Reported to place ads "to agents" with Best Buy and Target as clients and $30.5M raised. If it adds a record of what the agent showed, it is the nearest startup. | Open the source first. It sells to brands and AI apps; Eyeball sells to the store. Find out which side Best Buy and Target are on. |
| Koah, Kontext, ZeroClick, Thrad, Firsthand | Low | They pay AI apps, not stores | Avoid; cite as proof of investor interest. |
| Firmly, Nekuda, Nevermined, ProRata, ScalePost, Dappier | Low | Checkout, payment, licensing | Ignore for now. |

## 7. What is still unclaimed

1. **The signed report of what the agent showed.** None of the fetched vendor pages (Topsort, Mirakl, Criteo) describes any record, signature or verification. Topsort's reporting is "ad hoc". No commerce standard in section 4 has such a message. One caveat: AdCP has delivery reporting (`get_media_buy_delivery`), which is the seller telling the buyer what ran. Its `signatures` directory turned out to be a contributor ledger, not signed messages. I read its repo front page, not its full docs, so read the delivery-reporting spec before saying "nobody".
2. **Carry or toll as one published choice.** Every toll product (Cloudflare, TollBit, x402, RSL, CoMP) prices access. None offers "carry my sponsored listings instead".
3. **A store's own campaigns reaching outside agents with the agent's agreement.** Topsort and Mirakl describe the store's own assistant. Mobian reaches outside agents without their agreement and was blocked.
4. **A neutral party between many stores and many agents.** What exists is bilateral: Target and Roundel with OpenAI, Amazon and Meta in talks.
5. **A machine-readable "sponsored" label an outside agent can pass on.** Google's UCP developer page mentions no ads or sponsored field. OpenAI's product feed has `is_ads_eligible` and `ads_metadata`, which hand the store's products to OpenAI's own ad system. Neither is a label the store sets and the agent carries. The Topsort and Mirakl pages describe no label either.

## 8. Two lines in this repo to tighten

- **Reddit.** `README.md` says "Reddit is planning an agent-facing ad server for 2027", which reads as Reddit serving ads to agents. The Keyword (2026-11-30, `fetched`) describes an MCP server so that an advertiser's agent can buy campaigns in Reddit Max. That is ad buying by agents. It is not Reddit showing ads to the agents that read Reddit. The wording in `app/standoff/record.ts` (a server so that agents can buy ads) is nearer the source. I did not open the Business Insider original.
- **TIME's ads were labelled.** Digiday (2026-08-11, `fetched`) reports TIME marked them "sponsored content" at the top. Perplexity still blocked them and spoke of "deceptive advertising like markdown ads". The README's "hidden ads" is fair in that people never see them, but the bot was told they were sponsored, and that did not win the agent maker over.

## What this means for Eyeball

- **Build on Web Bot Auth, not a private signature.** ChatGPT's agent already signs with RFC 9421 and four vendors verify it for stores (section 3). Accept `Signature`, `Signature-Input` and `Signature-Agent` at the door, and fetch keys from `/.well-known/http-message-signatures-directory`.
- **Use HTTP 402 and x402 for the toll.** Cloudflare, Visa and Mastercard are all lining up behind it (section 4). Do not invent a payment message.
- **Expose the slate as an MCP tool.** Topsort, Mirakl and Kevel already speak MCP to agents (section 5), so a store's ad stack can plug in.
- **The product is the receipt.** Messages 1 to 3 are each partly covered by someone bigger. Message 4, the signed report of what was shown, is covered by nobody (section 7). Lead with it.
- **Sell with the retail media platforms, not against them.** Topsort and Mirakl have the campaigns and the buyer and charge nothing extra for the agent slot. Eyeball's audit and receipt can sit on top of their ad server.
- **The log audit is still the right first step.** HUMAN, DataDome and Akamai already classify agents for retailers; an audit that reads those logs needs no integration and shows the visits that carried no ads.
- **Pitch stores that cannot get a bilateral deal.** Target got a pilot with OpenAI; Amazon negotiates with Meta. Mid-size stores and marketplaces have no such seat.
- **Use Mobian and Perplexity as the lesson.** Ads slipped into bot pages got blocked even with a label. The agent's agreement and its own signed report are what make Eyeball different.
- **Fix the Reddit line** in the README before a buyer checks it (section 8).
- **Bring a proposal to AdCP or the IETF only after a pilot.** A report-of-what-was-shown message has no home in either yet.

## What cuts against Eyeball

- **The incumbents already ship the first half for free.** Topsort's Sponsored Prompts carries "no additional platform fee" and bills "as usual". A 12% fee on top of an ad server that already does this is a hard sell until the receipt is worth money to someone.
- **The agent makers have not agreed to carry anyone's ads.** Perplexity blocked TIME's labelled ads and warned of a trust-score downgrade. OpenAI, Google and Amazon sell their own ad slots on their own surfaces. A store's sponsored listing inside their agent competes with their own inventory. OpenAI's guide for stores offers nothing in return for the visit and warns that "Sites that block access may lose users or customers". Its product feed already has an `is_ads_eligible` field, so a store's products become OpenAI's ad inventory on OpenAI's terms. Eyeball has no hold over them.
- **Few agents sign.** Cloudflare's first cohort is four agents. I found no evidence that Google's, Anthropic's, Meta's or Perplexity's agents sign with Web Bot Auth, and Amazon said Muse never identifies itself. "Unsigned bots are turned away" turns away most agent traffic today.
- **Cloudflare could add "ads instead of a toll" as a setting.** It co-writes the identity draft, already runs the door, the toll and the wallet, and has the distribution two students do not.
- **The deals that matter are being struck two by two.** Target and OpenAI; Amazon and Meta. If the big stores settle it directly, the middle of the market may follow their terms, not a third party's.
- **A funded startup may already hold two of the named accounts.** Gravity is reported to have raised $30.5M and to count Best Buy and Target as clients for ads "within AI chatbots and to agents". I saw this in a search result only.
- **The report is the agent's word.** Message 4 is signed, so it cannot be changed later, but nothing proves the person saw the listing. Advertisers pay for clicks today; "an agent says it showed it" is a weaker event, and no measurement body has defined it.
- **The incumbents do not expect money here yet.** Criteo's CFO said 2026 guidance assumes no revenue from agentic services. With a funding clock of May 2027, the market may be a year early.
- **Eyeball's protocol is its own.** `eyeball/0.1` signs canonical JSON in the body with its own envelope. Agents that already sign with RFC 9421 would need new work to speak it.
- **One of the demand signals was misread.** Reddit's 2027 plan is agents buying ads, which is the AdCP conversation, not Eyeball's.
- **This file's central claim rests on absence.** "Nobody sells this" came from about a dozen searches in 15 minutes. It needs a second, slower pass before it goes in a deck.
