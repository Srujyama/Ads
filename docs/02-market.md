# 02 · Market

Written 2026-12-09. The tables are printed by `node tools/market-model.ts`; change an input there,
not here. Sourced inputs are in `docs/research/01-demand-and-market.md`. Everything marked
"assumed" is an assumption, not a measurement.

## Who pays, and for what

| Who | Pays for | Today's nearest price |
|---|---|---|
| The advertiser, through the store's existing campaigns | a sponsored listing an agent showed to a person it fits | a click: about $1.22 blended on Amazon (third-party benchmark, snippet) |
| The agent's maker, when it carries nothing | the toll for the visit | 1¢ a request is the only published floor (Cloudflare pay per crawl, third party) |
| The store | Eyeball's 12% of what agents bring it; nothing on a visit that pays nothing | between OpenAI's 4% of a sale (ended) and Criteo's historical "as high as 40%" of ad spend; ScalePost takes about 15% of licensing revenue |

## The arithmetic, with nothing hidden

Everyone but Amazon and Walmart: 14.5% of US retail media, if the 2025 shares hold.

| Year | US retail media | Outside Amazon and Walmart |
|---|---|---|
| 2026 | $72.0B | $10.4B |
| 2030 | $113.0B | $16.4B |

What Eyeball's 12% comes to, by how much of that spend agents carry and how many of those doors are Eyeball's:

| Year | Share agents carry (assumed) | Ad spend carried by agents | Eyeball has 10% of doors | Eyeball has 30% of doors | Eyeball has every door |
|---|---|---|---|---|---|
| 2026 | 1% | $104.4M | $1.3M | $3.8M | $12.5M |
| 2026 | 5% | $521.9M | $6.3M | $18.8M | $62.6M |
| 2026 | 15% | $1.6B | $18.8M | $56.4M | $187.9M |
| 2030 | 1% | $163.8M | $2.0M | $5.9M | $19.7M |
| 2030 | 5% | $819.2M | $9.8M | $29.5M | $98.3M |
| 2030 | 15% | $2.5B | $29.5M | $88.5M | $294.9M |

One mid-size marketplace with 1,000,000 visits a day (all assumed: 30% of agent visits carry one listing at $0.40, 20% pay a 2¢ toll):

| Agents' share of visits (assumed) | Agent visits a day | Agents bring the store, a year | Eyeball's fee, a year |
|---|---|---|---|
| 0.2% | 2,000 | $91k | $11k |
| 1% | 10,000 | $453k | $54k |
| 5% | 50,000 | $2.3M | $272k |

For scale: 12% of one $1.22 click is 15¢. The only published toll floor is 1¢ a request.

## What the arithmetic says

**Said plainly: on a take rate alone, in US retail media outside Amazon and Walmart, this is not
yet a venture-scale market.** With every door and agents carrying 15% of that spend in 2030, the
fee is under $300M a year. With a realistic 10 to 30% of doors it is $30M to $90M. One mid-size
account is worth $11k to $54k a year until agents pass 1% of its visits.

An investor will find this in ten minutes, so the plan has to say what makes it bigger, and which
of those are shown.

| What would make it bigger | By how much | Shown? |
|---|---|---|
| The rest of the world. Worldwide retail media is $200.4B in 2026 (WARC); the US is about 36% of it. | roughly 2 to 3 times, if the same shares hold abroad | The total is sourced. The share outside the two giants abroad is not known. Mercado Libre, Coles, Woolworths, Tesco and Carrefour run their own networks. |
| Sites with sponsored listings that are not "retail media": delivery (Uber about $2B run rate, DoorDash above $1B, Instacart about $1.1B a year), travel, local reviews, classifieds. | adds billions of base | The company figures are sourced (research/01 §3.1). Whether agents read those listings is not. |
| Publishers and forums, where the door is already shut. | a second market with a toll-first sale | Our survey shows the shut doors. TollBit and Cloudflare are already there. Not our first market. |
| A higher price than a click, because the listing was shown only when it fit the person's stated limits. | up to a few times | Not shown. Adobe says AI-referred visits convert 68% better; a contested study says worse (research/01 §2). |
| The receipt as the record for agent-carried ads everywhere, including ones the agent makers sell. | changes the base from "non-Amazon retail media" to "all ad spend that reaches a person through an agent" | Not shown. This is the step from a product to a standard, and it is the real venture case. |
| A platform fee for the count and the receipts, independent of volume. | makes an account worth $30k to $150k a year now instead of $11k | Not tested. See pricing below. |

**The position to take with investors:** the wedge is small and honest; the bet is that the signed
report of what an agent showed becomes the unit the whole agent-ad market settles on, the way the
click did. Our evidence so far is that nobody has built it (research/02 §7) and that seven in ten
retail media owners say they cannot show ad value through an agent (research/03 §2).

## How fast the base is moving

| Measure | Figure | Source |
|---|---|---|
| North American holiday agent requests seen by Akamai | 65 million, about 16 times 2025 (Akamai warns the two sets are not directly comparable) | research/01 §2 |
| Agent payment requests, Black Friday 2026, day over day | +145.5% | same |
| User-action crawling, 2025 | grew more than 15 times in the year, from the smallest base of the three kinds | Cloudflare, same |
| AI referral visits to marketplaces worldwide | 33.2M in June 2025, 89.9M in May 2026 | Similarweb, same |
| Share of AI-using holiday shoppers who let AI buy | 6% (16% say they would be comfortable) | NRF, research/01 §4 |
| Retail media owners who say 5% or less of revenue is influenced by agents today | nearly three quarters | Cognizant and HFS, research/03 §2 |
| Forecasts for agent-driven US ecommerce by 2030 | $190B to $385B (Morgan Stanley), $300B to $500B (Bain, includes retailers' own agents) | research/01 §4. These count different things and cannot be added. |

## Pricing: what we charge, and what is still open

On the site today: 12% of what agents bring, nothing on a visit that pays nothing. That stays as
the headline because it is simple and it puts us on the store's side.

Three things to decide before the first paid pilot (owner's decision, not made here):

1. **A monthly minimum.** At today's volumes 12% of a mid-size account is a rounding error. Proposal:
   the 30-day pilot is free; after it, $2,500 a month for a site under 1M visits a day and $7,500
   above, credited against the 12%. The store pays the larger of the two. Test the number in
   conversations 5 to 15 (docs/05, A6).
2. **The unit advertisers pay on.** "Shown by an agent" is new and unaudited. Offer the store two
   settings: charge on showing (the demo's rule), or charge only when the person clicks through or
   buys, which the store can verify without trusting anyone. Expect the first advertisers to choose
   the second.
3. **The toll.** 8¢ in the demo has nothing to be checked against. Present it as the store's
   setting, show 1¢ as the known floor, and let the audit's own numbers do the arguing.

## What we do not know

- Agents' share of any real store's listing-page visits. The audit exists to find this out.
- What an advertiser will pay for a showing. No pilot yet.
- The share of retail media outside the two giants in any country but the US.
- Whether the eMarketer totals above are right to the dollar: they came from search snippets
  because the pages refused the fetch.
