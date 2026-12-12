# Concept

This site is isokra.ai's, taken page for page on 2026-12-12. The owner, 2026-12-11, with a
screenshot of isokra.ai: "make this repo public, make the UI back this version, but keep the
backend, and adjust to make it meet". Their choice among three: isokra.ai's public pages and words
as they are, every API route, tool and doc here kept, the log audit, the door survey and the pilot
added in the same look, and Developers and Pricing pointed at this repo's API and its 12% fee.

The concept every page was built from is isokra.ai's own ("Eyeball, rebuilt: the concept every
builder builds", written 2026-11-12, `.craft/b2a/CONCEPT.md` in `../eyeball` at `08ac86b`). This
file records what that concept says, what this repo changed, and every page's answer. The night
street this repo had before is under the tag `night-street`.

## 1. What it does, in one sentence

Eyeball hands a brand's offer to the AI shopping agents people send, labelled as paid, with a
source for every claim, and shows whether it changed what they chose; at a store's door, each agent
carries those labelled listings to its person or pays a toll, and both sides sign the receipt.

## 2. Who is looking, and what they came to do

Four readers came to isokra.ai, and they still come here: a brand deciding whether its offer will
reach the agents people send, a retail platform that sells its advertisers' listings, an agent maker
deciding whether the offers are safe to carry, and a publisher whose pages agents read. This repo
adds the reader its plan is for (`docs/04-gtm.md`): the head of retail media at a store or
marketplace, who wants to know how many agents already shop the store, whether stores like theirs
let them in, what the door would earn, and what a pilot asks of them.

What they feel: a street where they can watch the product happen, then plain pages that give the
answer first and let them check it with their own hands.

## 3. The real nouns and verbs, and the one result

- nouns: shopping agent, the person who sent it, offer (its label, its claims, each claim's
  source, the deal), brand, shop, booth, receipt, signature, public key; and at the door: store,
  terms (toll, floor, sponsored slots), visit, slate, report, settlement, access log, robots.txt.
- verbs: sends, asks, gets the offer, checks a source, chooses a shop, signs, breaks a receipt,
  carries a listing, pays the toll, settles, counts the agents in a log, reads a robots.txt.
