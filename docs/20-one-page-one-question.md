# One page, one question

The user, on the site as it stood: *"UI is still way too confusing, more minimalist, I want way
less, I want the info to be distributed, not all on the homepage. We want to give this to someone
and they should be able to understand it instantly."*

Measured in Chromium, before any cutting:

| route | height | words |
|---|---|---|
| `/developers` | **22.5 screens** | 3,178 |
| `/about` | 10.8 screens | 3,609 |
| `/partners` | 10.5 screens | 3,153 |
| **`/`** | **10.2 screens** | 1,350 |
| `/decisions` | 9.2 screens | 3,320 |
| `/methodology` | 8.3 screens | 1,841 |

### The same routes now

Re-measured after the IA cut, the depth pass and the three narrow-width rules. `words` is the main
element's own text, so a fall means content moved to the page that owns the question, not that a
caveat was deleted — every number, interval, sample size and limitation is unchanged.

| route | 1440 | 390 | words |
|---|---|---|---|
| `/developers` | **7.06** (was 22.5) | 12.35 | 1,250 (was 3,178) |
| `/about` | **6.29** (was 10.8) | 12.57 | 1,650 |
| `/partners` | **6.33** (was 10.5) | 13.47 | 1,789 |
| **`/`** | **3.49** (was 10.2) | 5.38 | 480 (was 1,350) |
| `/decisions` | **5.69** (was 9.2) | 8.76 | 3,217 |
| `/methodology` | **6.09** (was 8.3) | 12.14 | 1,357 |

The homepage is the one that matters against the brief above: **10.2 screens to 3.49**, and 1,350
words to 480, without losing a claim — the sections that duplicated other pages went to those pages.

Two routes are still too long and are named in `docs/25-depth-pass.md` with what to do about them:
`/reports/[period]` at 17.6 screens on a phone, and `/platforms/[slug]` at 14.6.

## What is actually wrong with the homepage

It has ten sections, and **every one of them after the second duplicates a page that already
exists**:

| homepage section | the page that already owns it |
|---|---|
| Changes we'll stand behind | `/movers` |
| Five assistants. Five answers. | `/platforms` |
| Every number comes from a real decision | `/decisions` |
| Don't ask the AI why | `/research`, `/dashboard/lab` |
| Write-ups from the run | `/research` |
| Find out where you actually stand | `/partners` |

So it is not a homepage. It is a table of contents that decided to include the contents. Each of
those destinations is already one click away in the masthead, which means the homepage is paying
ten screens to save nobody a single click.

## The rule

**A page answers one question. If it starts answering a second, that second question has a page.**

| page | its one question |
|---|---|
| `/` | Who is AI picking? |
| `/index` | Show me all of it, filtered how I want. |
| `/platforms` | Do the assistants disagree? |
| `/decisions` | Show me a real one. |
| `/movers` | What changed, and is the change real? |
| `/methodology` | How is this measured? |
| `/about` | Why should I believe you? |
| `/partners` | What do I get, and what do you want? |
| `/developers` | How do I get the data? |

## What "instantly understandable" means here

Someone handed this link, who has never heard of it, should get **the whole idea from the first
screen**: AI assistants pick products, here is who they pick, these are real counted decisions.
The ranking *is* the product. Everything else is evidence for it, and evidence belongs on its own
page where someone who wants it can go and get it.

## The rule for cutting

**Move, do not delete.** If a section has a home, link to it in one line. If it has no home and is
genuinely load-bearing, keep it and compress it. Nothing true about the measurement — a caveat, an
interval, a provenance line — is ever cut to save space. The uncertainty is the product.
