# Concept

## 1. What it does, in one sentence

Eyeball lets a store open its door to AI shopping agents again, because every agent pays its way:
it carries the store's sponsored listings to its person, or it pays a small toll, and both sides
sign a receipt for what happened.

## 2. Who is looking, and what they came to do

The head of retail media at a large store or marketplace. Agents now do their customers' shopping,
read the page as data and skip every sponsored listing, so the store blocks them, the way Amazon has
blocked Meta's Muse since September. They came to see whether letting agents in can pay.

The feeling: a door that is open but not free. Calm control. The moment it shows: an agent arrives,
shows its signature, takes the listings that fit its person, and its ticket is punched. A bot with no
signature is turned away at the same door. The store decides the price; the agent decides what fits
its person. Neither can lie about it afterwards.

## 3. The real nouns and verbs, and the one result

- nouns: the store, its door, an agent (and who runs it), the person who sent it, the errand
  (what the person asked for, with a price cap and a size), sponsored listings, plain results, the
  toll, the floor price, a visit, a ticket, a receipt, a signature, the advertiser.
- verbs: arrive, sign, admit, turn away, fill the slots, carry, leave out, pay the toll, buy,
  countersign, settle, tamper.
- the one result: one made-up day at Halden Goods, a made-up outdoor store. 240 agent visits.
  157 paid their way: 90 carried sponsored listings to a person (28 of those people bought one),
  67 paid the 8¢ toll. 57 came in, found nothing sponsored that fit, and paid nothing. 26 bots
  without a signature were turned away. The store earned $36.15 and keeps $31.81.
  All of it computed on the page by `lib/eyeball/sim.ts`; the API runs the same rules.
- say / never say: say "157 paid their way", "90 carried your listings", "28 bought". Never call the
  57 "lost": they are visits that found no sponsored fit. Never present the day as observed: it is a
  made-up day at a made-up store, said once, in the first section. Real companies (Amazon, Meta,
  Reddit, TIME, Perplexity) appear only on The standoff page, with sources, as news.

## 4. Three ways to show it at work

| | What the first screen shows | What the form makes possible or costs the visitor |
|---|---|---|
| A | A drawn harbour: agents as boats arriving at the store's dock, each with a manifest of listings it carries out | Strong story, but heavy art, and boats hide the one thing that matters: did this visit pay |
| B | The door and the ticket roll: a turnstile at the store's agent door; each visit gets a ticket punched by how it paid; the day's 240 tickets lie below as a tally you can count and open | The ticket is the receipt and the mark at once. Countable. Costs some charm of a place |
| C | A switchboard: lines from agents to stores, lit when money flows | Shows the network, but a diagram of lines reads as a slide, and no one record is held |

## 5. The one I chose, and why (revised 2026-12-06)

2026-12-05 the owner: "UI is not dynamic, no animations ... make me something great, also name it
eyeball." 2026-12-06, on the first night version: "make it the design less cartoonish, make the
partions better, make it feel more put together, there is a lot of polish needed".

So Eyeball is a store front at night drawn as an architect's elevation: hairlines on deep ink, lit
only by the agent door and two windows. A precise lens over the lintel reads every agent. Agents are
slim faceless figures, each told apart by the mark it carries (Lark a dot, Orbit a ring, Basil a
triangle, Ferry a square, Quill a diamond, an unsigned bot a red cross on a dashed outline). No faces,
no antennae, no speech bubbles with tails, no glossy highlights. Type is Instrument Serif for answers,
Geist for reading, Geist Mono for receipts and labels drawn in a scene. Every page sits on one
12-column grid; sections are separated by 1px rules; a section header sits in the left 4 columns
(sticky on desktop) and its working object in the right 8 (`.chapter`). Surfaces are flat ink with a
1px line, radius 4px; buttons radius 6px. The ticket stays the mark (section 6).

Then: "like more pixels and stuff, u can keep that ui work sometimes too." So the scenes became
pixel art: the home street, the day story's tickets and lens, the Why now door, and the agent figure.
They are night pixel streets with brick, warm dithered windows and a pixel lens, scaled by whole
numbers (`components/street/pixel.ts`). The page around them keeps the elevation's discipline (the
serif, the rules, the grid). Diagrams, receipts and controls stay drawn UI.

