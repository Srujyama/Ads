# 01 · Demand and market facts

Researched 2026-12-09, 23:36 to 23:50 PST, by web search and page fetches. Brief: `_briefs.md`, section T1.

**How to read the confidence mark.** `fetched` = the page was opened and read through a fetch tool.
The tool returns a summary, so open the URL yourself before you repeat a quote in public.
`snippet` = seen only in a search result. Nothing below is from memory.

**Limit you should know about.** The session's shared search budget ran out at 23:40, after 25
searches. Everything after that is a fetch of a URL already found. "Not found" below means searched
and not found. "Not searched" means the budget ran out first. The list is at the end.

**Four things to fix in the repo before a buyer sees it.**

1. `record.ts`, 2026-03-09 (judge orders Perplexity's Comet out of Amazon): **overturned on appeal,
   reported 2026-08-04**. Comet can shop Amazon again. The entry is true as a dated event but reads
   as current. See 1.2.
2. README, "Reddit is planning an agent-facing ad server for 2027": as reported, the plan is for
   **advertisers' agents to buy Reddit ads** (an MCP server and agent-to-agent buying inside Reddit
   Max). Nothing reported says Reddit will show ads to shopping agents. See 1.6.
3. README, Amazon blocked Muse "because the agent would bypass Amazon's ads": **Amazon's stated
   reasons are consent, identification and stored logins.** The ad concern comes from Fortune's
   reporting on the talks, not from Amazon's statement. Say "Fortune reports". See 1.1.
4. OpenAI **ended Instant Checkout in late March 2026**; shoppers now pay on the merchant's site.
   Any plan line that assumes agents check out inside ChatGPT is out of date. See 1.4.

---

## 1. The standoff: dated events

### 1.1 Amazon and Meta's Muse

| Date | Event | Source | Mark |
|---|---|---|---|
| 2026-09-20 | Amazon blocks Meta's Muse. Amazon's stated reasons: it never consented, Muse does not identify itself while browsing, and it appears to capture and store customer logins. Amazon had first asked Meta to leave Amazon.com out and Meta did not agree. An Amazon spokesperson said agents "should operate openly and respect service provider decisions about whether or not to participate." Amazon's ad revenue: $68.6B in 2025. | PPC Land, https://ppc.land/amazon-blocks-metas-muse-ai-agent-from-shopping-on-its-site/ ; Axios, https://www.axios.com/2026/09/21/amazon-meta-muse-ai-agentic-shopping | fetched (PPC Land) |
| 2026-09-22 (reported) | Shopify and Meta: Muse agents can search Shopify, buy from its merchants and even negotiate prices. Shopify will enable "agentic checkout with Shop Pay on all Shopify stores." Fees not stated. Ads not mentioned. | Social Media Today, https://www.socialmediatoday.com/news/meta-muse-partners-with-shopify-gets-blocked-by-amazon/831096/ | fetched |
| 2026-11-01 | "Walmart and Shopify have struck deals with Meta, buying into Muse." No terms. No mention of ads in either deal. | Digital Trends, https://digitaltrends.com/computing/amazon-is-saying-bye-bye-to-muse-while-walmart-is-rolling-out-the-welcome-mat-for-metas-shopping-agent | fetched |
| 2026-11 | Andy Jassy, at a Semafor conference: outside agents "would have to provide a 'fair exchange of value.'" (excerpt as returned by the fetch; open the page for the full sentence). | Fortune, https://fortune.com/2026/11/25/exclusive-amazon-meta-talks-deal-muse-ai-shopping-agent-blockade/ | fetched |
| 2026-11-25 | Amazon and Meta are in ongoing, fluid talks to connect Muse to Amazon's store. Main issues: search results and advertising. Fortune reports Amazon is concerned about lost ad revenue, the quality of the product results Muse would show, and its relationship with consumers. Ad revenue $68.6B, nearly 10% of Amazon's yearly revenue. | Fortune, same URL | fetched |
| 2026-12-09 | **No deal announced** as far as one search shows; newest reporting is still Fortune's of 2026-11-25. CXOToday (2026-11-26) repeats it and reports no signed deal. | search, 23:37; CXOToday, https://cxotoday.com/ai/hello-meta-muse-is-amazon-finally-getting-over-its-phobia-of-ai-shopping-agents/ | fetched (CXOToday) |

All three record.ts entries on Amazon and Muse still stand. The GeekWire piece on Muse's default instructions returned 403 and was not re-read.

### 1.2 Amazon and Perplexity's Comet (record.ts needs an update)

