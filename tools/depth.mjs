#!/usr/bin/env node
/**
 * The measurement behind the word "flat".
 *
 * `audit.mjs` asks whether a route rendered, `ux.mjs` whether it behaves, `semantics.mjs` what it
 * means. None of them can see the one complaint that has survived every pass: the public pages
 * float every object on flat black. A brand page is a headline, four numbers and a chart lying
 * directly on the page ground, separated only by air and hairlines.
 *
 * "Flat" has been asserted and argued about for three passes without once being measured, which is
 * why it keeps surviving. This tool makes it a number, so the fix can be verified instead of
 * claimed. Four checks, each one written against a defect this project actually shipped.
 *
 *   node tools/depth.mjs                       # every route, 1440x900
 *   node tools/depth.mjs --mobile              # 390x844
 *   node tools/depth.mjs --route /brands/asics --route /index
 *   node tools/depth.mjs --self-test           # prove the detector works, then exit
 *   node tools/depth.mjs --help
 *
 * ---------------------------------------------------------------------------------------------
 * WHAT COUNTS AS AN OBJECT
 *
 * An object is something a reader should perceive as sitting ON the page rather than as being part
 * of it. That is a perceptual claim, so it needs a rule that is not a taste call. Three warrants,
 * any one of which makes an element an object, each one a claim the page has ALREADY made:
 *
 *   1. It is a self-contained element.  <figure> is defined by the HTML spec as "a self-contained
 *      unit of content"; <table>, <aside>, <blockquote>, <details>, <dialog>, <form> and
 *      <fieldset> are the same kind of claim. The markup already says "this is a discrete thing" —
 *      the only question left is whether you can see it. This is the warrant that catches
 *      `.chart__frame`, which is a <figure>, and every data table.
 *
 *   2. The site names it as one.  A short list of the container names in app/styles: card,
 *      callout, panel, well, surface, metrics. Most are redundant with rule 3 today because they
 *      also carry a radius and an inset — they are listed so that a rewrite which drops the
 *      padding does not silently drop the object out of this report. `.metrics` is the one that
 *      needs the list: a bare grid with no padding, no radius and no paint, which is precisely why
 *      four numbers in a row read as printed on the page.
 *
 *   3. It claims a boundary in CSS.  A non-zero `border-radius`, or a symmetric inset on both
 *      axes. A page never has rounded corners, and a plane never insets its contents evenly on
 *      all four sides — both are statements that this box has an edge. `.funnel__step` is found
 *      only this way: a 14px radius on something with nothing to round.
 *
 * Rule 2 is tested BEFORE the exclusions below and rule 3 after them, because a name the system
 * chose outranks a tag the document happens to use, and an inference from shape does not.
 *
 * And what is NOT an object, because the distinction is the whole point:
 *
 *   - A PLANE. <html>, <body>, <main>, <section>, <article>, and the layout classes (band, frame,
 *     grid, stack, row, split, cards, smalls, measure, chip-group, section-head). tokens.css draws
 *     this line itself: "--radius-lg 20px … the largest thing that is still an object rather than
 *     a plane". A band is the ground, so it cannot be flat ON the ground. Note these are excluded
 *     structurally too — `.band` has block padding only and `.frame` inline padding only, so the
 *     "all four sides" half of rule 3 already declines them. The list is belt and braces.
 *   - A MARK. Anything inline-level: a chip, a flag, a delta. tokens.css again: "--radius-xs 6px
 *     A mark set inside a line of text … so it reads as punctuation rather than as a box someone
 *     drew". Punctuation is not supposed to sit on the page.
 *   - A PART. Anything inside an object that qualifies only by rule 3. A bar track inside a
 *     <figure> has a pill radius and is part of the drawing, not a second object on the page.
 *   - Anything under 24px in either direction, anything `.visually-hidden`, and anything inside
 *     <nextjs-portal>. The dev overlay renders real DOM and is never shipped; a check that flagged
 *     it has already cost this project time once.
 *
 * Only an object standing on the PAGE is reported — one with no object above it. An object inside
 * another object is either inside something already reported (one finding, not a cascade down the
 * tree) or sitting on a surface that has already separated it from the page. That second half is
 * not a convenience: without it this tool's own acceptance gate would demand a fill on every table
 * inside every dashboard panel, and terminal.css records where that ends — "three surfaces deep
 * before any data was drawn, every one of them invisible against the one behind it", which the
 * user called slop. A tool that drives the fix into a failure the project has already survived is
 * worse than no tool.
 *
 * ---------------------------------------------------------------------------------------------
 * WHY THE TEST IS NOT "NO BORDER AND NO SHADOW"
 *
 * The brief asked for: same background as the ground AND no border AND no box-shadow. That is the
 * right shape and the wrong predicate, because all three terms are about DECLARATIONS and the
 * reader sees PIXELS. Three ways an object passes the literal test and is still flat:
 *
 *   - `border: 1px solid transparent` is a border. It is also nothing.
 *   - `border: 1px solid var(--bg)` is a border, and on the page ground it is nothing.
 *   - `box-shadow: var(--shadow-low)` is a box-shadow — and tokens.css says in its own words what
 *     it is worth here: "On the open page ground a black shadow has almost nothing to darken and
 *     these are nearly invisible there". Measured: 10% black over #08090a is #070809, a step of
 *     1 in 255. There is no display on earth that shows that.
 *
 * So each term is tested by what it PAINTS, composited, against what is behind it:
 *
 *   fill      the element's own background-color and background-image layers, composited over the
 *             ground. Alpha-aware: a 60%-opacity layer of the ground's own colour is invisible,
 *             and it is exactly the shape a careless "fix" takes.
 *   ground    every ancestor's paint composited down to the canvas, including gradients, sampled
 *             at this element's centre. Not the parent's declared colour — the parent is usually
 *             transparent too, and the real ground is four levels up.
 *   rim       a border or an outline is a rim only if the colour it composites to differs from the
 *             fill or from the ground. A line the same colour as both sides of it is not a line.
 *   shadow    each box-shadow layer's colour composited over the surface it falls on (the ground
 *             for an outer shadow, the fill for an inset). If that composite is the surface, the
 *             shadow separates nothing.
 *
 * Plus two separators the literal test does not mention and which the fix in docs/22 depends on:
 *
 *   - `::before` / `::after`. docs/22 section 3 builds the lit edge as a masked pseudo-element,
 *     which appears in no property of the element itself. A tool that read only
 *     getComputedStyle(el) would declare every correctly-built Linear rim flat — it would fail
 *     exactly when the fix landed.
 *   - `backdrop-filter`. Glass separates by distorting what is behind it, with no paint at all.
 *
 * The visibility threshold is 2 in 255, max channel. Below that nothing is a step on any display;
 * Linear's own 3% white overlay measures 7 over this ground, so the honest fix clears the bar
 * three times over and a token nudge of 0.5% does not.
 *
 * ---------------------------------------------------------------------------------------------
 * THE OTHER TWO CHECKS
 *
 *   filter: blur()   docs/22 observed that linear.app ships no `filter: blur()` above 0px, and the
 *                    first version of this check banned all of it. docs/DESIGN-SYSTEM.md §10.3b calls
 *                    that the ban-instead-of-replace reflex the audit blames for the flatness, and
 *                    replaces it with a narrower and STRICTER invariant (§4.8):
 *
 *                      FAIL  blur on any element whose text content matches /\d/
 *                      FAIL  blur on anything inside a <tr>, <td> or [role="row"]
 *                      FAIL  blur on any element at rest that is not [data-blur="ci"]
 *                      PASS  blur on [data-blur="ci"]      — the confidence band, figures only
 *                      PASS  backdrop-filter                — never was in scope; still is not
 *
 *                    "At rest" is literal: this sweep never hovers, so a blur that appears only
 *                    under the pointer is outside its scope (contrast.mjs is the tool with a hover
 *                    pass). A 44px table row needs a hard edge, and softness under a number reads
 *                    as a rendering bug rather than as uncertainty. `data-blur="ci"` is emitted by
 *                    exactly one component (`.ci-band`, §4.8), so the allowlist cannot spread —
 *                    and it does not rescue an element that also carries a digit or sits in a row,
 *                    because those two are hard failures wherever they occur.
 *
 *   opaque over a gradient   This is how every glow added to this site so far became invisible.
 *                    `body` paints --glow across the top 640px; an opaque #1d1d1f surface sitting
 *                    in that band paints over it and the glow is simply gone there, while every
 *                    stylesheet still says it is present. The check finds elements carrying a
 *                    gradient with a translucent stop — a gradient meant to be seen THROUGH — and
 *                    reports the opaque paint covering it, with the fraction of the gradient lost.
 *                    Only the outermost opaque box counts: anything inside one is already over
 *                    opaque paint and hides nothing further.
 *
 * ---------------------------------------------------------------------------------------------
 * The route list is READ OUT OF tools/audit.mjs rather than copied. `ux.mjs` and `semantics.mjs`
 * each carry their own hand-written array and have already drifted apart from each other — one
 * lists /decisions/ev-sc-…, the other does not. audit.mjs derives its list from the filesystem, so
 * it is the only one that cannot go stale, and this tool evaluates that derivation from source. If
 * audit.mjs is restructured this fails loudly with the reason, which beats agreeing with a list
 * that stopped being true.
 */