## 6. The mark, and what the colours mean

| A record is | Its states | Each state's shape |
|---|---|---|
| one agent visit (a ticket) | bought | ticket filled solid cream, round punch hole ringed in brass |
| | carried | outline ticket, round punch hole ringed in brass |
| | toll | outline ticket, top-right corner clipped, the cut drawn in brass |
| | came free | outline ticket in grey, unpunched |
| | turned away | ticket torn in two, in red |

Brass (`--brass`, `.paid`): money changed hands. Mint (`--iris`, the eye's colour): a signature
checked out. Red (`--bad`): refused or broken. Night blue everywhere else.

## 7. First screen, and every other page's answer

First screen: the night street, full width. The headline on the left; the store, the eye, the queue
and the person's window on the right. Your toll sits in the bar at the bottom; change it and the
agents still in line re-decide, the headline's numbers roll. Then a scroll story replays the whole day:
240 tickets pass the eye and land in five stacks. Then the 240 tickets, each openable.

| Page | Its payoff | What leads | The moving working object |
|---|---|---|---|
| Today `/` | agents can pay | "240 agents came to shop today. 157 paid their way." | the night street; the day as a scroll story; the tally |
| Your terms `/terms` | you set the price | "At these terms, 157 of 240 pay their way." / "You keep $31.81." (live, rolling digits) | three physical controls; the 240 tickets fly to their new stacks when you change one |
| A visit `/visits/[id]` | the receipt can't lie | "Lark showed one person your Trailmark Ridge boots." / "You both signed it." | the ticket opens and two receipts print out; change a word and the seal visibly cracks (real check) |
| Agents `/agents` | your agent can shop here today | "Your agent can shop Halden Goods in two calls." | the live console: each signed message is seen travelling between your agent and the store |
| Advertisers `/advertisers` | your listings reach people | "Agents showed your Trailmark boots to 25 people today." / "6 bought them." | your listing card, and every errand it met, appearing as the day plays |
| Pricing `/pricing` | you keep most of it | "You keep 88¢ of every agent dollar." | the till: coins of one visit fall and split into yours and Eyeball's |
| Protocol `/protocol` | four small messages | "Four messages. Two signatures." | a scroll story: each message is built, signed (the seal stamps), and checked live |
| Why now `/standoff` | why now | "Amazon has kept Meta's shopping agent out since September." | a dated timeline that draws itself as you scroll, each entry sourced |

## 8. Every string a visitor reads

Brand: Eyeball. Nav: Today · Your terms · Agents · Advertisers · Pricing · Protocol · Why now.

Today
- 240 agents came to shop today. 157 paid their way.
- 90 carried your sponsored listings to a person. 67 paid the toll.
- This is a made-up day at Halden Goods, a made-up outdoor store. The rules are the real ones.
- Section: Every visit today. Open any ticket to read its receipt.
- Key under the tally, as words beside each mark: Bought it · Carried your listing · Paid the toll · Came free · Turned away
- Section: Agents skip the ads, so their visits earn you nothing. An agent reads your page as data. It never sees a sponsored listing, so its visit earns you nothing. Some stores block them: Amazon has kept Meta's Muse out since September. Most let every agent in and go unpaid. Eyeball gives every agent a fair way in: carry your listings, or pay the toll. Links: Count the agents in your own logs · Read why now (reworded 2026-12-09, after the door survey found 3 of 99 stores and marketplaces shutting a person's agent out)
- Closing: Set your own terms (button)

Your terms
- At these terms, 157 of 240 pay their way. You keep $31.81.
- Toll for an agent that carries nothing · Lowest price a sponsored listing sells for · Sponsored slots per visit
- Fill sponsored slots: With listings that fit the errand · By bid alone
- By bid alone, agents leave out listings that break their person's limits, and nobody pays for those.
- Reset to today's terms

A visit
- Lark showed one person your Trailmark Ridge boots. You both signed it.
- What the person asked for · What your store offered · What Lark showed · The receipts
- Change a word in the receipt. · The signature still matches. / The signature no longer matches this receipt.
- Put it back