| Date | Event | Source | Mark |
|---|---|---|---|
| 2025-11 | Amazon sues Perplexity over Comet shopping on Amazon. | PYMNTS, https://www.pymnts.com/legal/2026/perplexity-asks-federal-court-to-lift-amazon-shopping-agent-ban/ | snippet |
| 2026-03-09 | District court grants Amazon a preliminary injunction (the record.ts entry). | CyberScoop, in record.ts | not re-read |
| 2026-08-04 (reported) | **Ninth Circuit overturns the injunction.** Comet needs the user's direction to reach Amazon, so the court treated the user, not Perplexity, as the one accessing Amazon's servers; Amazon's Computer Fraud and Abuse Act claim likely fails. The case continues in San Francisco federal court. Amazon: "We respectfully disagree with today's decision on the preliminary injunction," and "We remain confident in our case and are evaluating our next steps." | Engadget, https://engadget.com/2230471/perplexity-has-successfully-overturned-amazon-injunction-on-its-ai-shopping-bot ; Bloomberg Law, https://news.bloomberglaw.com/ip-law/perplexity-overturns-amazon-ban-on-ai-shopping-bot-on-appeal | fetched (Engadget) |
| 2026-12-09 | Rehearing or Supreme Court filing by Amazon: not found. | search | snippet |

### 1.3 eBay

| Date | Event | Source | Mark |
|---|---|---|---|
| 2026-01-20 | eBay's User Agreement bans "buy-for-me agents, LLM-driven bots, or any end-to-end flow that attempts to place orders without human review" unless eBay signs off. | The Register (2026-01-22), https://www.theregister.com/2026/01/22/ebay_updates_legalese_to_ban/ | fetched |
| 2026-01 | eBay's robots.txt adds explicit blocks on bots from Perplexity, Anthropic, Amazon and others; the agreement applies to existing users from 2026-02-20. | EcommerceBytes, https://www.ecommercebytes.com/2026/01/21/ebay-bans-ai-shopping-agents-updates-arbitration-provision/ | snippet only: the site has since closed and the URL no longer shows the article. Find another source before citing. |
| 2026-11-12/13 | eBay starts blocking some outside agents, Muse among them; access was inconsistent. Spokesperson Sybille St. Arromand declined to say whether new limits were added. The Paypers' wording of eBay's position: "eBay permits AI search, discovery, and certain agent-assisted navigation in line with its policies." No mention of ads. | The Paypers (2026-11-13), https://thepaypers.com/payments/news/ebay-restricts-third-party-ai-agents-including-metas-muse | fetched |
| 2026 | eMarketer: Amazon blocks outside agents entirely; Target lets agents browse in some cases and blocks them in others. | eMarketer, https://www.emarketer.com/content/ebay-joins-amazon-tightening-control-over-ai-shopping-agents | snippet |

### 1.4 OpenAI, Walmart, Shopify, Etsy

| Date | Event | Source | Mark |
|---|---|---|---|
| 2025-09-29 | OpenAI launches Instant Checkout in ChatGPT with Etsy, then Shopify. | OpenAI, https://openai.com/blog/buy-it-in-chatgpt | snippet |
| 2025-10-14 | Walmart and OpenAI announce shopping in ChatGPT. | Walmart, https://corporate.walmart.com/news/2025/10/14/walmart-partners-with-openai-to-create-ai-first-shopping-experiences | snippet |
| 2026-01-26 | Shopify merchants start paying OpenAI **4%** on ChatGPT checkout sales, on top of Shopify's 2.9% processing. | Marketplace Pulse (2026-01-22), https://www.marketplacepulse.com/articles/chatgpts-4-fee-confirms-marketplace-economics | fetched |
| 2026-03 (late) | **OpenAI ends Instant Checkout.** OpenAI: "The initial version of Instant Checkout did not offer the level of flexibility that we aspire to provide." Reported reasons: hard merchant enrolment, no sales-tax collection, and Walmart's conversion on ChatGPT listings 3x lower than on its own site. Shoppers are sent to the merchant's site to pay. | Merchant Cost Consulting (2026-04-03), https://merchantcostconsulting.com/lower-credit-card-processing-fees/openai-instant-checkout-chatgpt/ | fetched |
| 2026-05-12 | ChatGPT shopping ads: a retailer connects its product feed, OpenAI builds the ads, they sit below the answer labelled sponsored. Buying is cost per click (replaced per-impression earlier in 2026); cost per action in development. Criteo is OpenAI's first ad tech partner. No prices given. | Digiday, https://digiday.com/marketing/openai-makes-it-easier-to-run-shopping-ads-in-chatgpt/ | fetched |
| 2026-09-16 | OpenAI tests "Sponsored Agents" with select US advertisers: after clicking an ad in ChatGPT, a person can start a labelled conversation with a business's agent. Businesses sign up at ads.openai.com or through the ChatGPT Ads apps for Shopify and HubSpot. | OpenAI, https://openai.com/index/reimagining-advertising-with-ai/ | fetched |