import { chromium } from "playwright";
import { allRoutes } from "./_routes.mjs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve as resolvePath } from "node:path";

const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const argv = process.argv.slice(2);
const MOBILE = argv.includes("--mobile");
const SELF_TEST = argv.includes("--self-test");
/*
 * `--only flat|blur|covered`, matching the convention `ux.mjs` and `semantics.mjs` already use.
 *
 * It exists because the three checks answer to different owners. `flat` and `blur` are reachable
 * from a stylesheet or a page; `covered` currently includes twenty findings about the masthead
 * that are real, measured and *answered* (see the note in the covered check), and nine about the
 * dashboard shell that are deliberate. A task whose acceptance runs this tool bare can therefore
 * never pass, no matter how good its work is — which is how an acceptance check stops meaning
 * anything. Narrowing the assertion to the category a task actually owns is honest; a full run
 * still reports all three, and that is what a human should read.
 */
const ONLY = (() => {
  const i = argv.indexOf("--only");
  return i === -1 ? null : argv[i + 1];
})();
const run = (name) => !ONLY || ONLY === name;
/** `--route` is repeatable, so it cannot use the single-value `flag()` the other tools share. */
const ROUTE_FLAGS = argv.flatMap((a, i) => (a === "--route" && argv[i + 1] ? [argv[i + 1]] : []));

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolvePath(HERE, "..");

if (argv.includes("--help") || argv.includes("-h")) {
  console.log(`tools/depth.mjs — what on the page is indistinguishable from the page (${BASE})

  --mobile          run at 390x844 instead of 1440x900
  --route <path>    one route; repeatable. Default: every route audit.mjs walks.
  --self-test       inject a known-flat object and a known-surfaced one, assert the detector
                    catches exactly the first, and exit. This is the acceptance check.
  --help            this

Checks
  flat      an object whose composited fill is the colour of the ground behind it, with no
            visible rim, no visible shadow, no painting pseudo-element and no backdrop-filter
  blur      filter: blur() above 0px anywhere except [data-blur="ci"], and on [data-blur="ci"]
            too if a digit or a table row is in scope (§4.8/§10.3b). backdrop-filter is exempt.
  covered   an opaque surface painted over a gradient that was meant to be seen through
  --only <name>   run one check: flat, blur or covered`);
  process.exit(0);
}

/* ---------------------------------------------------------------------------------------------
 * The route list: `tools/_routes.mjs`, imported.
 *
 * This used to read `tools/audit.mjs` as text and evaluate its `routes()`, `SAMPLES` and
 * `resolve()` out of the source by two string anchors, because `audit.mjs` has top-level side
 * effects and cannot be imported. `tools/contrast.mjs` independently grew the identical hack.
 *
 * It also had to add "/" back by hand, because that walker iterated the SUBDIRECTORIES of `app/`
 * and the homepage is not in one — so `audit.mjs` had never audited the page every visitor sees,
 * and this file compensated for the hole rather than fixing it. Both the hole and the two copies
 * of the workaround are gone; the derivation lives in one module that is importable because it
 * has no side effects.
 * ------------------------------------------------------------------------------------------- */
async function routeList() {
  return allRoutes(join(ROOT, "app"));
}

/* =============================================================================================
 * The detector. Everything below runs inside the page, so it is one self-contained function with
 * no closure over anything here — Playwright serializes it and evaluates it in the browser.
 * ========================================================================================== */