Agents
- Your agent can shop Halden Goods in two calls. Sign the visit. Sign what you showed.
- Your errand · Send the visit · What the store sent back · Show to your person · Sign and settle
- Your agent's key was made in this browser and never leaves it.
- Errors: The store refused this visit: {reason}. · Couldn't reach the store. Try again.

Advertisers
- Agents showed your Trailmark boots to 25 people today. 6 bought them. (computed)
- Your listing, as an agent reads it · Every errand it met today · Shown · Left out: {reason}

Pricing
- You keep 88¢ of every agent dollar. Eyeball takes 12¢ for the door and the receipts.
- No fee on a visit that pays nothing. Turned-away bots cost you nothing.

Protocol
- Four messages. Two signatures. One more from the store when it settles.
- 1 The store's terms · 2 The agent's visit · 3 The store's slate · 4 The agent's report · Settlement
- Check the signature · Checks out · Does not check out

The standoff
- Amazon has kept Meta's shopping agent out since September. The fight is over who sees the ads.
- Dated entries with sources (see app/standoff/page.tsx).
- Closing: What a fair exchange looks like (link to Your terms)

## 9. What a visitor can do with their hands

- Today: pause, play or speed up the street; change the toll and watch the line re-decide; click an agent to open its visit; open any ticket in the tally (link to its
  visit); keyboard reaches every ticket.
- Your terms: three sliders and one switch re-run the day instantly; the headline and the tally
  update; reset.
- A visit: edit a field in the receipt and watch the real signature check fail; put it back.
- Agents: edit the errand; send (real POST); tick listings to show; sign and settle (real POST); see
  the settlement verified.
- Protocol: check each signature in the browser.
- Reduced motion: every scene shows a still frame with a Next visit button; scroll stories show their end state.

## 10. The boring screens

- Agents before the first send: the errand form is filled with a real example and the Send button is
  the first step.
- Loading: the button reads "Sending…". Failed: the error in plain words beside the button.
- A visit id that does not exist: "There was no visit {id} today." with a link to today's tickets.
- Phone: headline, then the street, then the toll; the tally wraps; controls full width.

## 11. The three pages a buyer acts on (added 2026-12-09)

The first eight pages show the idea working at a made-up store. These three are where a real buyer
does something: looks up their own door, counts the agents in their own logs, asks for a pilot.

| Page | Who it is for | Its payoff | What leads | Its one working object |
|---|---|---|---|---|
| Doors `/doors` | a head of retail media or monetisation | where your door stands next to everyone else's | "{shut} of {read} big sites tell a person's AI agent to stay out." / "{a} of {b} publishers and forums. {c} of {d} stores and marketplaces." (counted from the survey file) | a street of doors, one per site: find yours, open it, read what its robots.txt says in its own words |
| Your logs `/audit` | the same person, or the engineer they forward it to | the agents already in your own log, without sending it anywhere | "{n} visits in this log came from an AI agent acting for a person." / "{m} of them read a page that carries your sponsored listings." | the log bench: open a log file, and every agent visit becomes an unpunched ticket in its agent's row; two prices you set turn the count into money |
| Pilot `/pilot` | the same person, deciding | what trying costs and gives | "Run Eyeball beside your store for 30 days." / "You change nothing on your site until day 16, and you pay nothing until an agent does." | the 30 days as a strip you step through (day 1, days 2 to 15, days 16 to 30), each step showing what you give, what you get, and what that step said at the made-up store; then the request, written as you fill it in |

**Observed, not made up.** Doors is real: 175 sites' robots.txt files read on the date the page
states, each row linked to the file. It is the only page besides Why now that names real companies,
and it says only what a file says. A robots.txt is a request, not a lock; the page says so once.
Your logs starts on a made-up day of logs for Halden Goods (said once) and switches to the reader's
own file, which never leaves the browser.

**The door mark** (one per site, about 18 by 26 px, drawn like the ticket: 1.2px strokes, flat):

| A site's door is | Shape |
|---|---|
| open: its file shuts out no AI agent this project can name | an open doorway filled with warm light (`--warm`), no leaf |
| shut to crawlers only: it shuts out a named AI crawler, but none that comes for a person | a doorway half lit, a door leaf drawn across the other half |
| shut: it tells at least one agent that comes for a person to stay out of the whole site | a closed door, outlined, with a bar across it, in red (`--bad`) |
| unread: the site would not give our reader its robots.txt | a dashed outline, dark inside |