Late-2026 deals of Target, Best Buy, Instacart or Etsy with Google, Microsoft or Perplexity: not found in one combined search; not searched per company.

### 1.5 Publishers: TIME and Mobian

| Date | Event | Source | Mark |
|---|---|---|---|
| 2026-07-30 | TIME sells one ad per markdown (text-only) copy of a page, made with Mobian: an FAQ-style brand message labelled sponsored. First buyers include Ally Bank and Project Management Institute. Price: Digiday says TIME charges a premium; TIME would not give figures. | Digiday, https://digiday.com/media/time-has-started-serving-ads-to-ai-agents/ | fetched |
| 2026-08-11 | Perplexity's chief communications officer called the markdown ads "deceptive advertising"; Perplexity is blocking them and warns such publishers could lose visibility. No other agent maker is quoted. | AdTech Radar, https://adtechradar.com/2026/08/11/time-perplexity-ads-for-agents-mobian/ | fetched |

Both record.ts entries stand. Anything newer: not searched.

### 1.6 Reddit (README wording needs care)

| Date | Event | Source | Mark |
|---|---|---|---|
| 2026-11-03 | Reddit tests ads in search results. | TechCrunch, in record.ts | not re-read |
| 2026-11-25 | Reddit COO Jen Wong, in a Business Insider CMO Insider interview: Reddit wants to test an MCP server and agent-to-agent ad **buying** inside Reddit Max next year. The agent works for an advertiser or agency and buys Reddit campaigns. The article does not mention ads served to shopping agents. TikTok opened its ad platform to outside agents in May 2026, Snap in June. | The Keyword (2026-11-30), https://www.thekeyword.co/news/reddit-ai-agent-ad-buying | fetched |

### 1.7 A deal that changes the buyer list

| Date | Event | Source | Mark |
|---|---|---|---|
| 2026-10-29 | **DoorDash agrees to buy Instacart** for about $17B in equity value (merger agreement signed 10-28). Expected to close end of 2027 or first half of 2028. | PPC Land, https://ppc.land/doordash-net-income-gains-91-to-466m-in-a-record-quarter/ ; MediaPost, https://www.mediapost.com/publications/article/419081/doordash-to-acquire-instacart-for-17b-consolidat.html | fetched (PPC Land) |

---

## 2. How much agent traffic there is

Five different things get called "AI traffic". Keep them apart.

