# Depth — why the page reads flat, and Linear's actual recipe

The user: *"still is not sleek enough, it feels flat, make it feel a lot more alive."*

They are right, and the cause is a rule I wrote into `docs/17-apple.md`:

> *"No texture, no shadows, no gradients. On a black ground a drop shadow has nothing to fall on;
> separation comes from the lift."*

That is wrong. Linear's ground is `#08090a` and it ships **three shadow tiers**, translucent white
borders and radial vignettes. Separation by background-step alone is exactly what makes a dark
interface look like flat paint.

## Linear's tokens, read off the running site

```
--color-bg-primary:        #08090a      the page
--color-bg-secondary:      #1c1c1f      a surface that holds content
--color-border-primary:    #23252a      an opaque divider
--color-border-translucent:#ffffff0d    white at 5% — the one that does the work
--shadow-low:              0px 2px 4px  #0000001a
--shadow-medium:           0px 4px 24px #0003
--shadow-high:             0px 7px 32px #00000059
--color-overlay-primary:   #000000d9
```

A panel measures `background: rgb(16,17,18)` with `border: 1px rgba(255,255,255,0.08)`.
A pressable control carries a **stack** of five shadows, not one:

```
0 8px 2px rgba(0,0,0,0),   0 5px 2px rgba(0,0,0,.01), 0 3px 2px rgba(0,0,0,.04),
0 1px 1px rgba(0,0,0,.07), 0 0  1px rgba(0,0,0,.08)
```

Increasing opacity at decreasing distance — the near shadow is the darkest and tightest. That is
what makes their buttons feel like objects rather than rectangles.

## The three things we are missing

1. **Our hairline is opaque grey (`#424245`).** Theirs is translucent white. An opaque grey line
   reads as paint applied to the surface; a translucent white line reads as light catching an edge.
   This is the single biggest difference and it is one token.
2. **We have no shadow scale.** `--shadow-pop` exists and is used almost nowhere, because the
   design contract banned shadows. Three tiers, used deliberately: a resting surface, a floating
   panel, an overlay.
3. **Nothing responds.** Hover states change a background and stop. Linear moves a border, lifts a
   shadow and shifts a colour together, over 120–160ms.

## What this is not

Not glass, not blur, not a gradient on every surface, not a glow. Every value above is under 10%
opacity. Depth here is the difference between 2% and 5% white — at any strength you can
consciously see, it has become decoration, which is the trap `docs/18-anti-slop.md` already names.

The contrast floor still governs: `--fg-subtle` must stay ≥4.5:1 on whatever a surface resolves to.