**Your logs uses the ticket**, the mark this product already has for one agent visit: grey outline,
unpunched (came free) for a visit that was let in, torn and red for one answered 401, 403 or 429.
A log is a page of unpunched tickets. That is the picture.

### Strings

Nav, in this order: Today · Your terms · Your logs · Doors · Agents · Advertisers · Pricing · Pilot · Protocol · Why now.

Doors
- {shut} of {read} big sites tell a person's AI agent to stay out.
- {a} of {b} publishers and forums. {c} of {d} stores and marketplaces.
- Read from each site's own robots.txt on {date}. A robots.txt is a request, not a lock, so this is what sites say, not what they enforce.
- Find a site · All · Stores · Marketplaces · Grocery · Delivery · Travel · Forums · Publishers
- {name} tells {agents} to stay out of the whole site. / {name} shuts out AI crawlers, but no agent that comes for a person. / {name} names no AI agent to shut out. / {name} would not give our reader its robots.txt.
- In its own words · Its robots.txt · Read {time}
- Key, as words beside each mark: Shut to a person's agent · Shut to crawlers only · Open · Would not show its file
- Section: The agents told to stay out most. {agent} · run by {maker} · {n} sites
- Section: What the files say about AI. (lines quoted from the files, each with its source)
- Closing: An open door earns nothing from an agent that skips the sponsored listings. Count the agents in your own logs (button) · Read why now

Your logs
- {n} visits in this log came from an AI agent acting for a person.
- {m} of them read a page that carries your sponsored listings.
- This is a made-up day of logs for Halden Goods. Open your own to see yours.
- Open your access log (button) · It is read here in your browser. Nothing is sent anywhere.
- Works with nginx, Apache, Cloudflare, CloudFront, Fastly, Vercel and Google Cloud logs, or a CSV with a user-agent column.
- Reading… {n} lines · Couldn't read this file as an access log. It needs a user agent on every line. · Back to the made-up day
- Section: Who came. {agent}, run by {maker} · {visits} visits · {listing} read a listing page · {refused} turned away
- Came because a person asked · Crawling for an AI search index · Crawling to train a model
- Showing the first {k} of {n} tickets. (only when capped)
- Section: What those visits skipped. What your sponsored listings earn per 1,000 listing-page views · A toll to price these visits at
- People making those {m} visits would have earned you {skipped} in sponsored listings. · At a {toll} toll, the {n} agent visits would have paid {atToll}.
- Pages that carry your sponsored listings · Change these to your own paths.
- This count is a floor. An agent that drives an ordinary browser looks like a person in a log.
- Closing: Set your terms for these visits (button) · Run it beside your store for 30 days

Pilot
- Run Eyeball beside your store for 30 days.
- You change nothing on your site until day 16, and you pay nothing until an agent does.
- Day 1: the audit. You give one day of access logs. You get a count of the agents already visiting, and what their visits skipped.
- Days 2 to 15: the shadow door. Eyeball prices each agent visit at your terms, beside your site. Nothing is served to an agent. You get the tally every morning.
- Days 16 to 30: the live door. One category. Signed agents get your labelled sponsored listings, or pay your toll. You get every receipt.
- You give · You get · At Halden Goods, the made-up store, this step said:
- Section: What it costs. Nothing for the 30 days. After that, 12¢ of every dollar agents bring you. Nothing on a visit that pays nothing.
- Section: When it stops. Any day you say.
- Section: Ask for a pilot. Your store · Who sells your sponsored listings today · Agent visits a day, if you know · Where you want to start: The audit / The shadow door / The live door
- Email this request (when a contact address is set) / Copy this request · Copied. Send it to the person who showed you this page.

### What a visitor can do with their hands

- Doors: type a site's name to find its door; filter by kind and the headline recounts; open a door
  (click or Enter) to read its lines and follow the link to the file; arrow keys move between doors.
- Your logs: open a file (button or drop), watch the tickets fill in as it reads; change the two
  prices and the listing paths and the money recounts; go back to the made-up day.
- Pilot: step through the three stages (buttons or arrow keys); fill in the request and watch it
  written; copy it or email it.
- Reduced motion: nothing flies; counts change in place.