| Kind | Latest measure | Source | Mark |
|---|---|---|---|
| **AI crawlers, all kinds** (training, search, user action) | 4.2% of HTML requests, Jan 1 to Dec 2, 2025. Googlebot alone 4.5%. Training crawling peaked at 7 to 8 times search crawling and 32 times user-action crawling. User-action crawling grew more than 15x in the year (21x in the detailed section). The 2026 edition is not out. | Cloudflare (2025-12-15), https://blog.cloudflare.com/radar-2025-year-in-review | fetched |
| **AI bots on publisher sites** | 1 AI bot visit per 200 human visits in Q1 2025, 1 per 31 by Q4 2025. Human visits down 5% from Q3 to Q4. Retrieval (RAG) bots up 33% from Q2 to Q4; training scrapes down 15%. | TollBit via The Register (2026-02-04), https://www.theregister.com/2026/02/04/ai_bot_traffic_web_browsers/ | fetched |
| same, Europe, H1 2026 | About 1 scrape per 33 human visits on European sites; scrapes per referral 150:1 in Q1 2026, 227:1 in Q2. Sample: 3,906 publishers, 456 of them European. (30% of scrapes bypassing robots.txt in Q4 2025 is from a search snippet only.) | TollBit via Digiday (2026-08-14), https://digiday.com/media/european-publishers-are-getting-hit-harder-by-ai-bot-scraping-report-finds/ | fetched |
| **AI agents acting for a shopper** | "Across the internet globally, AI agents are .13% of total bot traffic (API and HTML traffic only)." "69% of the total AI agent traffic that Akamai observes targets retailers." Black Friday 2026, retailers worldwide: agent traffic +54% day over day, human +31%; agent add-to-cart +92.1%; agent payment requests +145.5%. North American holiday accounts: 65 million agent requests, about 16x 2025 (Akamai says the two sets are not directly comparable); 271 to 276 million AI bot requests a day; agents and fetchers went from about 1 in 6 AI bot requests on the Wednesday to about 24% on Black Friday. | Akamai (2026-11-30), https://akamai.com/blog/trends/black-friday-2026-ai-agents-checkout | fetched |
| **Agents on retail sites, by maker** | Black Friday 2026 against the days before: agent traffic +47%, human +28%. "Meta's Muse led the pack, with 53% of all AI agent traffic on retail sites," (Segura, DataDome). Muse was 49% of agent requests to cart and checkout pages on Black Friday, 58% over the weekend. ChatGPT was 95% of shopping sessions referred by assistants. Agents' share of all traffic: not given. Early, unaudited, from a vendor that sells bot tools. | DataDome via PPC Land (2026-12-01), https://ppc.land/ai-agents-outgrew-human-visitors-47-to-28-on-black-friday-datadome-finds/ | fetched |
| **All non-human traffic** | Nearly one-third of brand website visits in Cyber Week 2026. | Salesforce (2026-12-03), https://salesforce.com/news/press-releases/2026/12/03/cyber-week-results-2026 | fetched |
| **AI referral clicks** (a person clicks a link in an AI service and lands on the store) | Black Friday 2026: +100% year over year. "Visits from AI sources converted 68% better than non-AI traffic on Nov. 27" (38% better in 2025). "Adobe does not disclose what share of Black Friday visits came from AI sources". | Adobe via CMSWire (2026-11-28, updated 12-03), https://www.cmswire.com/digital-experience/who-won-black-friday-conversions-ai-in-a-landslide/ | fetched |
| same, September 2026 | 83% higher revenue per visit and 90% better conversion than other traffic. | Adobe, https://business.adobe.com/au/blog/ai-traffic-higher-revenue-per-visit-retail-holiday | snippet (fetch timed out) |
| same, Cyber Week | AI referral traffic +93%. No conversion rate given. | Salesforce, URL above | fetched |
| same, share of visits | Direct referrals from AI platforms up more than 200% in a year; 89% of people who use AI in shopping research also use search. A secondary summary of the same report says AI referrals are under 1% of ecommerce visits in every subsector. Leading retailers: under 2% of referrals early in 2026, about 5% late in 2026. | Similarweb via Finviz (2026-09-10), https://finviz.com/news/390750/similarweb-state-of-ecommerce-2026-report-details-how-ai-is-changing-shopper-journey ; Digital Commerce 360, https://digitalcommerce360.com/2026/09/16/how-ai-referrals-impact-traffic-4-online-retailers | fetched (growth, 89%); snippet (under 1%, 2%, 5%) |
| same, marketplaces worldwide | 46.8M AI referral visits a month on average, June 2025 to May 2026, up 237.3% from 13.9M. 33.2M in June 2025, 89.9M in May 2026. Share of all visits to those sites: not given. | Similarweb (2026-09-03), https://aisearch.similarweb.com/blog/ai-referral-traffic-by-industry/ | fetched |

