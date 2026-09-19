# The bar — what the reference sites do that we don't

Looked at directly in the browser, not from memory: **tryprofound.com**, **isomorphiclabs.com**,
**lila.ai/solutions**. This is the standard the site has to clear.

## What each one actually does

**Profound** — near-black, but *not flat*: a soft radial glow sits behind the hero. The headline is
**centered** and **restrained** (~48px, medium weight), with a partner logo set inline in the
sentence. Two small buttons side by side, one filled and one outlined. Then, immediately, **a real
screenshot of the product** in a rounded frame. The page earns belief by showing the thing.

**Isomorphic Labs** — a pale mint-to-white gradient, and a **genuinely crafted 3D render** of a
protein bleeding off the right edge. The layout is a grid of **thin outlined panels**: the headline
lives in one, the body copy in another. Type is **light weight at large size** — confident, not
shouty. All the colour comes from the asset; the interface itself is nearly colourless.

**Lila** — black with **fine generative line-art** curving through the background, gold on black,
barely there. The nav is a **floating pill**, not a full-width bar. The hero is **centered**. Cards
are subtly elevated with a soft gradient and a small corner accent. One centered pill CTA.

## What all three share, and we don't

| | Them | Us |
|---|---|---|
| **Ground** | Never flat. Glow, gradient, or fine texture. | Flat `#000`, edge to edge. |
| **Hero composition** | Centered, or deliberately framed against an asset. | Left-aligned with a dead right half. |
| **The asset** | A crafted thing: a 3D render, a product shot, generative line art. | A scatter of canvas dots that reads as noise. |
| **Type size** | Restrained. Profound's h1 is ~48px. | Ours runs to 112px. |
| **Type weight** | Light-to-medium at large sizes. | 600–610 everywhere. |
| **Nav** | Small, or a floating pill. | Full-bleed bar plus a dense mono ticker above it. |
| **Density at the top** | One idea. | A 10-field stats ticker before you reach the headline. |

## The work

1. **Kill the signal bar.** No reference has anything like it. It is ten mono figures competing
   with the headline for the first thing you see, and it is the site's loudest "technical costume".
   The provenance it carries belongs further down, next to the numbers it qualifies.
2. **Give the ground depth.** A single soft radial behind the hero, from the blue at very low
   alpha. Not a gradient wash — one light source.
3. **Centre the hero and cut the display sizes.** `--step-6` comes down hard; weight comes down to
   match. Confidence is restraint.
4. **Float the nav.** A rounded bar inset from the top, over the content, not welded to the page.
5. **Make the hero asset a real thing.** The decision field is the strongest idea we have — one dot
   per decision is honest and nobody else can show it — but it currently renders as static. It has
   to be *composed*: deliberate density, a settled arrangement worth looking at, and the leader
   legible at a glance.
6. **Components, not repetition.** Every page currently re-implements the same section markup by
   hand. A small set of real components — `Section`, `Panel`, `Figure`, `Stat`, `Table` — with the
   variants the pages actually need.

## The floor this must not break

`node tools/audit.mjs` and `--mobile` must both stay clean: no error overlays, no invisible
content, no horizontal overflow, no console errors. Design changes that break the audit are not
done.