function detect(opts) {
  const STEP = opts.step; // the smallest sRGB difference that is a visible step: 2 in 255

  /* --- colour ------------------------------------------------------------------------------ */
  // Chrome serializes computed colours as rgb()/rgba() most of the time, but `color-mix(in srgb,…)`
  // comes back as `color(srgb r g b / a)` (that is what --glow resolves to) and `oklch(26% 0 0)`
  // stays oklch. All three are on this site, so all three are parsed rather than guessed at.
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
  const NAMED_COLORS = { transparent: [0, 0, 0, 0], black: [0, 0, 0, 1], white: [255, 255, 255, 1] };

  function parseColor(input) {
    if (!input) return null;
    const s = String(input).trim().toLowerCase();
    if (s in NAMED_COLORS) { const [r, g, b, a] = NAMED_COLORS[s]; return { r, g, b, a }; }
    if (s === "none" || s === "currentcolor") return null;

    if (s[0] === "#") {
      const h = s.slice(1);
      const n = (i, len) => parseInt(len === 1 ? h[i] + h[i] : h.slice(i * 2, i * 2 + 2), 16);
      if (h.length === 3 || h.length === 4)
        return { r: n(0, 1), g: n(1, 1), b: n(2, 1), a: h.length === 4 ? n(3, 1) / 255 : 1 };
      if (h.length === 6 || h.length === 8)
        return { r: n(0, 2), g: n(1, 2), b: n(2, 2), a: h.length === 8 ? n(3, 2) / 255 : 1 };
      return null;
    }

    const fn = s.match(/^([a-z-]+)\(([\s\S]*)\)$/);
    if (!fn) return null;
    const name = fn[1];
    const parts = fn[2].split("/");
    const body = parts[0].trim().split(/[\s,]+/).filter(Boolean);
    const alphaTok = parts.length > 1 ? parts[1].trim() : body.length > 3 ? body[3] : null;
    const num = (t) => (t == null ? NaN : t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t));
    const a = alphaTok == null || alphaTok === "none" ? 1 : clamp(num(alphaTok), 0, 1);
    const chan255 = (t) => (t.endsWith("%") ? (parseFloat(t) / 100) * 255 : parseFloat(t));

    if (name === "rgb" || name === "rgba")
      return { r: chan255(body[0]), g: chan255(body[1]), b: chan255(body[2]), a };
    if (name === "color" && body[0] === "srgb")
      return { r: num(body[1]) * 255, g: num(body[2]) * 255, b: num(body[3]) * 255, a };
    if (name === "oklab") return { ...oklabToRgb(num(body[0]), num(body[1]), num(body[2])), a };
    if (name === "oklch") {
      const h = (num(body[2]) * Math.PI) / 180;
      const c = num(body[1]);
      return { ...oklabToRgb(num(body[0]), c * Math.cos(h), c * Math.sin(h)), a };
    }
    if (name === "hsl" || name === "hsla") {
      const [h, sl, l] = [parseFloat(body[0]) / 360, num(body[1]), num(body[2])];
      const q = l < 0.5 ? l * (1 + sl) : l + sl - l * sl;
      const p = 2 * l - q;
      const hue = (t) => {
        t = (t + 1) % 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      return { r: hue(h + 1 / 3) * 255, g: hue(h) * 255, b: hue(h - 1 / 3) * 255, a };
    }
    // Anything else: let the browser do the conversion. Two reads, over black and over white,
    // solve for colour and alpha — quantised to 1/255, which is under the visibility threshold.
    return viaCanvas(s);
  }

  function oklabToRgb(L, A, B) {
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const lin = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((x) => {
      const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - 0.055;
      return clamp(v, 0, 1) * 255;
    });
    return { r: lin[0], g: lin[1], b: lin[2] };
  }

  let probe = null;
  function viaCanvas(css) {
    if (!probe) {
      probe = document.createElement("canvas");
      probe.width = probe.height = 1;
    }
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    const read = (under) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = under;
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = css;
      if (ctx.fillStyle === "#000000" && css !== "#000000" && css !== "black") return null;
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data;
    };
    const onBlack = read("#000000");
    const onWhite = read("#ffffff");
    if (!onBlack || !onWhite) return null;
    const a = clamp(1 - (onWhite[0] - onBlack[0]) / 255, 0, 1);
    if (a < 0.004) return { r: 0, g: 0, b: 0, a: 0 };
    return { r: onBlack[0] / a, g: onBlack[1] / a, b: onBlack[2] / a, a };
  }

  /** `top` composited over `bottom`; bottom is treated as the opaque result so far. */
  const over = (top, bottom) => {
    if (!top || top.a <= 0) return bottom;
    const a = clamp(top.a, 0, 1);
    return {
      r: top.r * a + bottom.r * (1 - a),
      g: top.g * a + bottom.g * (1 - a),
      b: top.b * a + bottom.b * (1 - a),
      a: 1,
    };
  };
  const delta = (x, y) =>
    Math.max(Math.abs(x.r - y.r), Math.abs(x.g - y.g), Math.abs(x.b - y.b));
  const show = (c) =>
    `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;

  /* --- gradients ---------------------------------------------------------------------------- */
  /** Split on a delimiter at paren depth 0 — `background-image` and its stop lists both use ",". */
  function splitTop(str, delim) {
    const out = [];
    let depth = 0, start = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (c === "(") depth++;
      else if (c === ")") depth--;
      else if (c === delim && depth === 0) { out.push(str.slice(start, i)); start = i + 1; }
    }
    out.push(str.slice(start));
    return out.map((s) => s.trim()).filter(Boolean);
  }

  /** Peel a leading colour off a gradient stop; the rest is its position. */
  function splitStop(text) {
    const t = text.trim();
    const fn = t.match(/^(rgba?|hsla?|color|oklab|oklch|lab|lch|color-mix)\(/);
    if (fn) {
      let depth = 0;
      for (let i = fn[0].length - 1; i < t.length; i++) {
        if (t[i] === "(") depth++;
        else if (t[i] === ")" && --depth === 0)
          return { color: t.slice(0, i + 1), pos: t.slice(i + 1).trim() };
      }
      return { color: t, pos: "" };
    }
    const sp = t.indexOf(" ");
    return sp === -1 ? { color: t, pos: "" } : { color: t.slice(0, sp), pos: t.slice(sp + 1).trim() };
  }

  /**
   * One `background-image` layer. `stops` carries the parsed colours; `sample(u)` interpolates
   * them at a normalised 0..1 position along the gradient so the ground under an element can be
   * read where that element actually is, rather than averaged over the whole page.
   */
  function parseGradient(layer) {
    const m = layer.match(/^(repeating-)?(linear|radial|conic)-gradient\(([\s\S]*)\)$/);
    if (!m) return null;
    const args = splitTop(m[3], ",");
    // The first argument is a prelude (an angle, `to right`, `50% 50% at 0 0`, `in oklch`) unless
    // it parses as a colour, in which case the gradient started straight into its stops.
    let prelude = "";
    let rest = args;
    if (args.length && !parseColor(splitStop(args[0]).color)) { prelude = args[0]; rest = args.slice(1); }
    const stops = rest
      .map((s) => { const { color, pos } = splitStop(s); return { c: parseColor(color), pos }; })
      .filter((s) => s.c);
    if (!stops.length) return null;
    // Positions: the ones written as percentages are used; the rest are spread evenly, which is
    // what the spec does and is exact for every gradient this site ships.
    const at = stops.map((s, i) => {
      const p = s.pos.match(/(-?[\d.]+)%/);
      return p ? parseFloat(p[1]) / 100 : i / Math.max(stops.length - 1, 1);
    });
    return {
      kind: m[2],
      repeating: !!m[1],
      prelude,
      stops: stops.map((s) => s.c),
      at,
      sample(u) {
        const t = clamp(u, at[0], at[at.length - 1]);
        for (let i = 1; i < at.length; i++) {
          if (t <= at[i]) {
            const span = at[i] - at[i - 1] || 1;
            const k = clamp((t - at[i - 1]) / span, 0, 1);
            const A = stops[i - 1].c, B = stops[i].c;
            // Premultiplied interpolation, which is what the browser does between stops.
            const aa = A.a + (B.a - A.a) * k;
            if (aa <= 0) return { r: 0, g: 0, b: 0, a: 0 };
            const mix = (p, q) => (p * A.a + (q * B.a - p * A.a) * k) / aa;
            return { r: mix(A.r, B.r), g: mix(A.g, B.g), b: mix(A.b, B.b), a: aa };
          }
        }
        return stops[stops.length - 1].c;
      },
    };
  }

  /** The box a background layer is painted into, in viewport coordinates. */
  function paintBox(el, cs, index) {
    const r = el.getBoundingClientRect();
    const bw = {
      t: parseFloat(cs.borderTopWidth) || 0, r: parseFloat(cs.borderRightWidth) || 0,
      b: parseFloat(cs.borderBottomWidth) || 0, l: parseFloat(cs.borderLeftWidth) || 0,
    };
    // background-origin defaults to padding-box, which is what every rule on this site uses.
    const box = { x: r.x + bw.l, y: r.y + bw.t, w: r.width - bw.l - bw.r, h: r.height - bw.t - bw.b };
    const pick = (list, i) => list[Math.min(i, list.length - 1)] ?? list[0];
    const size = pick(splitTop(cs.backgroundSize, ","), index) || "auto";
    const pos = pick(splitTop(cs.backgroundPosition, ","), index) || "0% 0%";
    const rep = pick(splitTop(cs.backgroundRepeat, ","), index) || "repeat";

    const len = (tok, basis) =>
      tok == null || tok === "auto" ? basis
        : tok.endsWith("%") ? (parseFloat(tok) / 100) * basis
          : parseFloat(tok);
    const [sw, sh] = size.split(/\s+/);
    const w = size === "cover" || size === "contain" ? box.w : len(sw, box.w);
    const h = size === "cover" || size === "contain" ? box.h : len(sh ?? sw, box.h);

    const place = (tok, basis, imgSize) =>
      tok == null ? 0
        : tok.endsWith("%") ? (parseFloat(tok) / 100) * (basis - imgSize)
          : parseFloat(tok);
    const [px, py] = pos.split(/\s+/);
    const region = {
      x: box.x + place(px, box.w, w), y: box.y + place(py ?? px, box.h, h), w, h,
    };
    // `no-repeat` confines the paint to that one tile; anything else tiles across the whole box,
    // so the box is the region. This is what keeps the body glow to the top 640px.
    if (rep.includes("no-repeat")) return { region, tiled: false, box };
    return { region: box, tiled: true, box };
  }

  /**
   * The colour a background layer contributes at one point, or null if it paints nothing there.
   * `url()` and anything unparseable is treated as fully opaque — it is the safe direction here,
   * since the question being asked is "is this invisible".
   */
  function layerAt(el, cs, layer, index, x, y) {
    if (!layer || layer === "none") return null;
    const { region, tiled } = paintBox(el, cs, index);
    if (!tiled && (x < region.x || x > region.x + region.w || y < region.y || y > region.y + region.h))
      return null;
    if (layer.startsWith("url(") || layer.startsWith("image-set(")) return { r: 128, g: 128, b: 128, a: 1 };
    const g = parseGradient(layer);
    if (!g) return null;
    if (g.kind === "radial") return g.sample(radialU(g, region, x, y));
    if (g.kind === "linear") return g.sample(linearU(g, region, x, y));
    // Conic and repeating gradients: no single position to read, so the mean stop stands in.
    const n = g.stops.length;
    return g.stops.reduce(
      (acc, c) => ({ r: acc.r + c.r / n, g: acc.g + c.g / n, b: acc.b + c.b / n, a: acc.a + c.a / n }),
      { r: 0, g: 0, b: 0, a: 0 });
  }

  function radialU(g, region, x, y) {
    // `radial-gradient(48% 92% at 50% -6%, …)` — the shape this site's --glow is written in.
    const p = g.prelude || "";
    const atIdx = p.indexOf(" at ");
    const sizeTok = (atIdx === -1 ? p : p.slice(0, atIdx)).trim().split(/\s+/).filter(Boolean);
    const posTok = (atIdx === -1 ? "" : p.slice(atIdx + 4)).trim().split(/\s+/).filter(Boolean);
    const rel = (tok, basis, fallback) =>
      tok == null ? fallback : tok.endsWith("%") ? (parseFloat(tok) / 100) * basis : parseFloat(tok);
    const cx = region.x + rel(posTok[0], region.w, region.w / 2);
    const cy = region.y + rel(posTok[1] ?? posTok[0], region.h, region.h / 2);
    const numeric = sizeTok.filter((t) => /[\d.]/.test(t));
    // With no explicit size the default is farthest-corner; that is the right fallback for a glow.
    const rx = numeric.length ? rel(numeric[0], region.w, region.w / 2)
      : Math.max(Math.abs(cx - region.x), Math.abs(region.x + region.w - cx));
    const ry = numeric.length ? rel(numeric[1] ?? numeric[0], region.h, region.h / 2)
      : Math.max(Math.abs(cy - region.y), Math.abs(region.y + region.h - cy));
    if (!rx || !ry) return 1;
    return Math.hypot((x - cx) / rx, (y - cy) / ry);
  }

  function linearU(g, region, x, y) {
    const p = (g.prelude || "to bottom").trim();
    let deg = 180;
    const d = p.match(/(-?[\d.]+)deg/);
    if (d) deg = parseFloat(d[1]);
    else if (/to top/.test(p)) deg = 0;
    else if (/to right/.test(p)) deg = 90;
    else if (/to left/.test(p)) deg = 270;
    const rad = (deg * Math.PI) / 180;
    const [dx, dy] = [Math.sin(rad), -Math.cos(rad)];
    const len = Math.abs(region.w * dx) + Math.abs(region.h * dy);
    if (!len) return 0;
    const cx = region.x + region.w / 2, cy = region.y + region.h / 2;
    return 0.5 + ((x - cx) * dx + (y - cy) * dy) / len;
  }

  /** Everything one element paints, composited bottom-to-top, at one point. Base is what is under. */
  function paintOf(el, cs, x, y, base) {
    let c = over(parseColor(cs.backgroundColor), base);
    const layers = splitTop(cs.backgroundImage, ",");
    // The FIRST background-image layer is the topmost, so they composite in reverse order.
    for (let i = layers.length - 1; i >= 0; i--) c = over(layerAt(el, cs, layers[i], i, x, y), c);
    const op = parseFloat(cs.opacity);
    if (op < 1) c = over({ ...c, a: op }, base);
    return c;
  }

  /**
   * The ground behind an element: every ancestor's paint, composited down to the canvas, read at
   * this element's centre. The parent is nearly always transparent on this site, which is exactly
   * why the naive "compare with the parent's background-color" test says nothing.
   */
  function groundUnder(el, x, y) {
    const chain = [];
    for (let p = el.parentElement; p; p = p.parentElement) chain.push(p);
    // The root's background propagates to the canvas; below it, paint from the top down.
    let c = { r: 0, g: 0, b: 0, a: 1 };
    for (let i = chain.length - 1; i >= 0; i--) {
      const n = chain[i];
      c = paintOf(n, getComputedStyle(n), x, y, c);
    }
    return c;
  }

  /* --- what counts as an object ------------------------------------------------------------- */
  const SELF_CONTAINED = new Set(["FIGURE", "TABLE", "ASIDE", "BLOCKQUOTE", "DETAILS", "DIALOG",
                                  "FORM", "FIELDSET"]);
  const PLANE_TAGS = new Set(["HTML", "BODY", "MAIN", "SECTION", "ARTICLE", "NAV", "HEADER",
                              "FOOTER", "UL", "OL", "DL", "TBODY", "THEAD", "TR", "COLGROUP"]);
  const NAMED = new Set(["card", "callout", "panel", "well", "surface", "metrics"]);
  const PLANES = new Set(["band", "frame", "grid", "stack", "row", "split", "cards", "smalls",
                          "chip-group", "measure", "c-grid", "section-head", "crumbs", "wrap",
                          "container", "bar-track", "small__track", "funnel__bar"]);

  function classes(el) { return [...el.classList]; }

  function objecthood(el, cs, rect) {
    if (/^inline|^contents|^ruby|^table-(cell|row|column)/.test(cs.display)) return null;
    if (rect.width < 24 || rect.height < 24) return null;

    /*
     * The NAME is checked before the tag, and the order is load-bearing. The dashboard's panels
     * are `<section class="panel">`, and with the tag tested first every one of them was thrown
     * out as a plane — which then let four `.funnel__step` rows inside a panel be reported as
     * objects in their own right, because nothing above them had been established as one. A class
     * the system chose beats a tag the document happens to use.
     */
    const named = classes(el).find((c) => NAMED.has(c));
    if (named) return { why: `.${named} is the site's own name for a container`, weak: false };

    if (PLANE_TAGS.has(el.tagName)) return null;
    if (classes(el).some((c) => PLANES.has(c))) return null;

    if (SELF_CONTAINED.has(el.tagName))
      return { why: `a <${el.tagName.toLowerCase()}> is a self-contained unit of content`, weak: false };

    /*
     * The shape warrants are inferences, not declarations, and an inference has a range. Rules 1
     * and 2 are claims the markup makes out loud and they hold at any size — a 3,000px table is
     * still one table. "This box has an edge" stops being safe once the box is taller than the
     * screen AND as wide as what contains it: nobody perceives a column they have to scroll
     * through as an object sitting on the page, they perceive it as the page.
     *
     * `.term__body` is the case. It insets on all four sides and runs 2,300px down the dashboard,
     * and terminal.css says in its own words what it is: "the inset belongs to the panel, because
     * the panel is now the thing with an inside". It is the column; its children are the objects.
     * Without this it was the only false positive in the whole report, on all nine dashboard
     * routes.
     */
    const parent = el.parentElement;
    const pw = parent ? parent.getBoundingClientRect().width : Infinity;
    const isRegion = rect.height > window.innerHeight && rect.width >= pw - 2;
    if (isRegion) return null;

    const radius = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius",
                    "borderBottomRightRadius"].some((k) => parseFloat(cs[k]) > 0);
    if (radius) return { why: "it declares a border-radius, which only a box with an edge has", weak: true };
    /*
     * The inset has to be SYMMETRIC on both axes, not merely present on four sides. An object's
     * padding is an inside; a plane's padding is an alignment. `.score` on the dashboard pads
     * 8/24/12/24 — the 24s line its labels up with the panel titles below it, and terminal.css
     * says outright what it is: "The one child that is not an object: the six figures a screen
     * opens with. Boxing them would make the page a tray of identical cards". Top ≠ bottom is the
     * tell, and it separates that from `.card`'s even 32 on all four sides. The two axes may still
     * differ from each other — tokens.css makes a dashboard panel "deliberately tighter vertically
     * than horizontally" — so it is each axis against itself, not one number for all four.
     */
    const pad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(parseFloat);
    if (pad.every((p) => p >= 8) && pad[0] === pad[2] && pad[1] === pad[3])
      return { why: `it insets its content on all four sides (${pad.map(Math.round).join("/")}px)`, weak: true };
    return null;
  }

  /* --- separators --------------------------------------------------------------------------- */
  function rimOf(cs, fill, ground) {
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      const w = parseFloat(cs[`border${side}Width`]) || 0;
      const style = cs[`border${side}Style`];
      if (!w || style === "none" || style === "hidden") continue;
      const painted = over(parseColor(cs[`border${side}Color`]), fill);
      if (delta(painted, fill) > STEP || delta(painted, ground) > STEP)
        return `${w}px ${style} border, ${show(painted)}`;
    }
    const ow = parseFloat(cs.outlineWidth) || 0;
    if (ow && cs.outlineStyle !== "none") {
      const painted = over(parseColor(cs.outlineColor), ground);
      if (delta(painted, ground) > STEP) return `${ow}px outline, ${show(painted)}`;
    }
    return null;
  }

  function shadowOf(cs, fill, ground) {
    if (!cs.boxShadow || cs.boxShadow === "none") return null;
    for (const layer of splitTop(cs.boxShadow, ",")) {
      const inset = /\binset\b/.test(layer);
      const { color } = splitStop(layer.replace(/\binset\b/, "").trim());
      const c = parseColor(color);
      if (!c || c.a <= 0) continue;
      const lengths = layer.match(/-?[\d.]+px/g) ?? [];
      // A layer with no offset, no blur and no spread paints nothing outside the box at all.
      if (lengths.length && lengths.every((l) => parseFloat(l) === 0)) continue;
      const onto = inset ? fill : ground;
      const painted = over(c, onto);
      if (delta(painted, onto) > STEP)
        return `box-shadow ${show(painted)} on ${show(onto)}${inset ? " (inset)" : ""}`;
    }
    return null;
  }

  /**
   * A pseudo-element that paints. docs/22 builds the lit edge as `::after { mask: radial-gradient }`
   * — invisible to getComputedStyle(el), so a tool that skipped this would call every correctly
   * built Linear rim flat, and would fail exactly when the fix landed.
   */
  function pseudoOf(el, fill, x, y) {
    for (const which of ["::before", "::after"]) {
      const ps = getComputedStyle(el, which);
      if (!ps || !ps.content || ps.content === "none" || ps.content === "normal") continue;
      if (ps.display === "none" || parseFloat(ps.opacity) === 0) continue;
      const painted = paintOf(el, ps, x, y, fill);
      if (delta(painted, fill) > STEP) return `${which} paints ${show(painted)} over ${show(fill)}`;
      const rim = rimOf(ps, painted, fill);
      if (rim) return `${which} draws a ${rim}`;
      const sh = shadowOf(ps, painted, fill);
      if (sh) return `${which} casts a ${sh}`;
    }
    return null;
  }

  /**
   * A named layer of its own — `components/layout/Surface.tsx`.
   *
   * `pseudoOf` above exists because docs/22 builds the lit edge as a `::after` that
   * `getComputedStyle(el)` cannot see, and its comment states the principle: a tool that skipped
   * it "would call every correctly built Linear rim flat, and would fail exactly when the fix
   * landed". The same thing is true one layer out. docs/22 also says a card "is not
   * `<div class="card">`, it is a positioned container, a surface layer, a masked rim layer and
   * the content", and `Surface` renders exactly that — real child elements carrying
   * `[data-part="fill" | "rim" | "glow"]`, because a pseudo-element only gives you two layers and
   * neither can be moved independently.
   *
   * So a `.surface` paints nothing on itself, by design, and without this every correctly built
   * Surface on the site reads as a transparent box on the page ground. It already did: the first
   * run after the page work started reported six, on /badges, /index, /compare, /brands/[slug] and
   * /platforms/[slug] — three different agents' pages, every one of them an object the tool simply
   * could not see. Two findings on `/` are the real floor; these were not.
   *
   * `content` is skipped because it is the only part that is IN FLOW: it is the words, not a
   * separator, and a background on it would be a different object anyway. Read at the container's
   * centre like `pseudoOf`, which is right for the fill and the glow (both `inset: 0`) and does
   * not matter for the rim, whose evidence is its border rather than its paint.
   */
  function partsOf(el, fill, x, y) {
    for (const part of el.querySelectorAll(":scope > [data-part]")) {
      const key = part.getAttribute("data-part");
      if (key === "content") continue;
      const ps = getComputedStyle(part);
      if (ps.display === "none" || ps.visibility === "hidden" || parseFloat(ps.opacity) === 0) continue;
      const painted = paintOf(part, ps, x, y, fill);
      if (delta(painted, fill) > STEP)
        return `[data-part="${key}"] paints ${show(painted)} over ${show(fill)}`;
      const rim = rimOf(ps, painted, fill);
      if (rim) return `[data-part="${key}"] draws a ${rim}`;
      const sh = shadowOf(ps, painted, fill);
      if (sh) return `[data-part="${key}"] casts a ${sh}`;
    }
    return null;
  }

  /* --- the walk ----------------------------------------------------------------------------- */
  const skip = (el) =>
    el.closest("nextjs-portal") || el.tagName === "NEXTJS-PORTAL" ||
    el.closest(".visually-hidden") || el.closest("svg") ||
    !el.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });

  /*
   * Enough to find the element again in the source. A class or an id usually does it; the shell
   * the dashboard wraps every route in has neither, and read as `div "Skip to content…"` it was
   * unidentifiable, so `data-*` attributes stand in — `[data-surface]` is how this system re-points
   * a whole surface, so it is the most useful name such an element has.
   */
  const name = (el) => {
    const cls = classes(el).slice(0, 2).join(".");
    const id = el.id ? `#${el.id}` : "";
    const data = !cls && !id
      ? [...el.attributes].filter((a) => a.name.startsWith("data-"))
          .slice(0, 2).map((a) => `[${a.name}="${a.value}"]`).join("")
      : "";
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 38);
    return `${el.tagName.toLowerCase()}${id}${cls ? "." + cls : ""}${data}${text ? ` "${text}"` : ""}`;
  };

  const flat = [];
  const objects = [];
  const objectRoots = [];

  for (const el of document.querySelectorAll("body *")) {
    if (skip(el)) continue;
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const claim = objecthood(el, cs, rect);
    if (!claim) continue;
    const nested = objectRoots.some((o) => o !== el && o.contains(el));
    // A box that only "claims a boundary in CSS" and sits inside something already established as
    // an object is a PART of it — a bar track inside a figure, not a second thing on the page.
    if (claim.weak && nested) continue;
    objectRoots.push(el);
    objects.push(el);
    /*
     * Only an object standing on the PAGE is reported. An object inside another object is either
     * inside something already reported flat (one finding, not a cascade of them) or sitting on a
     * surface that has already separated it from the page — a table on a dashboard panel is the
     * panel's content, not a second thing that needs its own fill.
     *
     * This is not a convenience. Without it this tool's own acceptance gate would demand a surface
     * on every table inside every panel, and terminal.css records where that ends: "a 20px-radius
     * #1d1d1f panel holding a 14px-radius #1d1d1f callout, three surfaces deep before any data was
     * drawn, every one of them invisible against the one behind it". The user's word for the
     * result was "slop". A tool that drives the fix back into a failure the project has already
     * survived is worse than no tool.
     */
    if (nested) continue;

    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const ground = groundUnder(el, x, y);
    const fill = paintOf(el, cs, x, y, ground);

    if (delta(fill, ground) > STEP) continue;                  // you can see its face
    const rim = rimOf(cs, fill, ground); if (rim) continue;    // you can see its edge
    const sh = shadowOf(cs, fill, ground); if (sh) continue;   // you can see it sitting on something
    const ps = pseudoOf(el, fill, x, y); if (ps) continue;     // a layer of its own carries the edge
    const pt = partsOf(el, fill, x, y); if (pt) continue;      // ...or a named part does
    if (cs.backdropFilter && cs.backdropFilter !== "none") continue; // glass separates without paint

    flat.push({
      el: name(el),
      why: claim.why,
      fill: show(fill),
      ground: show(ground),
      size: `${Math.round(rect.width)}x${Math.round(rect.height)}`,
    });
  }

  /* --- filter: blur() ----------------------------------------------------------------------- */
  const blurs = [];
  for (const el of document.querySelectorAll("html, body, body *")) {
    if (el.closest("nextjs-portal") || el.tagName === "NEXTJS-PORTAL") continue;
    const cs = getComputedStyle(el);
    /*
     * `filter` only. `backdrop-filter` is deliberately NOT here, and the omission is the fix for a
     * contradiction this file was shipping: the flat check above skips an element that carries
     * `backdrop-filter` on the stated grounds that "glass separates without paint", and the help
     * text promises to flag "any filter: blur()" — while this loop then failed the same element
     * for having it. An agent that reached for `backdrop-filter` on the masthead measured the
     * result: 20 `covered` findings traded for 20 `blur` findings, with nothing actually wrong.
     *
     * The two properties are not the same thing. `docs/22` records that linear.app ships no
     * `filter: blur()` above 0px — a filter blurs the element, which is the expensive, compositor-
     * grabbing effect the note is about. `backdrop-filter` blurs what is BEHIND it, which is how
     * every glass bar on every site is built and is a legitimate way to separate.
     */
    for (const which of [["filter", cs.filter],
                         ["::before filter", getComputedStyle(el, "::before").filter],
                         ["::after filter", getComputedStyle(el, "::after").filter]]) {
      const m = String(which[1] ?? "").match(/blur\(([\d.]+)(px|rem|em)?\)/);
      if (!m) continue;
      const px = parseFloat(m[1]) * (m[2] === "px" || !m[2] ? 1 : 16);
      if (!(px > 0)) continue;
      /*
       * §4.8 / §10.3b. Three ways a blur fails and one way it passes, evaluated in that order so
       * the report names the STRONGEST reason: a digit under a blur is the invariant, the row is
       * the invariant restated where it matters most, and "not the confidence band" is the
       * allowlist. `data-blur="ci"` is checked on the element itself — a blur declared on a
       * descendant of the band is a different element and a different decision — and it does not
       * excuse a digit or a row, because those two fail wherever they occur.
       */
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      const row = el.closest
        ? el.closest('tr, td, th, [role="row"], [role="cell"], [role="gridcell"]')
        : null;
      const why = [];
      if (/\d/.test(text)) why.push(`a digit is in scope — "${text.slice(0, 48)}"`);
      if (row) why.push(`it is inside <${row.tagName.toLowerCase()}>; a 44px row needs a hard edge`);
      if (!(el.matches && el.matches('[data-blur="ci"]')))
        why.push('it is not [data-blur="ci"] — §4.8 permits a resting blur on the confidence band only');
      blurs.push({
        el: name(el),
        what: `${which[0]}: blur(${m[1]}${m[2] ?? "px"})`,
        why,
        allowed: why.length === 0,
      });
    }
  }

  /* --- opaque paint over a gradient that was meant to show through -------------------------- */
  const carriers = [];
  for (const el of document.querySelectorAll("html, body, body *")) {
    if (el.closest("nextjs-portal") || el.tagName === "NEXTJS-PORTAL") continue;
    for (const which of [null, "::before", "::after"]) {
      const cs = getComputedStyle(el, which);
      if (which && (!cs.content || cs.content === "none" || cs.content === "normal")) continue;
      const layers = splitTop(cs.backgroundImage, ",");
      for (let i = 0; i < layers.length; i++) {
        const g = parseGradient(layers[i]);
        /*
         * A gradient meant to be SEEN THROUGH carries no fully opaque stop anywhere. Every effect
         * in docs/22 passes that test — the glow is 13/7.5/2.6/0% white, the corner glow 3% to
         * transparent, the lit rim a mask — because light ADDED to a page is translucent by
         * definition.
         *
         * One opaque stop and it is a fill or a fade, not a glow, and covering it hides nothing.
         * That distinction is what the mobile breakpoint needs: below 62rem `.dt` and `.matrix`
         * take `linear-gradient(to right, var(--bg) 30%, transparent)` with
         * `background-attachment: local` — a scroll-edge fade that travels with the content and is
         * SUPPOSED to sit under the cells. Without this the phone run reported every table on the
         * site as a smothered glow: 104 findings, 75 of them this.
         */
        if (!g || !g.stops.every((c) => c.a < 0.99)) continue;
        if (!g.stops.some((c) => c.a > 0.004)) continue;
        /*
         * A FLAT translucent gradient is a surface, not light.
         *
         * `docs/22` draws this line itself: a surface is "a flat 3-4% white, expressed as a
         * gradient so it composites over whatever is behind it", and a glow is a radial gradient
         * that varies. Both are translucent at every stop, so the test above cannot separate them
         * — and the moment the surface tokens became `linear-gradient(rgb(255 255 255 / 0.04),
         * rgb(255 255 255 / 0.04))`, every panel on the site became a carrier and every opaque
         * child standing on one — a bar track, a table head, a chip — was reported as smothering
         * it. That is not a smothered glow, it is an object sitting on a surface, which is the
         * entire point of having surfaces.
         *
         * Identical stops mean nothing is being graded from one value to another: it is a fill.
         * A gradient that actually varies is light, and covering that is what this check is for.
         */
        const flat = g.stops.every((c) =>
          c.r === g.stops[0].r && c.g === g.stops[0].g && c.b === g.stops[0].b && c.a === g.stops[0].a);
        if (flat) continue;
        const { region } = paintBox(el, cs, i);
        if (region.w < 24 || region.h < 24) continue;
        carriers.push({ el, which, cs, layer: layers[i], index: i, region,
                        label: name(el) + (which || "") });
      }
    }
  }

  const covered = [];
  for (const carrier of carriers) {
    const inside = [];
    const scope = carrier.el.querySelectorAll("*");
    for (const el of scope) {
      if (skip(el)) continue;
      if (inside.some((o) => o.el.contains(el))) continue; // already behind opaque paint
      const cs = getComputedStyle(el);
      if (parseFloat(cs.opacity) < 0.99) continue;
      const bg = parseColor(cs.backgroundColor);
      const layers = splitTop(cs.backgroundImage, ",");
      const opaqueImage = layers.some((l) => {
        if (l === "none") return false;
        if (l.startsWith("url(")) return true;
        const g = parseGradient(l);
        return !!g && g.stops.every((c) => c.a > 0.99);
      });
      if (!(bg && bg.a > 0.99) && !opaqueImage) continue;
      const r = el.getBoundingClientRect();
      const ix = Math.max(0, Math.min(r.right, carrier.region.x + carrier.region.w) - Math.max(r.left, carrier.region.x));
      const iy = Math.max(0, Math.min(r.bottom, carrier.region.y + carrier.region.h) - Math.max(r.top, carrier.region.y));
      if (ix * iy <= 0) continue;

      /*
       * A known limit, recorded rather than tuned away.
       *
       * `div.masthead__inner` is reported on all twenty public routes for covering 8% of the
       * body's glow, and the bar genuinely is opaque — it has to be, because content scrolls under
       * it and no alpha short of a spatial blur keeps ~245 ink from reading through a ~8 bar
       * (measured at 82, 86, 92, 95 and 97%: legible through every one). What the report does not
       * know is that the bar now paints `--glow` on its own face, so the light crosses it: sampled
       * at 1440, inside the bar reads 12,25,38 against 11,25,37 on the page five pixels above.
       *
       * A version of this check that compared "what the light would paint here" with "what this
       * element actually paints here" was written and removed. It cannot be made accurate from
       * computed styles: the masthead's light is an opaque colour behind a gradient MASK, and a
       * mask can only be upper-bounded from its stops, which put the comparison about 5/255 out on
       * a real difference of about 1. Deciding it by loosening the tolerance until this one finding
       * disappeared would be tuning the instrument to the answer. Doing it properly means sampling
       * rendered pixels, which this tool does not do.
       *
       * So the twenty are real findings about a real overlap, with a known and measured answer.
       */
      inside.push({ el, area: ix * iy, name: name(el), fill: show(over(bg ?? { r: 0, g: 0, b: 0, a: 0 }, { r: 0, g: 0, b: 0, a: 1 })) });
    }
    if (!inside.length) continue;
    const total = carrier.region.w * carrier.region.h;
    const pct = (inside.reduce((s, o) => s + o.area, 0) / total) * 100;
    if (pct < 1) continue;
    covered.push({
      carrier: carrier.label,
      pct: Math.round(pct),
      worst: inside.sort((a, b) => b.area - a.area).slice(0, 4)
        .map((o) => `${o.name} (${o.fill}, ${Math.round((o.area / total) * 100)}%)`),
      all: inside.map((o) => o.name),
    });
  }

  return { flat, blurs, covered, objectCount: objects.length };
}