**Plain reading.** Nobody publishes agents' share of all requests to a retail site. The one hard share is Akamai's: agents are 0.13% of bot traffic worldwide. Growth is steep, it is aimed at retailers, and it reaches cart and payment pages. Reports that exist and were not read: HUMAN's 2026 benchmark (https://www.humansecurity.com/wp-content/uploads/HUMAN_Report_2026-State-of-AI-Traffic-and-Cyberthreat-Benchmark.pdf), DataDome's AI traffic report (https://datadome.co/threat-research/ai-traffic-report/).

Conversion is disputed. Adobe says AI referrals convert far better. A search summary cites a study of 973 ecommerce sites where ChatGPT referrals converted worse than other channels; its page was not opened.

---

## 3. Retail media money

### 3.1 Company ad revenue

| Company | Figure | Period | Source | Mark |
|---|---|---|---|---|
| Amazon Ads | $19.64B, up 10.9% (12% without currency). Q2 2026 was $19.81B, up 26%. Trailing twelve months $78.0B. 2025: $68.6B. | Q3 2026 | PPC Land (2026-10-29), https://ppc.land/amazon-ad-revenue-growth-drops-to-11-after-prime-day-moves-to-june/ | fetched |
| Amazon Ads | Q3 missed analyst estimates, the first ad miss in seven quarters; management expects high-teens growth in Q4. | Q3 2026 | exchange4media, https://www.exchange4media.com/digital-news/amazon-ad-revenue-rises-12-to-196-billion-in-q3-misses-estimates-159654.html ; Marketing Dive, https://marketingdive.com/news/amazons-ad-revenue-growth-decelerates-due-to-prime-day-tweaks/873302 | snippet |
| Walmart (global ads) | nearly $6.4B, up 46%. Walmart Connect up 43% in Q2. | fiscal 2026 | PYMNTS (2026-08-21), https://www.pymnts.com/?p=4105580 | fetched |
| Walmart (global ads) | up 25% | Q3, reported Nov 2026 | MediaPost headline, https://www.mediapost.com/publications/article/419562/walmart-global-ad-sales-jump-25-in-q3.html | snippet (403) |
| Target (Roundel) | $279M, up 29% from $217M. $915M in 2025. | Q2 2026 | PYMNTS, same URL | fetched |
| Instacart | $286M, up 16%. Q2 2026: $297M, up 16% (snippet). | Q1 2026 | Osmos (updated 2026-11-25), https://osmos.ai/blog/food-delivery-retail-media-monetization-2026 ; Zacks, https://www.zacks.com/stock/news/2960304/instacarts-ai-and-advertising-push-could-reshape-its-growth-outlook | fetched (Q1); snippet (Q2) |
| Uber | $2B annual run rate, attributed to Uber's advertising press page | 2026 | Osmos, same URL | fetched, vendor blog |
| DoorDash | above $1B annual run rate, from company announcements, not filings | 2026 | Osmos, same URL | fetched, vendor blog |
| Criteo retail media | $264M (Q4: $76M). 2026 retail media contribution expected to fall mid-to-high teens; two clients cut scope, about a $75M headwind. | 2025 | Yahoo Finance (2026-02-11), https://finance.yahoo.com/news/criteo-q4-earnings-call-highlights-145216684.html | fetched |
| Kroger, eBay, Etsy, Best Buy, Home Depot | not found in one combined search; not searched per company | | | |

### 3.2 Market size

| Scope | 2026 | Later | Source | Mark |
|---|---|---|---|---|
| US retail media | $71.98B, up 18.7% (a later release: $72.97B) | above $113B by 2030 (later release: above $118B) | eMarketer, https://www.emarketer.com/content/retail-media-ad-spending-forecast-h1-2026 and https://www.emarketer.com/content/us-retail-media-ad-spending-forecast-h2-2026 | snippet (403) |
| Worldwide retail media | $200.4B | $223.4B in 2027, up 11.5%. Without Amazon, 2027 growth is 9.8%, the lowest since WARC began tracking. | WARC via Mediaweek (2026-08-19), https://mediaweek.com.au/retail-media-hits-200bn-as-ad-overload-threatens-growth | fetched |
| Worldwide retail media | $184B in 2025 | $312B by 2030, 11% a year | Forrester (2025-10-09), https://www.forrester.com/blogs/global-retail-media-forecast-2030/ | fetched |
| Worldwide retail media | | above $300B by 2030 | eMarketer, https://www.emarketer.com/chart/c/373010/worldwide-retail-media-ad-spending-will-surpass-300-billion-2030-373010 | snippet |
| WPP Media (GroupM), MAGNA | not found; December editions not searched | | | |

**Concentration.** Amazon took 78% of US retail media spend in 2025 and Walmart 7.5% (Walrus Intelligence, via the Mediaweek piece, fetched). Amazon and Walmart take over 89% of the new dollars in 2026 (eMarketer, snippet). Arithmetic, not a source: if the 2025 shares hold, every other US store shares about 14.5% of $72B, roughly $10B.

**Ad load.** Amazon, The Home Depot, Macy's and Walmart each serve more than 20 ads per page on average; WARC warns this weakens the placements (Mediaweek, fetched).

**On-site sponsored search share.** eMarketer says on-site search is the majority of retail media spend and off-site grows faster. An exact 2026 share: not found. US retail media search spend about $29.69B, Amazon $23.95B, year unclear (https://www.emarketer.com/content/retail-media-networks-like-amazon-boosting-search-ad-spend , snippet). In an eMarketer and Bain survey of retail media network leaders, on-site sponsored product and search ads were the top expected growth driver, at 36% (https://www.emarketer.com/content/how-commerce-media-networks-help-retailers-balance-growth-operational-efficiency , snippet).

---

## 4. Agentic commerce size and adoption

| Who | Forecast | Scope | Source | Mark |
|---|---|---|---|---|
| McKinsey (2025-10) | $3T to $5T by 2030 worldwide; up to $1T in US retail | "orchestrated revenue"; excludes services and B2B | https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-agentic-commerce-opportunity-how-ai-agents-are-ushering-in-a-new-era-for-consumers-and-merchants | snippet |
| Morgan Stanley (2025-12) | $190B to $385B by 2030 | US ecommerce spend by agentic shoppers | https://www.morganstanley.com/insights/articles/agentic-commerce-market-impact-outlook | snippet (fetch timed out) |
| Bain (2025-12-17) | $300B to $500B by 2030, about 15 to 25% of US ecommerce | Purchases started, shaped or completed by outside or retailer-hosted agents. Excludes journeys that only use AI search. | https://www.bain.com/insights/2030-forecast-how-agentic-ai-will-reshape-us-retail-snap-chart/ | fetched |
| Gartner | 20% of digital commerce transactions through AI platforms by 2030 | a share, not dollars; secondary source | commercetools, https://commercetools.com/blog/agentic-commerce-stats-enterprise-guide | snippet |
| Juniper Research | $8B worldwide in 2026; $3.5T by 2031 | secondary source | same page | snippet |
| Forrester (2026-12-02), Emily Pfeiffer and Sucharita Kodali, "No, Agentic Commerce Did Not Dominate Black Friday Weekend" | **"Autonomous purchases are few and far between, as are personal agents involved in purchases."** Figures it collects: Stripe, about $20M of agent orders from Black Friday to Cyber Monday, roughly 0.05% of the $40B it handled in those days of 2025 (check the wording on the page); Accertify, agents in "well under 1%" of purchases; DoorDash, "several hundred" agent orders out of about 3 million a day; Uber, four agent-ordered rides over Halloween weekend; Shopify, orders from "AI channels" up 6.6x on 2025, no total given. | Black Friday weekend 2026, measured not forecast | https://www.forrester.com/blogs/no-agentic-commerce-did-not-dominate-black-friday-weekend/ | fetched |
| Adobe | no dollar forecast found | | | |

These count different things and cannot be compared or added. None is newer than December 2025. Bain's counts retailers' own agents, which is not Eyeball's market.

**Adoption, holiday 2026.**

| Claim | Number | Source | Mark |
|---|---|---|---|
| Started Cyber Week in an AI tool | "One in five shoppers started their Cyber Week journey inside an AI tool." | Salesforce (2026-12-03), URL in section 2 | fetched |
| Tried a personal agent (Meta Muse, OpenAI Dots) to research gifts and compare prices | 31% | same | fetched |
| Sales AI and agents "influenced" | $77.5B of $352.4B worldwide in Cyber Week | same | fetched |
| Retailers running their own shopper agent | "One in three retailers now have AI shopper agents live on their websites." | same | fetched |
| Holiday shoppers planning to use AI | 49%. Tools: AI search summaries 40%, chat models 33%, AI inside retailer sites and apps 31%. | NRF (2026-11-23), https://nrf.com/blog/half-of-holiday-shoppers-plan-to-use-ai-this-season | fetched |
| **Would let AI make the purchase** | 16% of those AI shoppers are comfortable with it; **6% actually use AI to buy** | NRF, same | fetched |
| Spend an agent may make unasked | $102 on average ($149 among active AI users). 4 in 10 will use AI for holiday shopping. Sample: 4,048 US shoppers. | Accenture (2026-10-16), https://www.accenture.com/holidayshopping2026 | fetched |
| Trust | Shoppers trust AI to find deals, not to make purchases (headline) | Kantar, https://www.kantar.com/north-america/inspiration/retail/holiday-2026-shoppers-trust-ai | snippet |

---

## 5. Do agents skip the ads, and do retailers say they fear it?

| Who | What was said or reported | Source | Mark |
|---|---|---|---|
| Amazon (reported, not stated) | In the Muse talks Amazon is concerned about lost ad revenue and the quality of results Muse would show. | Fortune (2026-11-25), URL in 1.1 | fetched |
| Jenn Wheatley, Tinuiti | "The honest read is that agentic commerce disintermediates retail media." The piece adds that Walmart is more open to outside agents partly because it has less retail media revenue to protect. | Tinuiti (2026-05-08), https://tinuiti.com/?p=25719 | fetched |
| Criteo investors | "a ton of debate from investors" on how agents disrupt discovery and transaction flows. | AdExchanger (2025-10-30), https://www.adexchanger.com/commerce/criteo-and-the-programmatic-plug-in-problem/ | fetched |
| Todd Parsons, Criteo chief product officer | "We see the affiliate model as being an underpinning to the trading that will occur" | same | fetched |
| Sarah Glickman, Criteo CFO | 2026 guidance assumes no revenue from agentic commerce (paraphrase). CEO Michael Komasinski called monetisation for LLM platforms "early days." | Yahoo Finance (2026-02-11), URL in 3.1 | fetched |
| McKinsey | Assistants read structured signals (attributes, price, availability, reviews), not product pages or sponsored listings (paraphrase). | https://www.mckinsey.com/capabilities/growth-marketing-and-sales/our-insights/next-in-growth/rewiring-advertising-the-ai-imperative-for-commerce-media-networks | snippet |
| Criteo, its own blog | Argues retail media rises in an agentic era. A vendor's view. | https://www.criteo.com/blog/why-retail-media-rises-in-an-agentic-commerce-era | snippet |

**A named head of retail media saying on the record that agents cost ad revenue today: not found** (one search; a second was cut off by the budget). No retailer has published a measured loss. The fear shows in Amazon's actions, in investor questions and in agency writing.

---

## 6. Price points

| Item | Price | Source | Mark |
|---|---|---|---|
| Cloudflare pay per crawl | One flat price per request for the whole site. Crawler sends `crawler-max-price` or `crawler-exact-price`; the site answers 402 with `crawler-price`, or 200 with `crawler-charged`. Crawlers sign with Web Bot Auth (Ed25519, HTTP Message Signatures). "Cloudflare acts as the Merchant of Record for pay per crawl." "Pay per crawl is currently in closed beta." No price or minimum on either page. | Cloudflare blog (2025-07-01), https://blog.cloudflare.com/introducing-pay-per-crawl/ ; docs, https://developers.cloudflare.com/ai-crawl-control/features/pay-per-crawl/what-is-pay-per-crawl/ | fetched |
| same, minimum | "The minimum price per crawl today is $0.01." | Clutch (updated 2026-03-05), https://clutch.co/resources/cloudflare-pay-per-crawl | fetched, third party |
| TollBit | Publisher sets a rate per 1,000 pages; TollBit charges the AI company a small fee on top. Average rate: not published. H1 2026: 22B+ scrapes detected, 2.6B+ sent to its paywall. | TollBit, https://tollbit.com/web-access/ and https://tollbit.com/press/ | snippet |
| TIME agent ads | a premium, per Digiday; no figure disclosed | Digiday, URL in 1.5 | fetched |
| ChatGPT Instant Checkout (ended) | 4% of the sale plus 2.9% processing. For scale: Amazon's typical referral fee 15%, Walmart 6 to 15%, TikTok Shop 8%, Etsy 6.5%. | Marketplace Pulse, URL in 1.4 | fetched |
| ChatGPT shopping ads | cost per click; no price published | Digiday, URL in 1.4 | fetched |
| Perplexity, Copilot commission | not searched | | |
| Amazon cost per click | about $1.22 blended in 2026; Sponsored Products about $0.85 to $1.30. Third-party benchmarks that disagree. | Ecombrainly, https://ecombrainly.com/amazon-ads-cpc-and-conversion-rate-benchmarks/ | snippet |
| Walmart Connect cost per click | Dollar figure not found. In 2025 Walmart's cost per click rose about 11% and return on ad spend fell about 18%; Amazon's cost per click rose 4.6% and return fell 3.9%. Conversion in 2025: Amazon 13.9%, Walmart 17%. | Teikametrics (2026-03-02), https://www.teikametrics.com/blog/2026-amazon-vs-walmart-benchmark-report/ | fetched |
| Criteo take rate | "as high as 40%" in the past. The article is from 2022. | AdExchanger (2022-02-10), https://www.adexchanger.com/online-advertising/criteo-on-why-retail-medias-tam-means-investors-should-stop-caring-about-take-rate | fetched |
| Topsort, Koddi fees | Not published; quote on request. Models in use: platform fee, share of media spend, fee per ad request or per thousand impressions. | Osmos, https://www.osmos.ai/blog/retail-media-ad-server-cost-pricing-models | snippet |

**Sanity check (arithmetic on the rows above).**
- 12% take: under Criteo's old 40% ceiling and Amazon's 15% referral fee; above TikTok Shop's 8% and Etsy's 6.5%; three times OpenAI's 4%. They are cuts of different things (ad spend against sale value). 12% of a $1.22 click is about 15 cents.
- 8-cent toll: 8 times the 1-cent floor reported for Cloudflare. No average paid toll is published anywhere found, so 8 cents has nothing to be checked against. It is about one fifteenth of an Amazon click.
- Size: if agents carried 1% of the roughly $10B of US retail media outside Amazon and Walmart, that is $100M of ad spend and $12M to Eyeball at 12%. The 1% is an assumption, not a measurement.

---

## What this means for Eyeball

1. **Amazon has shut Muse out for 11 weeks, and Fortune reports the talks are stuck on ads and search results** (1.1). The thing they cannot agree on is the thing the signed slate decides. Lead with it, and cite Fortune.
2. **Courts will not keep agents out.** The Ninth Circuit treated the agent as its user (1.2). A store that cannot rely on an injunction needs terms an agent will accept. Fix record.ts, then use this.
3. **Stores are asking for rules, not walls.** eBay bans unapproved agents and permits "certain agent-assisted navigation"; Target blocks some and allows some (1.3). Eyeball's terms file is a way to write that rule down.
4. **The audit will find something.** 69% of agent traffic Akamai sees goes to retailers, and agent payment requests rose 145.5% on Black Friday (2). No one publishes a store's own share, so the store does not know its number.
5. **Muse is over half of it** (53%, DataDome, section 2). One agent maker agreeing to sign visits is worth more than a standard. Meta is the first agent-side call.
6. **Sell to the stores below Amazon and Walmart.** They share about 15% of US spend (3.2) and have no leverage with Meta or OpenAI alone. Target ($915M a year) and the DoorDash and Instacart pair are the size to aim at.
7. **Ad load is already a problem** (20+ ads a page, 3.2). "Sponsored listings that fit the person's limits" answers WARC's warning as well as the agent problem.
8. **12% is defensible against 4% to 40%; 8 cents is not anchored to anything** (6). Present the toll as the store's setting, with 1 cent as the known floor.
9. **Use the web's own signing.** Cloudflare's pay per crawl already uses Ed25519 and HTTP Message Signatures (6). Accepting that signature removes one objection.
10. **Quote adoption numbers with their owner.** "One in five" and "$77.5B" are Salesforce's (4). Pair them with NRF's 6%.

## What cuts against Eyeball

1. **Agents are a rounding error today.** 0.13% of bot traffic worldwide (Akamai). User-action crawling is the smallest slice Cloudflare measures; training peaked at 32 times its size. AI referrals are reported under 1% of ecommerce visits (2). A head of retail media can truthfully say this costs nothing yet.
2. **Almost nobody lets an agent buy.** NRF: 6% of AI-using holiday shoppers use AI to purchase; 16% would be comfortable (4). People research with AI and then land on the store's page, where the sponsored listings still show. Forrester, 2026-12-02: "Autonomous purchases are few and far between, as are personal agents involved in purchases." Stripe saw about $20M of agent orders over the whole weekend; Accertify saw agents in "well under 1%" of purchases; DoorDash saw a few hundred agent orders in about 3 million a day.
3. **In-chat checkout already failed.** OpenAI ended Instant Checkout after six months, with Walmart converting 3x worse inside ChatGPT (1.4). The "agent skips every ad" premise is weakest exactly when the purchase goes back to the store's site.
4. **No retailer has published a loss, and no named retail media head was found saying agents cost ad revenue** (5). Amazon's public reasons for the block are consent, identity and logins, not ads (1.1). The buyer's pain is inferred.
5. **The incumbent vendor plans for zero.** Criteo's 2026 guidance assumes no revenue from agentic commerce and its CEO calls it "early days" (5). If Criteo cannot find the money, two students will be asked why they can.
6. **AI-referred visitors are the store's best traffic.** They convert 68% better (Adobe, 2). A store may want more of them on any terms and see a toll as a tax on its best channel.
7. **The big parties settle it between themselves.** Walmart and Shopify dealt directly with Meta; Amazon and Meta negotiate directly (1.1). Nobody in these stories asked for a neutral third party.
8. **The agent makers sell the ads.** ChatGPT runs cost-per-click shopping ads from retailers' feeds, with Criteo as its ad partner (1.4). Budget can move to the agent's surface and never reach the store's door.
9. **The money is where Eyeball cannot sell.** Amazon 78% and Walmart 7.5% of US spend (3.2). Outside Amazon, growth is forecast at its lowest on record. The rest is about $10B, and 1% of it carried by agents is $12M of fees.
10. **Tolls have not taken off.** Cloudflare's pay per crawl is still described as a closed beta 17 months after launch, and no average price is published by anyone (6). TIME's agent ads were blocked by Perplexity within two weeks (1.5).
11. **One of the three proof points in the README is wrong as worded** (Reddit, 1.6), and one news entry is stale (Comet, 1.2). A buyer who checks will doubt the rest.

## Not verified tonight

Search budget ran out at 23:40. Not searched: anything after 2026-12-03 on Amazon and Meta beyond one query; TIME and Mobian since August; Walmart's November call (ad dollars, remarks on agents); Kroger, eBay, Etsy, Best Buy and Home Depot ad revenue; WPP Media and MAGNA December forecasts; Google, Microsoft and Perplexity retail deals and commissions; quotes from named heads of retail media; the 973-site conversion study.

Fetch failed (403, timeout, redirect or empty page), so the figures are from search snippets or missing: eMarketer (all pages), MediaPost, TechRepublic, GeekWire, Inc., HUMAN, DataDome's own site, TollBit's own site, Radware, Adobe's blog, Morgan Stanley, McKinsey, Digital Commerce 360, Zacks.

Quotes came through a fetch tool that summarises. Jassy's is an excerpt. Check each against its page before it goes in a deck or an email.
