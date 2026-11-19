# Motion — how the site moves

One idea, applied everywhere: **things settle.** A measurement resolves out of noise onto a value,
and that is exactly what every element on this site does when it arrives. Nothing fades, slides
sideways, scales up, spins, or flips.

Richness comes from repeating one gesture with discipline. Five different entrances applied once
each is what makes a page look assembled.

## The kit

Everything lives in `components/motion/` and is exported from `components/motion/index.ts`.

| Component | Use it for | Notes |
|---|---|---|
| `<Reveal>` | Any block that should arrive as you reach it | The default. Wraps one thing. |
| `<RevealGroup>` + `<RevealItem>` | A list, grid or table body | Children arrive in sequence, so the eye is led in reading order |
| `<TextReveal>` | Display headlines only | Words rise out of their own mask. Lines are declared, never auto-split |
| `<Counter>` | A headline figure | Climbs to the value. Primitive props only — no format callback |
| `<Magnetic>` | The one primary action on a page | Leans toward the pointer. Mouse only |
| `<Parallax>` | One element per section, max | Under ~60px of travel |
| `<HoverLift>` | A card | 2px rise, no shadow, no scale |
| `<DecisionField>` | The homepage hero | One dot per decision, settling into columns |
| `<FunnelScene>` | The mention → shortlist → pick argument | Pinned, scroll drives the stages |

`MotionProvider` (smooth scroll) and `ScrollProgress` are mounted once in the root layout. Do not
add a second one.

## Rules

1. **`prefers-reduced-motion` is honoured by every component**, and it returns static markup rather
   than a disabled animation. Smooth scroll is switched off entirely — hijacking scroll is exactly
   what that setting opts out of.
2. **Nothing is hidden behind an animation.** Entrance states start at `opacity: 0`, so a
   `<noscript>` rule in the root layout un-hides everything with the `.m-anim` class. Without it the
   page renders blank when a script fails, and "present in the DOM" is not the same as "readable".
3. **Never animate a number without the real value in the DOM first.** `Counter` server-renders the
   final figure and only overwrites it. A crawler, a screen reader, and a reduced-motion reader all
   get the correct number immediately.
4. **Canvas gets a server-rendered fallback.** `DecisionField` ships plain columns and hands over
   once the canvas has laid out, so a third of the viewport is never blank waiting for a script.
5. **Stagger is 0.05–0.08s.** Slower reads as sluggish, faster reads as a single block.
6. **Spring, not duration**, for anything entering: `SETTLE` is exported so every entrance shares
   one feel. Durations are for data draws and counters, where the end state matters more than the
   physics.
7. **Write to the DOM, not to state**, for per-frame work. A `setState` at 60fps re-renders a
   subtree for a purely visual effect, and it is the usual reason this kind of page ends up slower
   than the static one it replaced.

## Applying it to a page

```tsx
<Reveal>
  <SectionHead kicker="…" title={…} deck="…" />
</Reveal>

<RevealGroup className="cards" stagger={0.08}>
  {items.map((item) => (
    <RevealItem key={item.id}>…</RevealItem>
  ))}
</RevealGroup>
```

Wrap the section head, wrap each figure, and use a group for any repeated list. Do not wrap every
paragraph — the unit of motion is a block of meaning, not a line.

`TextReveal` is for the page's `h1` and the occasional display `h2`. Using it on body copy makes
reading feel like waiting.

## The cost, stated honestly

Measured: the home route went from **173.7 KB** gzip of client JavaScript to **238.9 KB** — so the
animation runtime (Motion plus Lenis) costs **65.2 KB gzip**. That is a real trade, made deliberately: the measurement is the substance, and
the motion is what makes a reader believe it is a live instrument rather than a static report. The
server components, the corpus and the verification did not change — only the presentation layer.