/* =============================================================================================
 * Driving it
 * ========================================================================================== */
const VIEWPORT = MOBILE ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const OPTS = { step: 2 };

async function settle(page) {
  // Walk the page the way a reader does, so every scroll-triggered reveal has happened before
  // anything is measured — an object still at its 0% keyframe has no background to read.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 250));
  });
  await page.waitForTimeout(350);
}

/* --- the acceptance check -------------------------------------------------------------------
 * Not "the tool ran". Seven probes are injected into a real page — the same page, the same ground,
 * the same body glow — and the detector has to sort them correctly. Two of them are the ones the
 * brief names; the other five pin down the three refinements this tool makes on the brief, so that
 * a regression in any of them fails here rather than in a report nobody re-reads.
 * ------------------------------------------------------------------------------------------- */
async function selfTest() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const page = await ctx.newPage();
  const route = "/brands/asics";
  const res = await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
  if ((res?.status() ?? 0) !== 200) {
    console.log(`  self-test cannot run: ${BASE}${route} returned HTTP ${res?.status() ?? 0}`);
    await browser.close();
    process.exit(1);
  }
  await settle(page);

  await page.evaluate(() => {
    const main = document.querySelector("main") ?? document.body;
    const add = (id, style, text, parent) => {
      const d = document.createElement("div");
      d.id = id;
      d.style.cssText = style + ";min-height:120px;color:#f5f5f7";
      d.textContent = text;
      (parent ?? main).appendChild(d);
      return d;
    };
    const box = "border-radius:20px;padding:32px;margin:24px 0";

    // 1. Flat, exactly as the brief describes it — except the fill is a 60% wash of the ground's
    //    own colour rather than that colour flat, because compositing is the thing being tested.
    add("depth-probe-flat", `${box};background:rgba(8,9,10,0.6);border:0;box-shadow:none`,
        "flat probe");
    // 2. Flat, dressed up: a border that is transparent and a shadow that is 10% black on a ground
    //    that is already black. Both pass the literal "has a border / has a shadow" test and both
    //    are invisible, which is the whole argument for measuring paint instead of declarations.
    add("depth-probe-flat-decorated",
        `${box};background:rgba(8,9,10,0.6);border:1px solid transparent;` +
        "box-shadow:0 2px 4px rgba(0,0,0,0.1)", "decorated flat probe");
    // 3. Surfaced the way docs/22 says: a translucent white overlay, a rim, a shadow.
    add("depth-probe-surfaced",
        `${box};background:linear-gradient(rgba(255,255,255,0.04),rgba(255,255,255,0.04));` +
        "border:1px solid rgba(255,255,255,0.08);box-shadow:0 7px 32px rgba(0,0,0,0.35)",
        "surfaced probe");
    // 4/5. The blur check, on and off.
    add("depth-probe-blur", "filter:blur(8px);margin:24px 0", "blurred probe");
    add("depth-probe-noblur", "filter:blur(0px);margin:24px 0", "unblurred probe");
    /*
     * 8-10. The §4.8 allowlist, which is the whole point of the re-scope: the confidence band is
     * permitted a blur, and the two invariants that outrank the allowlist are a digit in scope and
     * a table row in scope. A tool that only tested "is it data-blur=ci" would let a blurred value
     * through, which is the exact failure mode §4.8 was written to prevent.
     */
    const ci = add("depth-probe-blur-ci", "filter:blur(6px);margin:24px 0", "confidence band");
    ci.setAttribute("data-blur", "ci");
    const ciDigit = add("depth-probe-blur-ci-digit", "filter:blur(6px);margin:24px 0",
      "share 41.2 pts");
    ciDigit.setAttribute("data-blur", "ci");
    const table = document.createElement("table");
    table.innerHTML = '<tbody><tr><td><div id="depth-probe-blur-row" ' +
      'style="filter:blur(4px);min-height:120px;color:#f5f5f7">soft cell</div></td></tr></tbody>';
    main.appendChild(table);
    // 6/7. An opaque surface over the body glow, and a translucent one in the same place.
    add("depth-probe-occluder",
        "position:absolute;top:60px;left:40px;width:400px;height:220px;background:#1d1d1f",
        "opaque over the glow", document.body);
    add("depth-probe-clear",
        "position:absolute;top:60px;left:900px;width:400px;height:220px;" +
        "background:rgba(255,255,255,0.03)", "translucent over the glow", document.body);
  });
  await page.waitForTimeout(200);

  const found = await page.evaluate(detect, OPTS);
  await browser.close();

  // `\b` is not a boundary against "-", so "#depth-probe-flat\b" also matches
  // "#depth-probe-flat-decorated" and check 1 would pass on the wrong probe.
  const is = (id) => new RegExp(`#depth-probe-${id}(?![-\\w])`);
  const coveredNames = found.covered.flatMap((c) => c.all);
  const checks = [
    ["a genuinely flat object is reported", found.flat.some((f) => is("flat").test(f.el))],
    ["a flat object wearing a transparent border and an invisible shadow is still reported",
      found.flat.some((f) => is("flat-decorated").test(f.el))],
    ["a properly surfaced object is NOT reported",
      !found.flat.some((f) => is("surfaced").test(f.el))],
    ["filter: blur(8px) is flagged", found.blurs.some((b) => is("blur").test(b.el) && !b.allowed)],
    ["filter: blur(0px) is NOT flagged", !found.blurs.some((b) => is("noblur").test(b.el))],
    ['a blur on [data-blur="ci"] is permitted',
      found.blurs.some((b) => is("blur-ci").test(b.el) && b.allowed)],
    ['[data-blur="ci"] does not excuse a blur with a digit in scope',
      found.blurs.some((b) => is("blur-ci-digit").test(b.el) && !b.allowed &&
        b.why.some((w) => /digit/.test(w)))],
    ["a blur inside a <td> is flagged for the row, not for the allowlist",
      found.blurs.some((b) => is("blur-row").test(b.el) && !b.allowed &&
        b.why.some((w) => /inside <td>/.test(w)))],
    ["an opaque surface over the glow is reported",
      coveredNames.some((n) => is("occluder").test(n))],
    ["a translucent surface over the glow is NOT reported",
      !coveredNames.some((n) => is("clear").test(n))],
  ];

  console.log(`  self-test on ${route} at ${VIEWPORT.width}x${VIEWPORT.height}`);
  for (const [what, ok] of checks) console.log(`    ${ok ? "pass" : "FAIL"}  ${what}`);
  console.log(`\n  for context, on this route it also found ${found.objectCount} object(s), ` +
    `${found.flat.length} of them flat (probes included), ${found.blurs.filter((b) => !b.allowed).length} ` +
    `disallowed blur(s), ${found.blurs.filter((b) => b.allowed).length} permitted one(s) and ` +
    `${found.covered.length} covered gradient(s)`);

  const failed = checks.filter(([, ok]) => !ok).length;
  console.log(failed ? `\n  ${failed} of ${checks.length} assertions failed`
    : `\n  ${checks.length}/${checks.length} — the detector sorts flat from surfaced`);
  process.exit(failed ? 1 : 0);
}

