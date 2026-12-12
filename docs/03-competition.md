# 03 · Competition

Written 2026-12-09 from `docs/research/02-protocols-and-competitors.md`, where every row has its
source and a confidence mark. Most of that file came from search snippets in a 15-minute pass, so
"nobody does this" means "nobody we found". Do a slower second pass before it goes in a deck.

## The one-line position

Others give an agent the store's products, check who the agent is, or charge it at the door.
**Nobody we found records what the agent then showed its person.** Eyeball is that record, and the
choice that produces it: carry the store's labelled listings, or pay.

## Who has which piece

| Piece | Who has it | What they lack |
|---|---|---|
| The store's sponsored campaigns handed to an agent | Topsort (Sponsored Prompts), Mirakl Ads ("Get Sponsored Products" over MCP) | Built for the store's own assistant. No check of who an outside agent is, no toll, no record of what was shown. |
| Product picks supplied to outside assistants | Criteo (recommendation service over MCP; first ad tech partner in OpenAI's ChatGPT ad pilot) | Sits on the agent maker's side. Its 2026 guidance assumes no revenue from it. |
| Ads written into pages agents read | Mobian, for TIME | The agent never agreed. Perplexity blocked them, labelled or not. |
| A store's ads inside an outside assistant | Target and Roundel in ChatGPT | A two-party deal on OpenAI's surface and OpenAI's terms. |
| Who the agent is | Web Bot Auth, Cloudflare signed agents, HUMAN, DataDome, Akamai | Nothing about commerce terms or ads. |
| The toll | Cloudflare pay per crawl, TollBit, x402, RSL | A price only. No "carry my listings instead". |
| A signed record of what an agent did | four individual IETF drafts | None adopted. None about advertising. |

## Each one, and what we do about it

| Who | Threat | Our play |
|---|---|---|
| **Topsort** | High. Same buyer, same campaigns, agent-shaped slot, "no additional platform fee". 100+ retailers in 40+ countries. | **Partner first.** Their slot reaches the store's own chatbot; our door and receipt make it reach outside agents and make it billable. Their CEO Regina Ye speaks at NRF on Jan 11 on exactly this. Ask for one shared pilot with one of their marketplaces. |
| **Kevel** | Low as a rival, high as a channel. Its own blog: "If a customer checks out on ChatGPT, they never see ads on your retail media network." 100+ networks, $52M raised in October 2026, a partner form that takes tech providers. | **The warmest channel.** Build the slate adapter on Kevel's API first. |
| **Mirakl Ads** | High. Its MCP tool is "natively callable by any LLM-based shopping agent". Mirakl Nexus calls itself neutral infrastructure between merchants and AI platforms. | Partner if they will; otherwise this is the nearest thing to a direct rival among marketplaces. Watch Nexus. |
| **Criteo** | High. Powers sponsored listings at 200+ retailers and is inside OpenAI's pilot. | Do not fight head on. Sell the receipt as the thing Criteo does not sign and cannot credibly sign for itself. Expect it to copy once there is money. |
| **Cloudflare** | High. Co-writes the identity draft, runs the door, the toll and the wallet for a large part of the web. | Adopt everything it standardises. Run behind it. If it adds "ads instead of a toll", we are the auction and the receipt behind that setting, or we are finished at the door layer. |
| **OpenAI, Google, Amazon, Meta** | High as rivals for the same ad money. They sell ads on their own surfaces and deal with big stores one by one. | Never pitch an agent ad network. Sell to the stores that cannot get a bilateral deal. Meta, with 53% of agent traffic on retail sites and two stores blocking it, is the agent maker with the most to gain from standard terms. |
| **AdCP** | Medium. 150+ members, has delivery reporting, lists AI assistants and retail media as channels. Could define "what was shown" itself. | Read its delivery-reporting spec this week. Use its vocabulary. Propose the signed report there after a pilot exists, not before. |
| **Mobian** | Medium. First to sell ads for agents; got blocked. | The cautionary tale in every pitch: an ad the agent did not agree to carry gets filtered. Ours is chosen by the agent and reported by it. |
| **HUMAN, DataDome, Akamai** | Medium. Already decide which agents get in at large retailers. | Read their classifications in the audit. Do not rebuild detection. |
| **TollBit** | Medium. The toll, on nearly 7,000 publisher sites. | Stay out of publishers at first. |
| **Gravity** | Unverified. Reported $30.5M Series A, ads "within AI chatbots and to agents", Best Buy and Target named as clients. Seen in a search summary only. | **Open the source before anything else.** If it records what an agent showed, it is the nearest startup. |
| Koah, Kontext, ZeroClick, Thrad, Firsthand | Low. They pay AI apps, not stores. | Cite as proof investors fund the space. |
| Skyfire, Visa, Mastercard, x402, Firmly, Nekuda | Low. Identity and payment rails. | Adopt. |

## What would change this page

| If this happens | It means | We do |
|---|---|---|
| Amazon and Meta announce a deal in which Muse carries Amazon's sponsored listings | The exchange is real and every other store will want it | Publish the same terms as an open file the same week. This is the best day the company could have. |
| Amazon and Meta settle with a flat payment and no ads | The toll won, the listings lost | Lead with the toll and the count; keep the listings as the upgrade. |
| Topsort or Mirakl opens its agent slot to outside agents with reporting | The first half of the product is free everywhere | Become the receipt on top of them, or lose the stores they serve. |
| Cloudflare ships "sponsored content instead of payment" | The door is theirs | Integrate as the auction and report behind it within a quarter, or stop. |
| A measurement body (MRC, IAB) defines an agent impression | The unit exists | Implement it at once and say so; a defined unit helps us more than it hurts. |
| Two more agent makers sign with Web Bot Auth | "Turn away unsigned agents" stops being "turn away nearly everyone" | Move the live door from pilot to default. |

## Why two students, against these

Not capital and not distribution. Three things that are true today:

1. **We are on nobody's side of the table.** Every company above sells ads, sells the agent, or
   sells the door. A record that a store and an agent both sign has to come from someone who is
   neither.
2. **We have the only public count.** The door survey is 175 real files, reproducible by anyone
   with `node tools/door-survey.ts`. The audit turns each conversation into one more private count.
   After twenty of them we know something no vendor publishes: agents' share of a store's own
   listing-page visits.
3. **We can give the first half away.** The incumbents charge for the ad server. We can hand a
   store its count, its shadow tally and a terms file for nothing, because our business is the
   receipt.

None of this is a moat yet. The moat, if there is one, is being the format the first twenty stores
and the first two agent makers already sign.