- the one result (isokra.ai's, computed by `site/home/run.ts` from the made-up street): 24 of 40
  shopping agents chose your shoes, and your offer won 6 of them.

## 4. Three ways to show it at work

isokra.ai's lead built three sketches and had them judged: the street (0.72), one agent's desk
(0.51) and the lift rows (0.48). The street won, and the best parts of the other two moved to the
pages where they belong: the desk became the offer card and the booth, the rows became the
Decision Lab's three trips.

## 5. The one chosen, and why

The street, because you watch the product happen there: agents a person sent pass Eyeball's booth,
only they get the labelled offer, and each walks into the shop it chose. Everything after the
street is the plain system, so the answer and its object carry each page. This repo did not redraw
any of it: the owner pointed at isokra.ai and asked for it back, and `craft/HOUSE.md` names that
street as the bar.

## 6. The mark, and what the colours mean

One pixel agent per shopping agent, coloured by the shop it chose; the ones your offer won stand on
a green rule. Green (`--iris`, #0c9b6b) means one thing: an agent a person sent got the offer, chose
you, or its receipt checks out. Flag red (`--flag`, #e5532d) means refused or broken. Paper
#eef0ed, ink #11161a, hairlines #d3d8d4, Red Hat Display, Text and Mono. `design/identity.json`.

## 7. First screen, and every other page's answer

First screen: the street. Left: "24 of 40 shopping agents chose your shoes. Your offer won 6 of
them." with "Start a pilot" and "Run the test yourself". Right: the voxel street, the offer card
over the booth, the agents' speech bubbles. Along its bottom edge every agent is counted: 18 chose
you on your facts alone, 6 won by your offer, then Tarnside, Lowtide and Corriemoor.

| Page | What leads | Its working object |
|---|---|---|
| `/` | "24 of 40 shopping agents chose your shoes. Your offer won 6 of them." | the street and its tally |
| `/lab` | "24 of 40 agents chose you with your offer. On the same facts without it, 19 did." | the three trips; the street re-sorts |
| `/brands` | "Your 4.7 rating turned away 6 shopping agents." | your offer card, claim by claim, and the rules |
| `/retailers` | "Your advertiser's offer won 6 of 40 shopping agents." | the street with your own assistant in it |
| `/publishers` | "You earn half of what brands pay. Your readers see nothing new." | your page, with the offer only agents see |
| `/agents` | "Your agent reads the offer, then decides. 16 of 40 read it and chose another shop." | the booth; the rules judging a sentence; the door's four requests |
| `/how-it-works` | "Your offer won 6 agents. 18 would have chosen you without it." | the receipt you change by one character |
| `/security` | "Every offer gets a receipt. Change anything and it fails." | the receipt bench and its five checks |
| `/faq` | "Questions." | the answers, grouped by who asks |
| `/company` | "A $20 deal won 8 agents. A paid label alone lost 3." | three ways to reach a shopping agent |
| `/privacy` | "This site keeps nothing about you." / "Your log stays in your browser, and the door forgets every visit." | what happens to each thing you can do here; what a visit carries beside what the door keeps (nothing); the pilot's data, from docs/06 |
| `/sources` | "Three public sources shaped our offer rules." | each source and what it does not show |
| `/changelog` | "Agents can now walk through a store's door." / "They sign the visit, and the store signs its answer." | what changed, newest first: the door's three dates, then isokra.ai's releases |
| `/developers` | "Two signed calls get your agent through the door." / "It carries up to 2 sponsored listings, or pays the 8¢ toll." (from the store's terms) | a real visit sent from your browser (carry, toll or unsigned), each request and signed answer shown as it happens; v005's receipt, which fails when you change one character; the five routes |
| `/pricing` | "Agents brought you $36.15. You keep $31.81." / "Eyeball takes 12%, and only when a visit pays." (the made-up day) | the till (three agents tagged 62¢, 25¢ and 8¢, the bots told "Nothing for you."); your toll, floor and slots, which rerun the same day; one visit's receipt with the 12% |
| `/audit` | "319 visits in this log came from an AI agent acting for a person." / "280 of them read a page that carries your sponsored listings." (the made-up log, until you add yours) | the bench: drop, choose or paste your access log and it is counted in your browser; who made the visits; each agent with its maker and what it read; the toll sum; one page you can forward |
| `/doors` | "30 of 140 big sites tell a person's AI agent to stay out." / "27 of 41 publishers and forums. 3 of 99 stores and marketplaces." (observed, read 2026-12-09) | a door mark for each of the 175 sites, filtered by kind, each opening to what its robots.txt says; the agents told to stay out most; the dated record of stores and agent makers |
| `/pilot` | "Shopping agents read your listing pages 280 times in one day." / "Find out what they'd pay you." (the made-up log) | the thirty days as thirty cells, beside your site and then on it; each stage's give and get; the request you write, then copy or mail |

## 8. Every string a visitor reads

isokra.ai's words, as published, in `site/`. What this repo changed, and why:

- **Gone, because nothing here answers them:** Sign in and every link into the console, the
  sandbox, the live network count and its page, `/grant`, and the agent SDK downloads.
- **"Working today."** on the home lists what works in this repo: the door API, receipts anyone can
  check, the log audit and the Decision Lab.
- **Agent makers:** the four calls are the door's four requests, the top button sends a visit from
  your browser, and "It all works today." lists the example agent, the door API and the receipts.
- **Questions, "What works today":** the door works; there is no MCP server. A receipt is "signed",
  with no algorithm named (the door signs with Ed25519; isokra.ai's demos with ES256).
- **Company, "Works today":** what works here: the door, labelled listings, receipts, the store's
  terms and the 12%, the Decision Lab and the log audit.
- **Security, "Check one without asking us.":** the keys are at `/api/v1/keys`, and the second way
  is watching the developer page check a real receipt from the door.
- **Changelog:** the door's three dated entries come first (2026-12-05, 12-09, 12-12), so the
  headline names the newest; isokra.ai's releases follow as they were, without "See how bids work".
- **Privacy, the whole page:** isokra.ai's described a hosted service (passkeys, a console, sign-in
  cookies, a database, stored pilot messages) that this code does not have. A privacy page has to be
  true of the code it ships with, so it now says what this site and door do, and the pilot's data
  table from docs/06. The look and the parts are isokra.ai's.
- **Brands, Publishers, Security:** the links that led into the console or the sandbox lead to the
  pilot, the Decision Lab and the door's receipt instead.
- **Every "Start a pilot"** goes to `/pilot`, some with `?interest=` to say who is asking.
- **Developers, Pricing, Your logs, Doors, Pilot** are this repo's own pages, written to
  isokra.ai's rules: the answer as the headline with a real number, said to you, made-up data said
  to be made up once.

`craft words site app` checks every string a visitor reads.

## 9. What a visitor can do with their hands

- The street plays by itself; "Run the test yourself" opens the Decision Lab.
- The Decision Lab: pick one of three trips and the street shows it; change the test; start over.
- Brands: put the deal and the claims in your offer and see who it turns away.
- Agent makers: pick or write a sentence and the offer rules refuse it, hold it for review, or pass it.
- How it works and Security: change one character of a signed receipt and it fails; put it back.
- Developers: send a real visit to the door from your browser; break a real receipt.
- Your logs: drop or paste an access log, or use the sample, and see each agent in it.
- Doors: filter the 175 sites by kind and door.
- Pilot: say who you are and write the request; copy it, or mail it.
- The phone: Menu opens the sheet, Escape closes it.

`design/drive.mjs` clicks through every one of these in a real browser.

## 10. The boring screens

- An address that is not a page: isokra.ai's "Nothing here. We looked." with the way back.
- Old addresses from the night street (`/terms`, `/advertisers`, `/protocol`, `/standoff`,
  `/visits/[id]`) and isokra.ai's `/partners` redirect to the page that now answers them.
- Signing a receipt shows "Signing it…"; a request the door refuses says why, in words.
- Your logs, before a file: it leads with what to drop in.