if (SELF_TEST) await selfTest();

const all = ROUTE_FLAGS.length ? ROUTE_FLAGS : await routeList();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: VIEWPORT });
const problems = [];
const note = (where, what) => problems.push(`${where}\n          ${what}`);
let objectTotal = 0;
/* Blurs that the §4.8 allowlist permits. Counted and printed rather than silently dropped: a
 * permitted blur is a design decision that a human should be able to see the tool noticing. */
let allowedBlurs = 0;

for (const route of all) {
  const page = await ctx.newPage();
  const res = await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
  if ((res?.status() ?? 0) !== 200) {
    // Named rather than counted: this route came out of tools/_routes.mjs and the server does not
    // serve it, so NOTHING on it was measured — which is a different thing from measuring it and
    // finding nothing. It fails the run because a report that quietly covers 30 of 31 routes is
    // the failure mode this whole toolchain exists to prevent.
    note(route, `HTTP ${res?.status() ?? 0} — tools/_routes.mjs lists this route and the server ` +
      `does not serve it, so none of the checks below ran on it`);
    await page.close();
    continue;
  }
  await settle(page);
  const found = await page.evaluate(detect, OPTS);
  objectTotal += found.objectCount;

  if (run("flat")) for (const f of found.flat)
    note(`flat ${route}`,
      `${f.el} — ${f.size}, ${f.fill} on ${f.ground}, no rim, no shadow (${f.why})`);
  if (run("blur")) {
    const failing = found.blurs.filter((b) => !b.allowed);
    for (const b of [...new Map(failing.map((b) => [b.el + b.what, b])).values()])
      note(`blur ${route}`, `${b.el} — ${b.what}; ${b.why.join("; ")}`);
    allowedBlurs += found.blurs.length - failing.length;
  }
  if (run("covered")) for (const c of found.covered)
    note(`covered ${route}`,
      `${c.pct}% of the gradient on ${c.carrier} is painted over by opaque surfaces: ${c.worst.join("; ")}`);

  await page.close();
}

await browser.close();

const at = `${VIEWPORT.width}px`;
/*
 * The summary only claims what actually ran. With `--only blur` the flat and covered checks are not
 * reported, and a line that said "every object separates from its ground" would be a clean bill of
 * health this run never earned — which is the same failure as a tool that cannot see a defect.
 */
const claims = [];
if (run("flat")) claims.push("every object separates from its ground");
if (run("blur")) claims.push(allowedBlurs
  ? `${allowedBlurs} permitted blur(s) on [data-blur="ci"] and no other`
  : "no blur anywhere");
if (run("covered")) claims.push("no gradient painted over");
if (!problems.length) {
  console.log(`\n  ${objectTotal} object(s) across ${all.length} route(s): ` +
    `${claims.join(", ")} (${at})`);
  process.exit(0);
}
for (const p of problems) console.log(`  FAIL  ${p}`);
console.log(`\n  ${problems.length} problem(s) across ${all.length} route(s), ` +
  `${objectTotal} object(s) examined` +
  (allowedBlurs ? `, ${allowedBlurs} permitted blur(s) on [data-blur="ci"]` : "") + ` (${at})`);
process.exit(1);
