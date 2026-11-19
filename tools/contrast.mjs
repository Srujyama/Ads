#!/usr/bin/env node
/**
 * Composited contrast, read off the running DOM.
 *
 * Every contrast figure written down on this site was computed from two hex values: the token the
 * text uses and the token the surface uses. That arithmetic only holds while a surface HAS a
 * colour. The Linear material this site is about to adopt does not: a surface there is
 * `linear-gradient(rgba(255,255,255,0.03), rgba(255,255,255,0.03))` — 3% white that COMPOSITES
 * over whatever is behind it. Ask the DOM for its `background-color` and you get
 * `rgba(0, 0, 0, 0)`, and a naive check then reads straight past it to the page ground and reports
 * the contrast of a surface that is not there. This tool exists so the number survives that
 * change: it resolves the ground the way the compositor does and reports what is actually painted.
 *
 * What it does that a hex-vs-hex calculation cannot:
 *
 *   - It composites. Every layer between the glyph and the canvas is applied source-over, in paint
 *     order, with alpha: the element's own background, every ancestor's, and any foreign box the
 *     hit test finds painted underneath (a progress bar a label crosses, an absolutely-positioned
 *     tint). `docs/22-the-linear-look.md` material is translucent by construction, so the ground under a
 *     word is a *computation*, never a token.
 *   - It reads `background-image`. Not only because of the 3%-white overlay above: `body` already
 *     carries `--glow`, a radial gradient, and `.matrix td[data-self]` prints a number on a
 *     `repeating-linear-gradient` hatch. A flat gradient (every stop the same colour) is
 *     composited exactly; a real gradient is composited at its worst stop and the row is marked
 *     `~`, because a glyph crossing a hatch genuinely meets both stops.
 *   - It measures hover. `--fg-subtle` on `--bg-hover` is 4.27:1 — under the floor, and recorded
 *     as such in the header of `app/styles/tokens.css`. A resting-state-only checker calls this
 *     site clean while that pair ships. Hover is driven with a real `mouse.move`, because
 *     dispatching `pointerover` does NOT make `:hover` match — the CSS hover state is set by the
 *     browser's own hit test and nothing else. The synthetic events go out too, for components
 *     that swap colours from an `onMouseEnter` handler rather than from CSS.
 *
 * Two false positives have already cost this project real time — one flagged `nextjs-portal` (the
 * dev overlay, never shipped) and one read an element's own `display` instead of
 * `checkVisibility()` and so flagged 19 nav links inside a `display: none` subtree on every route.
 * So: the overlay is excluded by name, visibility is `checkVisibility`, `.visually-hidden` text is
 * never painted and is excluded, text the hit test finds covered by something else is not scored,
 * and anything whose ground cannot be resolved honestly (a real image, `background-clip: text`) is
 * counted and listed rather than guessed at.
 *
 *   node tools/contrast.mjs                      # every route, 1440x900 then 390x844
 *   node tools/contrast.mjs --mobile             # 390x844 only
 *   node tools/contrast.mjs --desktop            # 1440x900 only
 *   node tools/contrast.mjs --route /index --route /dashboard
 *   node tools/contrast.mjs --only dashboard     # routes whose path contains "dashboard"
 *   node tools/contrast.mjs --pass hover         # hover states only (or --pass rest)
 *   node tools/contrast.mjs --series             # the platform-palette rule (§10.3a), then exit
 *   node tools/contrast.mjs --series --self-test # prove the four series rules fire, headless
 *   node tools/contrast.mjs --self-test          # prove the detector works, then exit
 *   node tools/contrast.mjs --help
 */
import { chromium } from "playwright";
import { allRoutes } from "./_routes.mjs";
import { dirname, join, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolvePath(HERE, "..");
const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const argv = process.argv.slice(2);

const MOBILE = argv.includes("--mobile");
const DESKTOP = argv.includes("--desktop");
const SELF_TEST = argv.includes("--self-test");
const SERIES = argv.includes("--series");
const VERBOSE = argv.includes("--verbose") || argv.includes("-v");
const flag = (name) => {
  const i = argv.indexOf(name);            // indexOf returns -1 when absent, and argv[0] is not
  return i === -1 ? null : argv[i + 1];    // the value of a flag that was never passed.
};
const flags = (name) => argv.flatMap((a, i) => (a === name && argv[i + 1] ? [argv[i + 1]] : []));
const ONLY = flag("--only");
const PASS = flag("--pass");
const HOVER_CAP = Number(flag("--hover-cap") ?? 44);
const WORST = Number(flag("--worst") ?? 0);

/**
 * `--theme light` — WHICH EDITION THE TEXT SWEEP MEASURES.
 *
 * The sweep had no way to say this and so only ever measured the resting (dark) edition, while
 * `--series` below walked both. That is the hole docs/history/POLISH.md §P2 fell through: `data-theme="light"`
 * shipped a page nobody had ever run a number against.
 *
 * It is set the way a visitor sets it — `next-themes` reads `localStorage.theme` in the script it
 * inlines before first paint (app/layout.tsx, `attribute="data-theme"`), so seeding that key on
 * the CONTEXT means every page in the run is themed before its first pixel. Forcing the attribute
 * after navigation instead would measure a page that had already painted in the other edition,
 * and any `@media`/`color-scheme` work done at load would be wrong.
 */
const THEME = flag("--theme");
if (THEME && THEME !== "light" && THEME !== "dark") {
  console.log(`--theme takes "light" or "dark"; got ${JSON.stringify(THEME)}`);
  process.exit(2);
}
const seedTheme = async (ctx) => {
  if (!THEME) return;
  await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch { /* private mode */ } }, THEME);
};

if (argv.includes("--help") || argv.includes("-h")) {
  console.log(`tools/contrast.mjs — composited WCAG contrast against a running dev server (${BASE})

  --mobile          390x844 only (the default runs 1440x900 and then 390x844)
  --desktop         1440x900 only
  --route <path>    one route; repeatable. Overrides the discovered list.
  --only <text>     keep only routes whose path contains <text>
  --pass <name>     rest | hover  (default: both)
  --theme <name>    light | dark — which edition to measure. Seeded into localStorage before the
                    first paint, the way next-themes reads it, so the page never paints in the
                    other edition first. Omitted, the run measures whatever the app defaults to.
  --hover-cap <n>   distinct hover targets per route (default 44)
  --worst <n>       also print the n tightest pairs that still pass. A clean report is only worth
                    something if you can see what it measured, and this is the margin the next
                    change to a surface colour will be spending.
  --series          the platform-palette rule instead of the text sweep (§10.3a), then exit:
                    every pair of --pf-* at least 0.10 apart in OKLCH L and 40 degrees apart in
                    hue, every series 40 degrees off --accent, and every one at least 3:1 on the
                    ground it is actually painted on. Checks the docs/DESIGN-SYSTEM.md palette, what
                    globals.css defines, what --pf-* resolves to, and the live marks. While
                    app/styles/* still overrides --pf-* (§9 Wave 0) the served palette's
                    violations print as PENDING; they turn hard when those sheets go (T22).
  --series --self-test
                    the four rules against four palettes built to break them, headless, no server
  --self-test       inject a known-failing and a known-passing pair, assert the detector
                    separates them, and exit. This is the acceptance check.
  --verbose         per-route counts and the list of grounds that could not be resolved
  --help            this

How the ground is resolved
  The paint stack under each run of text comes from document.elementsFromPoint, so a foreign box
  painted beneath the glyphs (a bar, a tint) is composited too; where the hit test cannot be used
  the DOM ancestor chain is the fallback. A Surface's own [data-part] layers are composited on top
  of each node in that stack: they are children with pointer-events: none, so the hit test skips
  them and an ancestor walk never reaches them, and leaving them out reported a 4.81:1 pair as
  5.32:1. Each layer is applied source-over with its own alpha,
  scaled by the cumulative opacity of its subtree, over the canvas. background-image layers are
  composited when they are flat (every stop the same colour) and at their worst stop otherwise.

Thresholds
  4.5:1 for normal text, 3:1 for large text (>=24px, or >=18.66px at weight >=700). Text inside a
  disabled control is exempt (WCAG 1.4.3 exempts inactive components).`);
  process.exit(0);
}

// --- The route list ------------------------------------------------------------------------
/*
 * `tools/_routes.mjs`, imported. This file used to read `tools/audit.mjs` as *text* and eval its
 * `routes()`, `resolve()` and `SAMPLES` out of the source, because `audit.mjs` launches a browser
 * on import and could not be required. `tools/depth.mjs` independently grew the identical hack.
 * Two copies of the same workaround, and both inherited the same hole in it — `app/page.tsx` was
 * in none of the routes, so the homepage was audited by nothing.
 */
function routeList() {
  const asked = flags("--route");
  if (asked.length) return asked;
  let all = allRoutes(join(ROOT, "app"));
  if (ONLY) all = all.filter((r) => r.includes(ONLY));
  return all;
}

/* =================================================================================================
 * The probe. Installed with addInitScript so it survives every navigation, and written as a real
 * function rather than a string so it is linted and readable. It holds no closure over this file.
 * ============================================================================================== */
function PROBE() {
  const NS = {};
  window.__cx = NS;

  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

  /**
   * Parse anything getComputedStyle can hand back for a colour.
   *
   * Chromium does not normalise everything to rgb(): `color-mix()` inside a gradient serialises as
   * `color(srgb 0.16 0.59 1 / 0.13)`, which is exactly what --glow computes to on this site. A
   * parser that only knows rgba() reads the whole page ground as unresolvable.
   *
   * And `color-mix(in oklch, …)` — which is how `data.css` paints the substitution matrix's heat
   * ramp — serialises as `oklch(0.669 0.181 251.8 / 0.7)`, in that space, not converted. Without
   * this the hottest cells on `/compare` resolved to nothing and **were never scored at all**:
   * measured off the painted pixel they are 4.53:1, the tightest text pair on the site, and the
   * acceptance check could not see it. That is the fourth blind spot of this shape found in this
   * tool, every one of them a layer or a value it could not read, and every one of them making the
   * report better than the truth.
   */
  function parseColor(raw) {
    if (!raw) return null;
    const s = String(raw).trim().toLowerCase();
    if (!s || s === "transparent" || s === "none" || s === "currentcolor") return null;
    let m = s.match(/^#([0-9a-f]{3,8})$/);
    if (m) {
      const h = m[1].length <= 4 ? m[1].split("").map((c) => c + c).join("") : m[1];
      return {
        r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
      };
    }
    m = s.match(/^rgba?\(([^)]+)\)$/);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean);
      const n = (t, scale) => (t.endsWith("%") ? (parseFloat(t) / 100) * scale : parseFloat(t));
      if (p.length < 3 || p.some((t) => Number.isNaN(parseFloat(t)))) return null;
      return { r: n(p[0], 255), g: n(p[1], 255), b: n(p[2], 255), a: p[3] === undefined ? 1 : clamp01(n(p[3], 1)) };
    }
    /*
     * OKLCH and OKLab, converted here rather than approximated. The matrix's ramp is authored in
     * oklch on purpose — a perceptual ramp is the right way to write one — so the tool has to
     * speak it. Straight out of the OKLab definition: polar to rectangular, the inverse LMS
     * matrix, cube, the linear-sRGB matrix, then the sRGB transfer function.
     */
    m = s.match(/^okl(ch|ab)\(([^)]+)\)$/);
    if (m) {
      const p = m[2].split(/[\s/]+/).filter(Boolean);
      if (p.length < 3) return null;
      const num = (t, scale = 1) => (t.endsWith("%") ? (parseFloat(t) / 100) * scale : parseFloat(t));
      const L = num(p[0], 1);
      let A, B;
      if (m[1] === "ch") {
        const C = num(p[1], 0.4);
        const H = (parseFloat(p[2]) || 0) * (Math.PI / 180);
        A = C * Math.cos(H);
        B = C * Math.sin(H);
      } else {
        A = num(p[1], 0.4);
        B = num(p[2], 0.4);
      }
      if ([L, A, B].some((v) => Number.isNaN(v))) return null;
      const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
      const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
      const s_ = L - 0.0894841775 * A - 1.2914855480 * B;
      const [l3, m3, s3] = [l_ ** 3, m_ ** 3, s_ ** 3];
      const lin = [
        4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
        -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
        -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3,
      ];
      const enc = (c) => {
        const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
        return clamp01(v) * 255;
      };
      return {
        r: enc(lin[0]), g: enc(lin[1]), b: enc(lin[2]),
        a: p[3] === undefined ? 1 : clamp01(num(p[3], 1)),
      };
    }
    /*
     * CIE `lab()` and `lch()`, which are on this site for a reason nobody chose: Chromium
     * SERIALIZES an oklch custom property as lab() once it has been substituted through var().
     * `--surface-panel: var(--color-ink-100)` — authored `oklch(0.2060 0.0055 258)` — computes to
     * `lab(7.88005 -0.317968 -2.0258)`, and `background-color: var(--surface-panel)` computes to
     * the same string. Without this branch every surface in the new token system parses as null,
     * which does not fail: the layer is skipped as if it were transparent and the ground resolves
     * to whatever is behind it. That is the fifth blind spot of exactly this shape in this file,
     * and like the other four it made the report better than the truth — a panel read as the page.
     * D50 white point, per CSS Color 4, then Bradford-adapted to linear sRGB.
     */
    m = s.match(/^l(ab|ch)\(([^)]+)\)$/);
    if (m) {
      const p = m[2].split(/[\s/]+/).filter(Boolean);
      if (p.length < 3) return null;
      const num = (t, scale) => (t.endsWith("%") ? (parseFloat(t) / 100) * scale : parseFloat(t));
      const L = num(p[0], 100);
      let A, B;
      if (m[1] === "ch") {
        const C = num(p[1], 150);
        const H = (parseFloat(p[2]) || 0) * (Math.PI / 180);
        A = C * Math.cos(H);
        B = C * Math.sin(H);
      } else {
        A = num(p[1], 125);
        B = num(p[2], 125);
      }
      if ([L, A, B].some((v) => Number.isNaN(v))) return null;
      const k = 24389 / 27, eps = 216 / 24389;
      const fy = (L + 16) / 116, fx = fy + A / 500, fz = fy - B / 200;
      const x3 = fx ** 3, z3 = fz ** 3;
      const X = (x3 > eps ? x3 : (116 * fx - 16) / k) * (0.3457 / 0.3585);
      const Y = L > k * eps ? ((L + 16) / 116) ** 3 : L / k;
      const Z = (z3 > eps ? z3 : (116 * fz - 16) / k) * ((1 - 0.3457 - 0.3585) / 0.3585);
      const lin = [
        3.1341359569958707 * X - 1.6173863321612538 * Y - 0.4906619460083532 * Z,
        -0.978795502912089 * X + 1.916254567259524 * Y + 0.03344273116131949 * Z,
        0.07195537988411677 * X - 0.2289768264158322 * Y + 1.405386058324125 * Z,
      ];
      const enc = (c) => {
        const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
        return clamp01(v) * 255;
      };
      return {
        r: enc(lin[0]), g: enc(lin[1]), b: enc(lin[2]),
        a: p[3] === undefined ? 1 : clamp01(num(p[3], 1)),
      };
    }
    m = s.match(/^color\(srgb\s+([^)]+)\)$/);
    if (m) {
      const p = m[1].split(/[\s/]+/).filter(Boolean);
      const n = (t) => (t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t));
      if (p.length < 3) return null;
      return {
        r: clamp01(n(p[0])) * 255, g: clamp01(n(p[1])) * 255, b: clamp01(n(p[2])) * 255,
        a: p[3] === undefined ? 1 : clamp01(n(p[3])),
      };
    }
    return null;
  }

  /** Porter-Duff source-over. The only compositing operator CSS backgrounds use. */
  function over(src, dst) {
    if (!src || !(src.a > 0)) return dst;
    const sa = src.a, da = dst.a === undefined ? 1 : dst.a;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return { r: 0, g: 0, b: 0, a: 0 };
    const c = (s, d) => (s * sa + d * da * (1 - sa)) / oa;
    return { r: c(src.r, dst.r), g: c(src.g, dst.g), b: c(src.b, dst.b), a: oa };
  }

  function lum(c) {
    const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(a, b) {
    const x = lum(a), y = lum(b);
    return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05));
  }
  function hex(c) {
    const h = (v) => Math.round(clamp01(v / 255) * 255).toString(16).padStart(2, "0");
    return "#" + h(c.r) + h(c.g) + h(c.b) + (c.a !== undefined && c.a < 0.999 ? h(c.a * 255) : "");
  }

  /** Split a comma list that may contain functions: `rgb(1, 2, 3), url(a,b)` is two items. */
  function splitTop(s) {
    const out = [];
    let depth = 0, cur = "";
    for (const ch of String(s)) {
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  const COLOR_TOKEN = /(rgba?\([^)]*\)|color\(srgb[^)]*\)|#[0-9a-f]{3,8})/gi;

  /**
   * What one background-image layer paints.
   *
   * `flat` is the case this whole tool was written for: Linear expresses a surface as a gradient
   * whose stops are all the same colour, precisely so it composites over whatever is behind it
   * instead of replacing it. That is a solid fill and is composited exactly. A gradient with
   * different stops is composited at whichever stop gives the worst reading — a glyph on a hatch
   * meets the dark stop somewhere.
   */
  function layerInfo(layer) {
    if (!layer || layer === "none") return null;
    if (!/gradient\(/i.test(layer)) return { kind: "image", flat: false, stops: [] };
    const stops = (layer.match(COLOR_TOKEN) || []).map(parseColor).filter(Boolean);
    if (!stops.length) return { kind: "image", flat: false, stops: [] };
    const first = stops[0];
    const same = (c) => Math.abs(c.r - first.r) < 0.6 && Math.abs(c.g - first.g) < 0.6 &&
      Math.abs(c.b - first.b) < 0.6 && Math.abs(c.a - first.a) < 0.004;
    return { kind: "gradient", flat: stops.every(same), stops };
  }

  /**
   * Does background layer `i` of `el` actually paint where this text is?
   *
   * `body` carries --glow at `100% 640px / 50% 0 / no-repeat`: it paints the top 640px of a 4000px
   * document and nothing below. Compositing it under every word on the page would put a blue tint
   * beneath text that is sitting on plain --bg, and for a non-flat gradient that tint is taken at
   * its worst stop — an invented failure on most of the site.
   */
  function layerCovers(el, cs, i, rect) {
    const nth = (prop) => { const p = splitTop(cs[prop] || ""); return p.length ? p[i % p.length] : ""; };
    const repeat = (nth("backgroundRepeat") || "repeat").trim();
    const size = (nth("backgroundSize") || "auto").trim();
    const box = el.getBoundingClientRect();
    const n = (v) => parseFloat(v) || 0;
    const area = {
      x: box.left + n(cs.borderLeftWidth), y: box.top + n(cs.borderTopWidth),
      w: box.width - n(cs.borderLeftWidth) - n(cs.borderRightWidth),
      h: box.height - n(cs.borderTopWidth) - n(cs.borderBottomWidth),
    };
    if (/cover|contain/.test(size)) return true;
    const sp = size.split(/\s+/);
    const dim = (t, basis) => (!t || t === "auto" ? basis : t.endsWith("%") ? (parseFloat(t) / 100) * basis : parseFloat(t));
    const w = dim(sp[0], area.w), h = dim(sp[1], area.h);
    const KW = { left: "0%", top: "0%", center: "50%", right: "100%", bottom: "100%" };
    const pos = (nth("backgroundPosition") || "0% 0%").trim().split(/\s+/);
    const off = (t, basis, s) => {
      const v = KW[t] ?? t ?? "0%";
      return v.endsWith("%") ? (parseFloat(v) / 100) * (basis - s) : parseFloat(v) || 0;
    };
    const l = area.x + off(pos[0], area.w, w), t = area.y + off(pos[1], area.h, h);
    const boundedX = /no-repeat|repeat-y/.test(repeat), boundedY = /no-repeat|repeat-x/.test(repeat);
    if (boundedX && (rect.right <= l || rect.left >= l + w)) return false;
    if (boundedY && (rect.bottom <= t || rect.top >= t + h)) return false;
    return true;
  }

  const opacityCache = new WeakMap();
  /** Group opacity fades an element's own paint AND everything inside it, all the way to the root. */
  function cumulativeOpacity(el) {
    if (opacityCache.has(el)) return opacityCache.get(el);
    let o = 1;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const v = parseFloat(getComputedStyle(n).opacity);
      if (!Number.isNaN(v)) o *= v;
    }
    opacityCache.set(el, o);
    return o;
  }

  /** Keep only the lightest and the darkest candidate, so worst-case stops cannot combinatorially explode. */
  function extremes(list) {
    if (list.length < 3) return list;
    let lo = list[0], hi = list[0], loL = lum(lo), hiL = loL;
    for (const c of list) {
      const l = lum(c);
      if (l < loL) { lo = c; loL = l; }
      if (l > hiL) { hi = c; hiL = l; }
    }
    return [lo, hi];
  }

  /**
   * The ordered list of boxes painted under this text, bottom first.
   *
   * elementsFromPoint returns the real paint stack at a point, topmost first — which is the DOM
   * ancestor chain PLUS anything else painted there. That matters: `.funnel__bar` is an absolutely
   * positioned tint that a step's label crosses onto, and it is a sibling, not an ancestor, so a
   * DOM-chain walk would score that label against the page ground it is only half sitting on.
   * When the point is outside the viewport, or the text is behind `pointer-events: none`, the hit
   * test cannot answer and the ancestor chain is the fallback.
   */
  function paintStack(el, rect) {
    const p = rect.probe ?? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    /*
     * The probe point is used as it is or not at all. Clamping it back inside the viewport was the
     * first version, and on a 390px screen the wide data tables scroll horizontally: a cell whose
     * text starts near the right edge had its probe dragged to x = innerWidth - 1, which is the
     * NEXT column, and the reading was thrown away as "covered by a td". Outside the viewport the
     * hit test has nothing to say, and the DOM chain — which is the right answer for a table cell
     * anyway — is the fallback.
     */
    const inView = p.x >= 1 && p.x <= innerWidth - 1 && p.y >= 1 && p.y <= innerHeight - 1;
    if (inView) {
      const cx = p.x, cy = p.y;
      // The dev overlay floats a button over the corner of every page and ships to nobody; letting
      // it count as "covered" retires a real footer heading on every route.
      const stack = document.elementsFromPoint(cx, cy)
        .filter((n) => n.tagName !== "NEXTJS-PORTAL" && !(n.closest && n.closest("nextjs-portal")));
      const i = stack.indexOf(el);
      if (i > -1) {
        const top = stack[0];
        // Something drawn over the words is a different bug; it is not this tool's number.
        const covered = top !== el && !el.contains(top) && !top.contains(el);
        return { chain: stack.slice(i).reverse(), hit: true, covered, coveredBy: covered ? top : null };
      }
    }
    const chain = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    return { chain: chain.reverse(), hit: false, covered: false };
  }

  /** Composite the whole stack down to the canvas. */
  function groundUnder(el, rect) {
    const { chain, hit, covered, coveredBy } = paintStack(el, rect);
    // The canvas under <html>. Every layer above is composited onto it; if the stack never turns
    // opaque this assumption is load-bearing and the reading is marked approximate.
    let grounds = [{ r: 255, g: 255, b: 255, a: 1 }];
    let approx = false, unresolved = null;
    for (const node of chain) {
      const cs = getComputedStyle(node);
      const alpha = cumulativeOpacity(node);
      if (alpha <= 0) continue;
      const fade = (c) => (c ? { r: c.r, g: c.g, b: c.b, a: c.a * alpha } : null);
      if (/text/.test(cs.backgroundClip || "") || /text/.test(cs.webkitBackgroundClip || "")) {
        // The background is clipped to the glyphs: it is ink, not ground.
        unresolved = unresolved || `${tag(node)} paints its background into the text (background-clip: text)`;
        continue;
      }
      const base = fade(parseColor(cs.backgroundColor));
      const layers = splitTop(cs.backgroundImage || "none").filter((l) => l && l !== "none");
      let next = [];
      for (const g of grounds) {
        let cands = [over(base, g)];
        // CSS paints the FIRST background-image layer on top, so composite them back to front.
        for (let i = layers.length - 1; i >= 0; i--) {
          const info = layerInfo(layers[i]);
          if (!info) continue;
          if (!layerCovers(node, cs, i, rect)) continue;
          if (info.kind === "image") {
            unresolved = unresolved || `${tag(node)} has a background-image this tool cannot flatten`;
            continue;
          }
          if (info.flat) { cands = cands.map((c) => over(fade(info.stops[0]), c)); continue; }
          approx = true;
          const grown = [];
          for (const c of cands) for (const s of info.stops) grown.push(over(fade(s), c));
          cands = extremes(grown);
        }
        next.push(...cands);
      }
      grounds = extremes(next);

      /*
       * A `::before` or `::after` that paints — which nothing above can see either.
       *
       * `getComputedStyle(node)` returns the element's own background and says nothing about its
       * pseudo-elements, and a pseudo-element is not in the hit test at all. `docs/22` builds the
       * lit edge as an `::after`, and `chrome.css` now paints the page's light onto the masthead
       * as a `::before` — so the bar was being scored against flat `--bg` while it is visibly lit.
       * Optimistic again, which this file's own header calls worse than no tool. `tools/depth.mjs`
       * has carried a `pseudoOf()` for the same reason since it was written.
       *
       * Composited before the [data-part] layers below, because that is paint order: a
       * pseudo-element of the node sits above the node's own background and below its children.
       */
      for (const which of ["::before", "::after"]) {
        const qs = getComputedStyle(node, which);
        if (!qs || !qs.content || qs.content === "none" || qs.content === "normal") continue;
        if (qs.display === "none" || qs.visibility === "hidden") continue;
        /*
         * Only a pseudo-element positioned to FILL its element counts as ground.
         *
         * CSSOM gives a pseudo-element's computed style and no geometry — there is no
         * `getBoundingClientRect()` for a `::before` — so "does this paint under this particular
         * run of text" cannot be asked directly. It can be asked of the positioning: an absolutely
         * positioned layer with every inset resolved covers its element, and that is precisely the
         * shape every effect here takes (the lit rim is `inset: 0`; the masthead's light is a
         * negative inset over the whole bar).
         *
         * Without this the first version composited `.small__name::before` — the 0.5em coloured
         * dot BESIDE an assistant's name — as though it were the ground beneath it, and reported
         * "Copilot" as white-on-purple at 3.24:1. 275 failures, almost all of them that shape. A
         * check that cries wolf is one people learn to ignore, and this project has shipped three.
         */
        const fills = (qs.position === "absolute" || qs.position === "fixed") &&
          ["top", "right", "bottom", "left"].every((side) => qs[side] && qs[side] !== "auto");
        if (!fills) continue;
        /*
         * A mask is an alpha multiplier, and reading it is not optional.
         *
         * A masked layer can only ever paint at its mask's alpha. Composited WITHOUT the mask, the
         * masthead's light — an opaque `--mark` masked by `var(--glow)` — scored the wordmark as
         * white on full blue at 2.77:1, and 188 pairs failed on that one shape. The mask is what
         * makes that layer the faint wash it visibly is.
         *
         * The mask's gradient stops carry the alpha (`mask-mode` resolves to alpha for an image),
         * so the strongest this layer can paint is its own alpha times the mask's peak stop, and
         * the weakest is nothing at all where the mask is transparent. Both ends are kept below,
         * which is the honest range for a gradient this tool cannot sample by position. A mask it
         * cannot read at all does not get to reduce anything.
         */
        let maskPeak = 1;
        if (qs.maskImage && qs.maskImage !== "none") {
          approx = true;
          maskPeak = 0;
          for (const m of splitTop(qs.maskImage).filter((l) => l && l !== "none")) {
            const info = layerInfo(m);
            if (!info || info.kind === "image") { maskPeak = 1; break; }
            for (const st of info.stops) maskPeak = Math.max(maskPeak, st.a);
          }
        }
        if (maskPeak <= 0) continue;
        const qAlpha = alpha * (parseFloat(qs.opacity) || 0) * maskPeak;
        if (qAlpha <= 0) continue;
        const qFade = (c) => (c ? { r: c.r, g: c.g, b: c.b, a: c.a * qAlpha } : null);
        const qBase = qFade(parseColor(qs.backgroundColor));
        const qLayers = splitTop(qs.backgroundImage || "none").filter((l) => l && l !== "none");
        const qAfter = [];
        for (const g of grounds) {
          let cands = [over(qBase, g)];
          for (let i = qLayers.length - 1; i >= 0; i--) {
            const info = layerInfo(qLayers[i]);
            if (!info) continue;
            if (info.kind === "image") {
              unresolved = unresolved || `${tag(node)}${which} has a background-image this tool cannot flatten`;
              continue;
            }
            if (info.flat) { cands = cands.map((c) => over(qFade(info.stops[0]), c)); continue; }
            approx = true;
            const grown = [];
            for (const c of cands) for (const st of info.stops) grown.push(over(qFade(st), c));
            cands = extremes(grown);
          }
          qAfter.push(...cands);
        }
        // A mask means it may paint nothing here at all, so the unpainted ground stays a candidate.
        grounds = extremes(maskPeak < 1 ? [...grounds, ...qAfter] : qAfter);
      }

      /*
       * A `Surface`'s layers, which nothing above can see.
       *
       * `components/layout/Surface.tsx` paints nothing on its container by design — docs/22 says a
       * card is "a positioned container, a surface layer, a masked rim layer and the content", and
       * every one of those layers is a child with `pointer-events: none` so it cannot swallow a
       * click. `elementsFromPoint` skips exactly those, and the DOM-chain fallback only walks
       * ancestors, so neither path sees the fill.
       *
       * The consequence was not a missing reading, it was an **optimistic** one: with the fill
       * uncounted the ground resolved to the page rather than to the lighter surface on top of it,
       * and a pair that really measures 4.81:1 was scored 5.32:1. A tool that reports a figure
       * better than the truth is worse than no tool, and four pages adopted this primitive on the
       * strength of it. `tools/depth.mjs` grew the same blind spot and the same fix.
       *
       * Composited after the node's own background and in DOM order, which is paint order, and
       * only where the layer actually covers the probe point. `content` is skipped: it is the
       * words, not a ground.
       */
      for (const part of node.querySelectorAll(":scope > [data-part]")) {
        if (part.getAttribute("data-part") === "content") continue;
        const ps = getComputedStyle(part);
        if (ps.display === "none" || ps.visibility === "hidden") continue;
        const pAlpha = cumulativeOpacity(part);
        if (pAlpha <= 0) continue;
        const box = part.getBoundingClientRect();
        const pt = rect.probe ?? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        if (pt.x < box.left || pt.x > box.right || pt.y < box.top || pt.y > box.bottom) continue;
        const pFade = (c) => (c ? { r: c.r, g: c.g, b: c.b, a: c.a * pAlpha } : null);
        const pBase = pFade(parseColor(ps.backgroundColor));
        const pLayers = splitTop(ps.backgroundImage || "none").filter((l) => l && l !== "none");
        const after = [];
        for (const g of grounds) {
          let cands = [over(pBase, g)];
          for (let i = pLayers.length - 1; i >= 0; i--) {
            const info = layerInfo(pLayers[i]);
            if (!info) continue;
            /*
             * A rim is a masked border and a glow is a corner gradient: both are translucent
             * everywhere, so their worst stop is the honest reading and `extremes` keeps it.
             */
            if (info.kind === "image") {
              unresolved = unresolved || `${tag(part)} has a background-image this tool cannot flatten`;
              continue;
            }
            if (info.flat) { cands = cands.map((c) => over(pFade(info.stops[0]), c)); continue; }
            approx = true;
            const grown = [];
            for (const c of cands) for (const st of info.stops) grown.push(over(pFade(st), c));
            cands = extremes(grown);
          }
          after.push(...cands);
        }
        grounds = extremes(after);
      }
    }
    if (grounds.some((g) => g.a < 0.999)) approx = true;
    return { grounds, approx, unresolved, hit, covered, coveredBy };
  }

  function tag(el) {
    const cls = typeof el.className === "string" ? el.className
      : el.className && el.className.baseVal ? el.className.baseVal : "";
    const c = String(cls).trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".");
    return el.tagName.toLowerCase() + (c ? "." + c : "");
  }
  function label(el) {
    const parts = [];
    for (let n = el, i = 0; n && n.nodeType === 1 && i < 3; n = n.parentElement, i++) parts.unshift(tag(n));
    return parts.join(" > ");
  }

  function ownText(el) {
    let t = "";
    for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue;
    return t.replace(/\s+/g, " ").trim();
  }

  /**
   * The box the glyphs actually occupy, not the box of the element that holds them.
   *
   * `probe` is where the hit test is taken, and it is the centre of the FIRST line box rather than
   * the centre of the union. On a `<th>Label <strong>12</strong></th>` or a cell whose own text
   * wraps around a child, the union's centre lands inside the child or in the next cell along, and
   * the reading is then thrown away as "covered by something else" — four real runs per route
   * disappeared that way before this was split out.
   */
  function textRect(el) {
    let out = null, first = null;
    const add = (r) => {
      if (!r || (r.width < 0.5 && r.height < 0.5)) return;
      if (!first) first = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      out = out ? {
        left: Math.min(out.left, r.left), top: Math.min(out.top, r.top),
        right: Math.max(out.right, r.right), bottom: Math.max(out.bottom, r.bottom),
      } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    if (el.ownerSVGElement || el.tagName === "text") add(el.getBoundingClientRect());
    else {
      const range = document.createRange();
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
        range.setStart(n, 0);
        range.setEnd(n, n.nodeValue.length);
        for (const r of range.getClientRects()) add(r);
      }
    }
    if (!out) return null;
    return { left: out.left, top: out.top, right: out.right, bottom: out.bottom,
             width: out.right - out.left, height: out.bottom - out.top,
             probe: first ?? { x: (out.left + out.right) / 2, y: (out.top + out.bottom) / 2 } };
  }

  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TITLE", "HEAD", "META",
    "LINK", "OPTION", "BR", "HTML", "defs", "clipPath", "desc", "title", "linearGradient"]);

  function eligible(el) {
    if (SKIP_TAGS.has(el.tagName)) return false;
    // The Next dev overlay renders real DOM and ships to nobody. Flagging it cost this repo a day.
    if (el.tagName === "NEXTJS-PORTAL" || (el.closest && el.closest("nextjs-portal"))) return false;
    // Clipped to 1px for screen readers: nothing is painted, so nothing can have contrast.
    if (el.closest && el.closest(".visually-hidden")) return false;
    // WCAG 1.4.3 exempts text in an inactive component.
    if (el.closest && el.closest("[disabled], [aria-disabled='true'], fieldset[disabled]")) return false;
    if (!el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })) return false;
    return true;
  }

  /** Score one ink against one ground. `size`/`weight` decide which floor applies. */
  function score(fgRaw, el, rect, ground, meta) {
    const cs = meta.cs;
    let fg = parseColor(fgRaw);
    if (!fg) return null;
    const alpha = cumulativeOpacity(el);
    fg = { r: fg.r, g: fg.g, b: fg.b, a: fg.a * alpha };
    if (fg.a <= 0.02) return null;                 // invisible ink: a gradient-clipped or hidden glyph
    const px = parseFloat(meta.fontSize ?? cs.fontSize) || 16;
    const weight = parseInt(meta.fontWeight ?? cs.fontWeight, 10) || 400;
    const large = px >= 24 || (px >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;
    let worst = null;
    for (const g of ground.grounds) {
      const painted = over(fg, g);
      const r = contrast(painted, g);
      if (!worst || r < worst.ratio) worst = { ratio: r, bg: g, ink: painted };
    }
    return {
      sel: label(el) + (meta.part ? "::" + meta.part : ""),
      text: (meta.text || "").slice(0, 34),
      fg: hex(worst.ink), bg: hex(worst.bg), raw: hex(fg),
      ratio: Math.round(worst.ratio * 100) / 100,
      need, px: Math.round(px * 10) / 10, weight,
      approx: ground.approx, hitTested: ground.hit,
      pass: worst.ratio >= need - 0.005,
    };
  }

  function measure(el, phase) {
    const rect = textRect(el);
    if (!rect || rect.width < 1 || rect.height < 1) return [];
    const cs = getComputedStyle(el);
    const ground = groundUnder(el, rect);
    const out = [];
    if (ground.covered) {
      if (!NS.coveredSet.has(el)) {
        NS.coveredSet.add(el);
        NS.stats.covered++;
        NS.stats.coveredWhat.push(`${label(el)} — under ${tag(ground.coveredBy)}`);
      }
      return [];
    }
    if (ground.unresolved) { NS.stats.unresolved.push(`${label(el)} — ${ground.unresolved}`); return []; }
    const ink = el.ownerSVGElement && cs.fill && cs.fill !== "none" && !/currentcolor/i.test(cs.fill)
      ? cs.fill
      : (cs.webkitTextFillColor && cs.webkitTextFillColor !== "currentcolor" ? cs.webkitTextFillColor : cs.color);
    const body = score(ink, el, rect, ground, { cs, text: ownText(el) });
    if (body) out.push({ ...body, phase });
    else if (parseColor(ink) === null) NS.stats.unparsed.push(`${label(el)} — color: ${ink}`);

    /*
     * ::before / ::after content is painted text with its own colour — an arrow in a delta chip, a
     * quote mark, a "→" on a link. It is exactly as readable or unreadable as anything else and
     * nothing else on this site looks at it. Its ground is the element's, plus whatever the pseudo
     * paints for itself.
     */
    for (const part of ["before", "after"]) {
      const ps = getComputedStyle(el, "::" + part);
      const content = ps.content;
      if (!content || content === "none" || content === "normal") continue;
      const m = content.match(/^["'](.*)["']$/s);
      if (!m || !m[1].trim()) continue;
      const own = parseColor(ps.backgroundColor);
      const g2 = own
        ? { ...ground, grounds: ground.grounds.map((g) => over({ ...own, a: own.a * cumulativeOpacity(el) }, g)) }
        : ground;
      const r = score(ps.color, el, rect, g2, { cs: ps, text: m[1], part, fontSize: ps.fontSize, fontWeight: ps.fontWeight });
      if (r) out.push({ ...r, phase });
    }

    // A placeholder is text a user reads before they type. It fails more often than anything else
    // on a page, because it is the one string designers reach for the quietest token for.
    if ((el.tagName === "INPUT" || el.tagName === "TEXTAREA") && el.placeholder) {
      const ps = getComputedStyle(el, "::placeholder");
      const r = score(ps.color || cs.color, el, el.getBoundingClientRect(), ground,
        { cs, text: el.placeholder, part: "placeholder", fontSize: ps.fontSize || cs.fontSize, fontWeight: ps.fontWeight || cs.fontWeight });
      if (r) out.push({ ...r, phase });
    }
    return out;
  }

  NS.reset = function () {
    NS.seen = new WeakSet();
    NS.coveredSet = new WeakSet();
    NS.rest = new WeakMap();
    NS.keepAll = NS.keepAll || false;   // --worst: return passing pairs too, so a clean run is inspectable
    NS.stats = { measured: 0, covered: 0, coveredWhat: [], unresolved: [], unparsed: [], hovered: 0 };
  };
  NS.reset();

  /** Measure everything currently on screen that has not been measured yet. */
  NS.scanViewport = function () {
    const out = [];
    for (const el of document.querySelectorAll("*")) {
      if (NS.seen.has(el)) continue;
      if (!ownText(el) && !(el.tagName === "INPUT" && el.placeholder)) continue;
      if (!eligible(el)) continue;
      const r = textRect(el) || el.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > innerHeight) continue;   // off screen: the hit test cannot answer
      const rows = measure(el, "rest");
      /*
       * Covered now is not covered forever. The sticky masthead sits over the top 60px of the
       * viewport, so a heading measured at the moment the sweep scrolled past it reads as hidden;
       * marking it `seen` there would retire it before any sweep ever saw it in the open. Leave it
       * unseen and a later scroll position picks it up — and if one does, take the covered count
       * back, because the honest number is how many runs were never measurable at all.
       */
      if (NS.coveredSet.has(el)) {
        if (!rows.length) continue;
        NS.stats.covered--;
      }
      NS.seen.add(el);
      if (rows.length) NS.rest.set(el, rows);
      NS.stats.measured += rows.length;
      for (const row of rows) if (!row.pass || NS.keepAll) out.push(row);
    }
    return out;
  };

  /* --- hover ---------------------------------------------------------------------------------- */
  function signature(el) {
    const surface = el.closest("[data-surface]");
    return [tag(el), el.getAttribute("role") || "", surface ? surface.getAttribute("data-surface") : "",
      el.closest("thead") ? "th" : el.closest("table") ? "td" : ""].join("|");
  }

  /**
   * One of each KIND of hoverable thing, not all of them.
   *
   * Hovering is the expensive pass — it needs a real pointer move and a settle for the transition —
   * and 400 table rows that share one class share one answer. What matters is that every distinct
   * (tag, role, surface) combination gets hovered once on every route.
   */
  NS.pickHoverTargets = function (cap) {
    const SEL = "a[href], button, [role='button'], [role='tab'], summary, label, tr, td, th, li," +
      "[class*='chip'], [class*='pill'], [class*='tag'], [class*='card'], [class*='row'], [class*='item']";
    const seen = new Set();
    NS.targets = [];
    for (const el of document.querySelectorAll(SEL)) {
      if (!eligible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) continue;
      if (!(el.textContent || "").trim()) continue;
      const sig = signature(el);
      if (seen.has(sig)) continue;
      seen.add(sig);
      NS.targets.push(el);
      if (NS.targets.length >= cap) break;
    }
    return NS.targets.length;
  };

  NS.aim = function (i) {
    const el = NS.targets[i];
    if (!el) return null;
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6) return null;
    // Aim near the top-left of the box rather than its centre: the centre of a wide row can be an
    // empty cell that belongs to a nested control with its own hover.
    return { x: Math.min(innerWidth - 2, r.left + Math.min(r.width / 2, 24)),
             y: Math.min(innerHeight - 2, r.top + r.height / 2) };
  };

  /**
   * React components swap colours from onMouseEnter, and those handlers do not fire from a pointer
   * move the way CSS :hover does — the browser's hit test sets :hover, the event listeners need the
   * events. Both paths are exercised, in that order, because either one alone misses half the site.
   */
  NS.synth = function (i) {
    const el = NS.targets[i];
    if (!el) return;
    const r = el.getBoundingClientRect();
    const init = { bubbles: true, cancelable: true, clientX: r.left + 4, clientY: r.top + r.height / 2 };
    for (const type of ["pointerover", "pointerenter", "mouseover", "mouseenter", "mousemove"]) {
      const E = type.startsWith("pointer") ? PointerEvent : MouseEvent;
      el.dispatchEvent(new E(type, type.endsWith("enter") ? { ...init, bubbles: false } : init));
    }
  };

  /**
   * Re-measure the hovered subtree and report only what hover CHANGED.
   *
   * A pair that already fails at rest is the resting pass's finding; repeating it under "hover"
   * would triple the size of the report and bury the one thing this pass exists to catch — a pair
   * that is fine until the pointer lands on it.
   */
  NS.hoverMeasure = function (i) {
    const root = NS.targets[i];
    if (!root) return [];
    NS.stats.hovered++;
    const out = [];
    const nodes = [root, ...root.querySelectorAll("*")];
    for (const el of nodes) {
      if (!ownText(el) && !(el.tagName === "INPUT" && el.placeholder)) continue;
      if (!eligible(el)) continue;
      for (const row of measure(el, "hover")) {
        if (row.pass && !NS.keepAll) continue;
        const before = (NS.rest.get(el) || []).find((b) => b.sel === row.sel);
        if (before && before.fg === row.fg && before.bg === row.bg) continue;
        out.push(row);
      }
    }
    return out;
  };

  // Exposed for --self-test, which has to be able to score a node it just injected.
  NS.measureNode = function (el) { return measure(el, "rest"); };

  /* --- exposed for --series (§10.3a) ----------------------------------------------------------
   * A series mark is a dot, a 1.5px stroke or a legend swatch: it carries no text, so the text
   * sweep above never reaches it, and its contrast against the ground is a different question
   * from a glyph's. These three helpers let the series check ask that question with the same
   * compositor this file already trusts, instead of a second arithmetic.
   * ------------------------------------------------------------------------------------------ */

  /** Custom properties off <html>, each resolved to a flat hex through the parser above. */
  NS.tokens = function (names) {
    const cs = getComputedStyle(document.documentElement);
    const out = {};
    for (const n of names) {
      const raw = cs.getPropertyValue(n).trim();
      const c = raw ? parseColor(raw) : null;
      // The floats matter: a near-achromatic series (perplexity is C 0.023) has its hue moved by
      // more than a degree by 8-bit quantization alone, and a 40-degree rule cannot afford that.
      out[n] = { raw, hex: c ? hex(c) : null, rgb: c ? { r: c.r, g: c.g, b: c.b } : null,
                 alpha: c ? c.a : null };
    }
    return out;
  };

  /**
   * What Chromium computes for `color: var(--x)`.
   *
   * A token's own text and the value on a painted element serialize differently — `#40c8e0`
   * against `rgb(64, 200, 224)` — so a live mark cannot be matched against the token string. Asking
   * the engine to resolve the same var() gives the normalized form both sides can be compared in.
   */
  NS.resolved = function (names) {
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;left:-9999px;top:0;width:1px;height:1px";
    document.body.appendChild(probe);
    const out = {};
    for (const n of names) {
      probe.style.color = "";
      probe.style.color = `var(${n})`;
      const v = getComputedStyle(probe).color;
      out[n] = v ? v.replace(/\s+/g, "") : "";
    }
    probe.remove();
    return out;
  };

  /**
   * The composited ground BEHIND an element, not under its own paint.
   *
   * groundUnder() composites the element's own background too, which is right for a glyph and
   * wrong for a swatch: a dot filled with `--pf-gemini` would be measured against itself and
   * report 1.00:1. So the stack is resolved from the PARENT at the child's own probe point, which
   * keeps every foreign box painted beneath the mark (a bar, a tint) and drops only the mark.
   */
  function groundBehind(el) {
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return null;
    const host = el.parentElement ?? el;
    return groundUnder(host, {
      left: r.left, top: r.top, right: r.right, bottom: r.bottom,
      width: r.width, height: r.height,
      probe: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    });
  }

  /**
   * Every visible element painting one of `wanted`'s colours, with the ground behind it.
   *
   * `wanted` maps a platform id to the normalized colour string NS.resolved returned, so the match
   * is an equality on what the engine computed rather than a guess about serialization. Capped per
   * platform: 400 index rows share one dot and one answer.
   */
  NS.seriesMarks = function (wanted, cap) {
    const byColour = new Map();
    for (const [id, value] of Object.entries(wanted)) if (value) byColour.set(value, id);
    const PROPS = ["color", "fill", "stroke", "backgroundColor", "borderTopColor",
      "borderRightColor", "borderBottomColor", "borderLeftColor", "outlineColor"];
    const seen = new Set();
    const per = new Map();
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.tagName === "NEXTJS-PORTAL" || (el.closest && el.closest("nextjs-portal"))) continue;
      if (!eligible(el)) continue;
      const cs = getComputedStyle(el);
      for (const prop of PROPS) {
        const v = String(cs[prop] ?? "").replace(/\s+/g, "");
        const id = byColour.get(v);
        if (!id) continue;
        // `color` on a wrapper is inherited, not painted: only score it where glyphs are drawn.
        if (prop === "color" && !ownText(el)) continue;
        const r = el.getBoundingClientRect();
        if (!(r.width >= 1 && r.height >= 1)) continue;
        const key = `${id}|${prop}|${label(el)}`;
        if (seen.has(key)) continue;
        const n = per.get(id) ?? 0;
        if (n >= cap) continue;
        const ground = groundBehind(el);
        if (!ground) continue;
        seen.add(key);
        per.set(id, n + 1);
        out.push({
          platform: id, prop, sel: label(el),
          w: Math.round(r.width), h: Math.round(r.height),
          grounds: ground.grounds.map(hex), approx: ground.approx,
          covered: !!ground.covered, hit: ground.hit,
        });
      }
    }
    return out;
  };
}

/* ============================================================================================== */

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
];

/**
 * Settle the animation timeline, rather than waiting on a stopwatch.
 *
 * A colour read while a transition is still running is a colour that never ships. Measured on this
 * site: hovering a header trigger and reading 90ms later gave `#8b8b90` for a label whose settled
 * value is `#8e8e93` — the panel was still fading in, so the ink was composited at partial opacity
 * and the ratio came out 0.2 low.
 *
 * Waiting it out was the first version and it was both slower and less certain: `/dashboard`
 * staggers dozens of `bar-fill` animations, and an animation still inside its delay reports
 * `running`, so every sweep spent its whole budget. finish() jumps each one to its end state —
 * which is the state that ships — and costs nothing. Anything that cannot be finished (an
 * infinite loop) throws and is left alone; anything driven outside WAAPI is covered by the short
 * residual wait.
 */
async function settle(page, cap = 400) {
  await page.evaluate(async (cap) => {
    const running = () => document.getAnimations().filter((a) => a.playState === "running");
    for (const a of running()) { try { a.finish(); } catch { /* infinite: it has no end state */ } }
    const end = Date.now() + cap;
    while (Date.now() < end) {
      if (!running().length) return;
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));
    }
  }, cap);
}

/** Walk the page the way a reader does, so every scroll-triggered reveal gets its chance, and
 *  measure each screenful while it is on screen — the hit test only answers inside the viewport. */
async function scanRoute(page) {
  const found = [];
  const sweep = async () => {
    await page.waitForTimeout(80);
    await settle(page);
    found.push(...await page.evaluate(() => window.__cx.scanViewport()));
  };
  await sweep();
  const height = await page.evaluate(() => document.body.scrollHeight);
  const step = await page.evaluate(() => Math.round(window.innerHeight * 0.8));
  for (let y = step; y < height + step; y += step) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await sweep();
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await sweep();
  return found;
}

async function hoverRoute(page, cap) {
  const n = await page.evaluate((cap) => window.__cx.pickHoverTargets(cap), cap);
  const found = [];
  for (let i = 0; i < n; i++) {
    const at = await page.evaluate((i) => window.__cx.aim(i), i);
    if (!at) continue;
    await page.mouse.move(at.x, at.y);
    await page.evaluate((i) => window.__cx.synth(i), i);
    await page.waitForTimeout(40);
    await settle(page, 250);                 // let the hover transition land before reading it
    found.push(...await page.evaluate((i) => window.__cx.hoverMeasure(i), i));
  }
  await page.mouse.move(2, 2);
  return found;
}

function group(rows) {
  const groups = new Map();
  for (const r of rows) {
    const key = [r.route, r.vp, r.phase, r.sel, r.fg, r.bg, r.px].join("|");
    const g = groups.get(key) ?? { ...r, n: 0, texts: [] };
    g.n++;
    if (g.texts.length < 2 && r.text && !g.texts.includes(r.text)) g.texts.push(r.text);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => a.ratio - b.ratio);
}

function line(g, verdict) {
  const more = g.n > 1 ? ` and ${g.n - 1} more` : "";
  const why = g.approx ? " ~worst stop of a gradient" : "";
  console.log(`  ${verdict}  ${g.route} ${g.vp} ${g.phase}  ${g.sel}`);
  console.log(`          ${g.fg} on ${g.bg} is ${g.ratio.toFixed(2)}:1 (floor ${g.need}, ` +
    `${g.px}px/${g.weight})${why} — ${g.texts.map((t) => `"${t}"`).join(", ") || "(no text)"}${more}`);
}

function fmt(rows, total, stats, viewports) {
  const out = group(rows.filter((r) => r.pass === false));
  for (const g of out) line(g, "FAIL");
  if (WORST > 0) {
    const clean = group(rows.filter((r) => r.pass !== false)).slice(0, WORST);
    if (clean.length) console.log(`\n  the ${clean.length} tightest pairs that still pass:`);
    for (const g of clean) line(g, "ok  ");
  }
  const vp = viewports.map((v) => v.name).join(" + ");
  if (!out.length) {
    console.log(`\n  no contrast failures — ${total} text runs scored at ${vp}px, ` +
      `${stats.hovered} hover states re-measured`);
  } else {
    const n = rows.filter((r) => r.pass === false).length;
    console.log(`\n  ${out.length} distinct failing pair(s) across ${n} element(s) ` +
      `— ${total} text runs scored at ${vp}px`);
  }
  if (stats.covered) {
    console.log(`  (${stats.covered} run(s) skipped: something else is painted over them)`);
    if (VERBOSE) for (const c of [...new Set(stats.coveredList)].slice(0, 20)) console.log(`      ${c}`);
  }
  if (stats.unresolvedList.length) {
    console.log(`  (${stats.unresolvedList.length} run(s) sit on a ground this tool will not guess at)`);
    if (VERBOSE) for (const u of [...new Set(stats.unresolvedList)].slice(0, 20)) console.log(`      ${u}`);
  }
  if (stats.unparsedList.length && VERBOSE)
    for (const u of [...new Set(stats.unparsedList)].slice(0, 10)) console.log(`      unparsed ${u}`);
}

/* --- the acceptance check ---------------------------------------------------------------------
 *
 * "It ran" is not evidence. This injects four pairs into a real page whose verdicts are known in
 * advance and asserts the detector returns exactly those verdicts:
 *
 *   1  #767676 on #1d1d1f at 14px  — 3.70:1, must FAIL
 *   2  #f5f5f7 on #1d1d1f at 14px  — 15.4:1, must PASS   (a detector that flags everything is useless)
 *   3  #767676 on #1d1d1f at 24px  — 3.70:1, must PASS   (the large-text exemption, 3:1)
 *   4  #8e8e93 over a flat white gradient over #08090a   — must FAIL at about 1.4:1
 *      This is the whole point of the tool. Read the background-COLOUR only and that pair is
 *      #8e8e93 on the page ground: 6.11:1, the number tokens.css records, comfortably clean. The
 *      45% white overlay is a background-IMAGE, and with it composited the truth is 1.4:1. The
 *      assertion is that the tool reports the second number, so a regression that stops reading
 *      background-image cannot pass this check.
 *   5  a link that only fails while hovered — must be absent from the resting pass and present in
 *      the hover pass. A synthetic pointerover does not set :hover; only a real pointer move does,
 *      so this fails if the hover pass is ever rewritten to dispatch events alone.
 *
 * And one more, which is not a verdict but a measurement: the composited ground for pair 4 is
 * compared against the pixel Chromium actually painted, read out of a screenshot. If the
 * compositor's arithmetic is wrong, every ratio above is wrong with it.
 */
const FIXTURE = `
  <div id="cx-fix" style="position:fixed;left:0;top:0;width:520px;z-index:2147480000;
       background-color:#1d1d1f;padding:16px;font-family:system-ui;line-height:1.6">
    <div id="cx-fail" style="color:#767676;font-size:14px;font-weight:400">FAILING SAMPLE</div>
    <div id="cx-pass" style="color:#f5f5f7;font-size:14px;font-weight:400">PASSING SAMPLE</div>
    <div id="cx-large" style="color:#767676;font-size:24px;font-weight:400">LARGE SAMPLE</div>
    <div id="cx-ground" style="background-color:#08090a;padding:10px">
      <div id="cx-veil" style="background-image:linear-gradient(rgba(255,255,255,0.45),rgba(255,255,255,0.45));
           padding:10px;height:60px">
        <div id="cx-veiled" style="color:#8e8e93;font-size:14px;font-weight:400">VEILED SAMPLE</div>
      </div>
    </div>
    <a id="cx-hover" href="#cx-fix">HOVER SAMPLE</a>
  </div>
  <!-- Both states come from a stylesheet, not from a style attribute: an inline colour outranks
       every selector that is not !important, so an inline resting colour would make :hover a
       no-op and the hover assertion would fail for a reason that has nothing to do with hover. -->
  <style>
    #cx-hover { color:#f5f5f7; font-size:14px; font-weight:400 }
    #cx-hover:hover { color:#767676 }
  </style>`;

/** Decode the first pixel of a PNG. Enough to read one flat patch out of a screenshot. */
function firstPixel(buf) {
  let off = 8, w = 0, depth = 0, type = -1;
  const idat = [];
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const kind = buf.toString("ascii", off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (kind === "IHDR") { w = data.readUInt32BE(0); depth = data[8]; type = data[9]; }
    else if (kind === "IDAT") idat.push(data);
    else if (kind === "IEND") break;
    off += 12 + len;
  }
  const channels = type === 6 ? 4 : type === 2 ? 3 : type === 0 ? 1 : null;
  if (!channels || depth !== 8) throw new Error(`unexpected PNG (colour type ${type}, depth ${depth})`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * channels;
  const filter = raw[0];
  const row = Buffer.from(raw.subarray(1, 1 + stride));
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let i = 0; i < stride; i++) {
    const a = i >= channels ? row[i - channels] : 0;     // left; there is no row above row 0
    if (filter === 1) row[i] = (row[i] + a) & 255;
    else if (filter === 3) row[i] = (row[i] + (a >> 1)) & 255;
    else if (filter === 4) row[i] = (row[i] + paeth(a, 0, 0)) & 255;
    else if (filter === 2) row[i] = row[i] & 255;
  }
  return channels === 1 ? { r: row[0], g: row[0], b: row[0] } : { r: row[0], g: row[1], b: row[2] };
}

async function selfTest() {
  const browser = await chromium.launch();
  // deviceScaleFactor 1 so a screenshot clip in CSS pixels is one device pixel per CSS pixel.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.addInitScript(PROBE);
  const route = flags("--route")[0] ?? "/";
  await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  await page.evaluate((html) => {
    const host = document.createElement("div");
    host.innerHTML = html;
    while (host.firstChild) document.body.appendChild(host.firstChild);
  }, FIXTURE);
  await page.waitForTimeout(200);

  const asserts = [];
  const ok = (name, pass, detail) => { asserts.push({ name, pass, detail }); };

  const read = async (id) => page.evaluate((id) => {
    const el = document.getElementById(id);
    return el ? window.__cx.measureNode(el) : null;
  }, id);

  const fail = (await read("cx-fail"))?.[0];
  ok("a known-bad pair is caught (#767676 on #1d1d1f, 14px)",
    !!fail && fail.pass === false && Math.abs(fail.ratio - 3.7) < 0.05 && fail.bg === "#1d1d1f",
    fail ? `${fail.fg} on ${fail.bg} = ${fail.ratio}:1, pass=${fail.pass}` : "not measured");

  const pass = (await read("cx-pass"))?.[0];
  ok("a known-good pair is not caught (#f5f5f7 on #1d1d1f)",
    !!pass && pass.pass === true && pass.ratio > 14,
    pass ? `${pass.fg} on ${pass.bg} = ${pass.ratio}:1, pass=${pass.pass}` : "not measured");

  const large = (await read("cx-large"))?.[0];
  ok("the same bad pair at 24px is exempt at 3:1",
    !!large && large.pass === true && large.need === 3 && Math.abs(large.ratio - 3.7) < 0.05,
    large ? `${large.ratio}:1 against a floor of ${large.need}` : "not measured");

  const veiled = (await read("cx-veiled"))?.[0];
  ok("a flat background-IMAGE overlay is composited into the ground",
    !!veiled && veiled.pass === false && veiled.ratio < 2,
    veiled ? `${veiled.fg} on ${veiled.bg} = ${veiled.ratio}:1 ` +
      `(reading background-color only would give #8e8e93 on #08090a = 6.11:1 and call it clean)`
      : "not measured");

  // The arithmetic itself, against the pixels Chromium painted.
  const clip = await page.evaluate(() => {
    const r = document.getElementById("cx-veil").getBoundingClientRect();
    return { x: Math.round(r.left + 4), y: Math.round(r.bottom - 6), width: 2, height: 2 };
  });
  const shot = await page.screenshot({ clip });
  const painted = firstPixel(shot);
  const computed = veiled ? veiled.bg : "";
  const c = { r: parseInt(computed.slice(1, 3), 16), g: parseInt(computed.slice(3, 5), 16), b: parseInt(computed.slice(5, 7), 16) };
  const delta = Math.max(Math.abs(c.r - painted.r), Math.abs(c.g - painted.g), Math.abs(c.b - painted.b));
  ok("the composited ground matches the pixel the browser painted",
    Number.isFinite(delta) && delta <= 2,
    `computed ${computed}, painted rgb(${painted.r}, ${painted.g}, ${painted.b}), delta ${delta}`);

  // Hover: absent at rest, present under a real pointer.
  const restHover = (await read("cx-hover"))?.[0];
  const n = await page.evaluate(() => {
    window.__cx.reset();
    window.__cx.targets = [document.getElementById("cx-hover")];
    // Seed the resting record the hover pass diffs against, exactly as a route run does.
    window.__cx.rest.set(document.getElementById("cx-hover"),
      window.__cx.measureNode(document.getElementById("cx-hover")));
    return 1;
  });
  const at = await page.evaluate(() => window.__cx.aim(0));
  if (at) await page.mouse.move(at.x, at.y);
  await page.evaluate(() => window.__cx.synth(0));
  await page.waitForTimeout(150);
  const hovered = (await page.evaluate(() => window.__cx.hoverMeasure(0)))[0];
  ok("a pair that only fails under the pointer is caught by the hover pass",
    n === 1 && !!restHover && restHover.pass === true && !!hovered && hovered.pass === false && hovered.ratio < 4.5,
    `rest ${restHover ? restHover.ratio + ":1 pass=" + restHover.pass : "?"}, ` +
    `hover ${hovered ? hovered.fg + " on " + hovered.bg + " = " + hovered.ratio + ":1" : "nothing reported"}`);

  await browser.close();
  for (const a of asserts) console.log(`  ${a.pass ? "ok  " : "FAIL"}  ${a.name}\n          ${a.detail}`);
  const bad = asserts.filter((a) => !a.pass).length;
  console.log(bad
    ? `\n  ${bad}/${asserts.length} self-test assertion(s) failed — the tool is wrong, not the site`
    : `\n  self-test: ${asserts.length}/${asserts.length} — the detector separates the pairs it is given`);
  process.exit(bad ? 1 : 0);
}

if (SELF_TEST && !SERIES) await selfTest();

/* =================================================================================================
 * --series — THE PLATFORM-PALETTE RULE, RUN RATHER THAN ASSERTED  (§10.3a)
 *
 * The losing direction wrote the rule into a table and then violated it in the same table:
 * `ChatGPT L0.82/h195 vs Perplexity L0.88/h215` is ΔL 0.06 and Δh 20. The shipped palette had
 * Gemini and Perplexity 16° apart at ΔL 0.05, which is why five series on the hero read as one
 * undifferentiated blue-ish noise. A rule nobody runs is a paragraph. So:
 *
 *   ΔL  >= 0.10   between every pair          — LIGHTNESS does the separating, so the series still
 *   Δh  >= 40°    between every pair            separate in greyscale, at 3% area and under CVD
 *   Δh  >= 40°    from --accent                 (43° in this system)
 *   >= 3:1        against the ground the mark is actually painted on
 *
 * THREE PALETTES ARE CHECKED, AND THEY ARE NOT THE SAME CLAIM:
 *
 *   contract   the ten `--color-pf-*` values written in docs/DESIGN-SYSTEM.md §2.2. This is the binding
 *              text, parsed out of the spec file, so "0 violations against the new palette" is a
 *              measurement of the document rather than a promise about it.
 *   primitives what `app/globals.css` actually defines, read off the running DOM. Any drift from
 *              the contract is a hard failure: a typo in a token is invisible until it ships.
 *   served     what `--pf-*` resolves to — what a component painting `var(--pf-gemini)` gets.
 *
 * DURING THE MIGRATION THE THIRD ONE IS DELIBERATELY WRONG, AND THAT IS NOT THIS TOOL'S FAILURE.
 * §9 Wave 0 imports the eight legacy stylesheets LAST and unlayered, so `app/styles/tokens.css`
 * still wins `--pf-*` on purpose until T22 deletes it. While a legacy-only token is still defined
 * the served palette's violations are reported as PENDING and do not fail the run; the moment those
 * sheets are gone the same violations are hard failures, with no flag to set and nothing to
 * remember. A gate that had to be switched on by hand is a gate that stays off.
 * ============================================================================================== */
const PLATFORMS = ["perplexity", "claude", "chatgpt", "gemini", "copilot"];
const SERIES_RULE = { dL: 0.10, dh: 40, accentDh: 40, ratio: 3 };
/*
 * Tolerances, and why they exist rather than being tidied away: the palette is authored EXACTLY on
 * the threshold — 0.10 apart in L five times over, and exactly 40° apart three times
 * (copilot/gemini, gemini/perplexity, chatgpt/perplexity). A colour that makes a round trip through
 * sRGB — which is what the browser paints and therefore what is measured — moves by up to 0.2° of
 * hue and 0.0003 of L. Without a hair of tolerance this tool would fail the palette it was written
 * to bless, which is how a check gets deleted.
 */
const L_EPS = 0.002, H_EPS = 0.5;
const THEMES = [
  { name: "dark", suffix: "dk", accent: "--color-signal-400",
    /* §2.3: in the DARK edition the spec quotes and clears panel, so all four are plot grounds. */
    grounds: ["--surface-page", "--surface-band", "--surface-panel", "--surface-card"] },
  { name: "light", suffix: "lt", accent: "--color-signal-800",
    /* §2.3, verbatim: "in the light edition a plot ground is always --surface-page or
       --surface-band, never --surface-panel." Light perplexity is 2.95:1 on panel and 3.10:1 on
       band, so including panel here would fail the palette for a ground it is not allowed to use. */
    grounds: ["--surface-page", "--surface-band"] },
];
/** Tokens that exist only in app/styles/* — the migration's own end condition, read at runtime. */
const LEGACY_MARKERS = ["--fg-subtle", "--grey-142", "--bg-raised"];

/* Node-side colour maths. The page's parser (PROBE) hands back flat hex, so all that is needed
 * here is sRGB -> OKLCH for the ΔL/Δh rules, WCAG contrast, and oklch() parsing for the spec text. */
const srgbFrom = (hexStr) => ({
  r: parseInt(hexStr.slice(1, 3), 16), g: parseInt(hexStr.slice(3, 5), 16), b: parseInt(hexStr.slice(5, 7), 16),
});
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const hexOf = (c) => "#" + [c.r, c.g, c.b]
  .map((v) => Math.round(clamp255(v)).toString(16).padStart(2, "0")).join("");
const lin = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4));
function oklchOf(c) {
  const [R, G, B] = [lin(c.r), lin(c.g), lin(c.b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  let h = (Math.atan2(Bb, A) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C: Math.hypot(A, Bb), h };
}
function ratioOf(a, b) {
  const rel = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const x = rel(a), y = rel(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** oklch() -> sRGB floats, for the values written in docs/DESIGN-SYSTEM.md. PROBE's maths, in Node. */
function oklchToRgb(text) {
  const m = String(text).match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.-]+)/i);
  if (!m) return null;
  const num = (t, scale) => (t.endsWith("%") ? (parseFloat(t) / 100) * scale : parseFloat(t));
  const L = num(m[1], 1), C = num(m[2], 0.4), H = (parseFloat(m[3]) || 0) * (Math.PI / 180);
  const A = C * Math.cos(H), B = C * Math.sin(H);
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.2914855480 * B;
  const [l3, m3, s3] = [l_ ** 3, m_ ** 3, s_ ** 3];
  const chan = [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3,
  ].map((c) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
    return Math.min(1, Math.max(0, v)) * 255;
  });
  return { r: chan[0], g: chan[1], b: chan[2] };
}
const circle = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** The contract, parsed out of the spec file rather than copied into this one. */
function specPalette() {
  const text = readFileSync(join(ROOT, "docs/DESIGN-SYSTEM.md"), "utf8");
  const out = { dk: {}, lt: {}, accent: {} };
  for (const m of text.matchAll(/--color-pf-([a-z]+)-(dk|lt):\s*(oklch\([^)]*\))/g))
    if (PLATFORMS.includes(m[1])) out[m[2]][m[1]] = oklchToRgb(m[3]);
  for (const m of text.matchAll(/--color-signal-(400|800):\s*(oklch\([^)]*\))/g))
    out.accent[m[1] === "400" ? "dk" : "lt"] = oklchToRgb(m[2]);
  return out;
}

/**
 * The four rules, applied to one palette in one theme. `palette` is {id: hex}; `grounds` is
 * [{name, hex}]. Returns every violation with the number that produced it, because "fails" without
 * the figure is not something anyone can act on.
 */
function seriesRules(palette, accentRgb, grounds) {
  const ids = PLATFORMS.filter((p) => palette[p]);
  const ok = Object.fromEntries(ids.map((p) => [p, oklchOf(palette[p])]));
  const show = (p) => hexOf(palette[p]);
  const bad = [];
  const pairs = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const [a, b] = [ids[i], ids[j]];
      const dL = Math.abs(ok[a].L - ok[b].L);
      const dh = circle(ok[a].h, ok[b].h);
      pairs.push({ a, b, dL, dh });
      if (dL < SERIES_RULE.dL - L_EPS)
        bad.push(`${a}/${b}: ΔL ${dL.toFixed(3)} < ${SERIES_RULE.dL.toFixed(2)} — ` +
          `${show(a)} L${ok[a].L.toFixed(3)} against ${show(b)} L${ok[b].L.toFixed(3)}; ` +
          `lightness is what survives greyscale, 3% area and CVD`);
      if (dh < SERIES_RULE.dh - H_EPS)
        bad.push(`${a}/${b}: Δh ${dh.toFixed(1)}° < ${SERIES_RULE.dh}° — ` +
          `${show(a)} h${ok[a].h.toFixed(1)} against ${show(b)} h${ok[b].h.toFixed(1)}`);
    }
  }
  const accent = accentRgb ? oklchOf(accentRgb) : null;
  const accents = [];
  for (const p of ids) {
    if (!accent) continue;
    const dh = circle(ok[p].h, accent.h);
    accents.push({ p, dh });
    if (dh < SERIES_RULE.accentDh - H_EPS)
      bad.push(`${p}: Δh ${dh.toFixed(1)}° from --accent (${hexOf(accentRgb)} h${accent.h.toFixed(1)}) ` +
        `< ${SERIES_RULE.accentDh}° — the accent means "chosen", so a series that shares its hue ` +
        `says a platform was chosen`);
  }
  const rows = [];
  for (const p of ids) {
    const cells = grounds.map((g) => ({ ...g, ratio: g.rgb ? ratioOf(palette[p], g.rgb) : null }));
    rows.push({ p, ...ok[p], hex: show(p), cells });
    for (const c of cells)
      if (c.ratio !== null && c.ratio < SERIES_RULE.ratio - 0.005)
        bad.push(`${p}: ${c.ratio.toFixed(2)}:1 on ${c.name} (${c.hex}) < ${SERIES_RULE.ratio}:1 — ` +
          `a mark this close to its ground is not a mark`);
  }
  return { bad, rows, pairs, accents, accent };
}

function printPalette(theme, result) {
  const head = result.rows[0]?.cells.map((c) => c.name.replace("--surface-", "")) ?? [];
  console.log(`      ${"series".padEnd(12)} ${"L".padEnd(6)} ${"C".padEnd(6)} ${"h".padEnd(6)} hex      ` +
    head.map((h) => h.padStart(7)).join(""));
  for (const r of result.rows)
    console.log(`      ${r.p.padEnd(12)} ${r.L.toFixed(3).padEnd(6)} ${r.C.toFixed(3).padEnd(6)} ` +
      `${r.h.toFixed(1).padEnd(6)} ${r.hex}  ` +
      r.cells.map((c) => (c.ratio === null ? "     - " : c.ratio.toFixed(2).padStart(7))).join(""));
  const worstL = result.pairs.slice().sort((a, b) => a.dL - b.dL)[0];
  const worstH = result.pairs.slice().sort((a, b) => a.dh - b.dh)[0];
  const worstA = result.accents.slice().sort((a, b) => a.dh - b.dh)[0];
  const worstG = result.rows.flatMap((r) => r.cells.filter((c) => c.ratio !== null)
    .map((c) => ({ p: r.p, ...c }))).sort((a, b) => a.ratio - b.ratio)[0];
  if (worstL) console.log(`      tightest ΔL  ${worstL.dL.toFixed(3)} (${worstL.a}/${worstL.b}), ` +
    `tightest Δh ${worstH.dh.toFixed(1)}° (${worstH.a}/${worstH.b})` +
    (worstA ? `, nearest the accent ${worstA.dh.toFixed(1)}° (${worstA.p})` : ""));
  if (worstG) console.log(`      tightest against a plot ground  ${worstG.ratio.toFixed(2)}:1 ` +
    `(${worstG.p} on ${worstG.name})`);
  if (VERBOSE) for (const p of result.pairs.slice().sort((a, b) => a.dh - b.dh))
    console.log(`        ${p.a.padEnd(12)} ${p.b.padEnd(12)} ΔL ${p.dL.toFixed(3)}  Δh ${p.dh.toFixed(1)}°`);
}

/* --- the acceptance check for the four rules ---------------------------------------------------
 * Headless, instant, and not about this site: five palettes whose verdicts are known before the
 * tool runs, so a rule that stopped firing is caught here rather than by a report that says clean.
 * The first is the losing direction's own table — the pair it wrote down while claiming the rule.
 * The last one matters most: it pins the tolerance to a hair, because a tolerance wide enough to
 * swallow a real 39-degree violation is not a tolerance, it is a hole.
 * -------------------------------------------------------------------------------------------- */
function seriesSelfTest() {
  const spec = specPalette();
  const ground = (hexStr, name) => ({ name, hex: hexStr, rgb: srgbFrom(hexStr) });
  const DARK = [ground("#090a0c", "--surface-page")];
  const pal = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, oklchToRgb(v)]));

  const signal = seriesRules(
    pal({ chatgpt: "oklch(0.82 0.13 195)", perplexity: "oklch(0.88 0.06 215)" }),
    oklchToRgb("oklch(0.8650 0.195 150)"), DARK);
  const contract = seriesRules(spec.dk, spec.accent.dk, DARK);
  const onAccent = seriesRules(pal({ chatgpt: "oklch(0.76 0.13 160)" }),
    oklchToRgb("oklch(0.8650 0.195 150)"), DARK);
  const onGround = seriesRules(pal({ copilot: "oklch(0.30 0.10 313)" }),
    oklchToRgb("oklch(0.8650 0.195 150)"), DARK);
  // Both in sRGB gamut on purpose: an out-of-gamut fixture is clipped, and then it is testing the
  // clipping rather than the rule. These two land on h 193.00 and h 232.00 exactly — 39° apart.
  const nearMiss = seriesRules(
    pal({ chatgpt: "oklch(0.7600 0.1300 193)", gemini: "oklch(0.8600 0.0600 232)" }),
    oklchToRgb("oklch(0.8650 0.195 150)"), DARK);

  const hit = (res, re) => res.bad.some((b) => re.test(b));
  const checks = [
    ["the pair SIGNAL wrote down is caught on ΔL (0.06 < 0.10)", hit(signal, /ΔL 0\.0[56]\d* </)],
    ["the same pair is caught on Δh (20° < 40°)", hit(signal, /Δh 20\.\d° </)],
    ["a series sharing the accent's hue is caught", hit(onAccent, /from --accent/)],
    ["a series at 1.4:1 on its ground is caught", hit(onGround, /on --surface-page/)],
    ["a 39° pair is still caught — the 0.5° tolerance is a hair, not a hole",
      hit(nearMiss, /Δh 39\.0° </) && nearMiss.bad.length === 1],
    [`the §2.2 contract palette has 0 violations (${contract.bad.length})`, contract.bad.length === 0],
    ["the contract's own numbers are reproduced: perplexity is 17.70:1 on the page ground",
      Math.abs((contract.rows.find((r) => r.p === "perplexity")?.cells[0].ratio ?? 0) - 17.70) < 0.02],
  ];
  for (const [what, ok] of checks) console.log(`  ${ok ? "ok  " : "FAIL"}  ${what}`);
  const failed = checks.filter(([, ok]) => !ok).length;
  console.log(failed
    ? `\n  ${failed} of ${checks.length} series self-test assertion(s) failed — the rules are wrong`
    : `\n  series self-test: ${checks.length}/${checks.length} — each of the four rules fires on a ` +
      `palette built to break it, and none fires on the contract`);
  process.exit(failed ? 1 : 0);
}

async function seriesCheck() {
  if (SELF_TEST) seriesSelfTest();
  const spec = specPalette();
  const specCount = Object.keys(spec.dk).length + Object.keys(spec.lt).length;
  if (specCount !== 10 || !spec.accent.dk || !spec.accent.lt) {
    console.log(`  FAIL  docs/DESIGN-SYSTEM.md §2.2 gave ${specCount}/10 --color-pf-* values and ` +
      `${Object.keys(spec.accent).length}/2 accents — the contract this check enforces is the ` +
      `spec text, so it cannot run without it`);
    process.exit(1);
  }

  const routes = flags("--route").length ? flags("--route") : ["/", "/index"];
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: VIEWPORTS[0].width, height: VIEWPORTS[0].height } });

  const hard = [], pending = [];
  let legacy = null;
  const marksChecked = { n: 0, skipped: 0 };

  for (const theme of THEMES) {
    const tokenNames = [
      ...PLATFORMS.map((p) => `--color-pf-${p}-${theme.suffix}`),
      ...PLATFORMS.map((p) => `--pf-${p}`),
      theme.accent, "--accent", ...theme.grounds, ...LEGACY_MARKERS,
    ];
    const page = await ctx.newPage();
    await page.addInitScript(PROBE);
    await page.goto(BASE + routes[0], { waitUntil: "networkidle", timeout: 45000 });
    await page.waitForTimeout(400);
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme.name);
    await page.waitForTimeout(150);
    const tokens = await page.evaluate((names) => window.__cx.tokens(names), tokenNames);
    await page.close();

    if (legacy === null)
      legacy = LEGACY_MARKERS.filter((m) => tokens[m]?.raw).map((m) => m);

    const grounds = theme.grounds.map((name) => ({
      name, hex: tokens[name]?.hex ?? null, rgb: tokens[name]?.rgb ?? null,
    }));
    const missingGround = grounds.filter((g) => !g.rgb).map((g) => g.name);

    /* 1. the written contract */
    const contract = spec[theme.suffix];
    const cRes = seriesRules(contract, spec.accent[theme.suffix], grounds);
    console.log(`\n  ${theme.name} — docs/DESIGN-SYSTEM.md §2.2, the contract ` +
      `(accent ${hexOf(spec.accent[theme.suffix])})`);
    printPalette(theme, cRes);
    for (const b of cRes.bad) hard.push(`contract ${theme.name}: ${b}`);

    /* 2. what globals.css defines */
    const prim = {};
    for (const p of PLATFORMS) prim[p] = tokens[`--color-pf-${p}-${theme.suffix}`]?.rgb ?? null;
    const drift = PLATFORMS.filter((p) => prim[p] && hexOf(prim[p]) !== hexOf(contract[p]));
    const absent = PLATFORMS.filter((p) => !prim[p]);
    if (absent.length === PLATFORMS.length) {
      console.log(`      globals.css defines no --color-pf-*-${theme.suffix} primitives yet ` +
        `(§2.2 has not landed) — only the contract above is checked`);
    } else if (drift.length || absent.length) {
      for (const p of drift)
        hard.push(`primitives ${theme.name}: --color-pf-${p}-${theme.suffix} is ${hexOf(prim[p])}, ` +
          `docs/DESIGN-SYSTEM.md §2.2 says ${hexOf(contract[p])} — globals.css has drifted from the contract`);
      for (const p of absent)
        hard.push(`primitives ${theme.name}: --color-pf-${p}-${theme.suffix} is not defined, ` +
          `but the other four are`);
    } else {
      console.log(`      globals.css --color-pf-*-${theme.suffix}: identical to the contract, ` +
        `all five`);
    }

    /* 3. what a component actually gets */
    const served = {};
    for (const p of PLATFORMS) served[p] = tokens[`--pf-${p}`]?.rgb ?? null;
    const servedAccent = tokens["--accent"]?.rgb ?? null;
    const overridden = PLATFORMS.filter((p) => served[p] && prim[p] &&
      hexOf(served[p]) !== hexOf(prim[p]));
    const sRes = seriesRules(served, servedAccent, grounds);
    const sink = legacy.length ? pending : hard;
    if (!PLATFORMS.every((p) => served[p])) {
      hard.push(`served ${theme.name}: --pf-* does not resolve to a colour for ` +
        `${PLATFORMS.filter((p) => !served[p]).join(", ")}`);
    } else if (overridden.length) {
      console.log(`      served --pf-*: still the legacy palette for ${overridden.join(", ")} ` +
        `(${overridden.map((p) => hexOf(served[p])).join(" ")}), accent ${hexOf(servedAccent)}`);
      for (const p of overridden)
        sink.push(`served ${theme.name}: --pf-${p} paints ${hexOf(served[p])}, not the ` +
          `${hexOf(prim[p])} globals.css defines`);
      for (const b of sRes.bad) sink.push(`served ${theme.name}: ${b}`);
      if (VERBOSE) printPalette(theme, sRes);
    } else {
      console.log(`      served --pf-*: the contract palette, painted ` +
        `(accent ${servedAccent ? hexOf(servedAccent) : "undefined"})`);
      for (const b of sRes.bad) hard.push(`served ${theme.name}: ${b}`);
    }

    /* 4. the ground a mark is ACTUALLY painted on, composited off the live DOM */
    for (const route of routes) {
      const p2 = await ctx.newPage();
      await p2.addInitScript(PROBE);
      try {
        await p2.goto(BASE + route, { waitUntil: "networkidle", timeout: 45000 });
        await p2.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme.name);
        await p2.waitForTimeout(200);
        await settle(p2);
        const wanted = await p2.evaluate((names) => window.__cx.resolved(names),
          PLATFORMS.map((p) => `--pf-${p}`));
        const byId = {};
        for (const p of PLATFORMS) byId[p] = wanted[`--pf-${p}`];
        const marks = await p2.evaluate(([w, cap]) => window.__cx.seriesMarks(w, cap), [byId, 8]);
        for (const mk of marks) {
          const ink = served[mk.platform];
          if (!ink) continue;
          if (mk.covered) { marksChecked.skipped++; continue; }
          marksChecked.n++;
          for (const g of mk.grounds) {
            const r = ratioOf(ink, srgbFrom(g));
            if (r >= SERIES_RULE.ratio - 0.005) continue;
            sink.push(`mark ${theme.name} ${route}: ${mk.platform} (${hexOf(ink)}) as ${mk.prop} on ` +
              `${g} is ${r.toFixed(2)}:1 < ${SERIES_RULE.ratio}:1 — ${mk.sel} (${mk.w}x${mk.h})` +
              (mk.approx ? " ~ground not fully opaque" : ""));
          }
        }
      } catch (e) {
        hard.push(`mark ${theme.name} ${route}: ${String(e).slice(0, 100)}`);
      }
      await p2.close();
    }
    if (missingGround.length)
      console.log(`      (${missingGround.join(", ")} not defined in this theme — not scored)`);
  }

  await ctx.close();
  await browser.close();

  console.log(`\n  ${marksChecked.n} live series mark(s) scored against the ground they are painted ` +
    `on across ${routes.length} route(s) x ${THEMES.length} theme(s)` +
    (marksChecked.skipped ? `, ${marksChecked.skipped} skipped as covered` : ""));

  if (pending.length) {
    console.log(`\n  PENDING — ${pending.length} finding(s) about the palette that is still being ` +
      `replaced.\n  app/styles/* is imported last and unlayered (§9 Wave 0), so ` +
      `${legacy.join(", ")} still\n  define --pf-*. These become hard failures the moment those ` +
      `sheets are deleted (T22):`);
    for (const p of pending) console.log(`    pending  ${p}`);
  }
  if (hard.length) {
    console.log("");
    for (const h of hard) console.log(`  FAIL  ${h}`);
    console.log(`\n  ${hard.length} series violation(s). §10.3a: ΔL >= ${SERIES_RULE.dL}, ` +
      `Δh >= ${SERIES_RULE.dh}°, Δh >= ${SERIES_RULE.accentDh}° from the accent, ` +
      `>= ${SERIES_RULE.ratio}:1 on the ground.`);
    process.exit(1);
  }
  console.log(`\n  0 series violations${pending.length ? ` (${pending.length} pending, above)` : ""}: ` +
    `every pair clears ΔL ${SERIES_RULE.dL} and Δh ${SERIES_RULE.dh}°, every series clears the ` +
    `accent by ${SERIES_RULE.accentDh}°, and every one clears ${SERIES_RULE.ratio}:1 on every ` +
    `ground it is allowed to be painted on.`);
  process.exit(0);
}

if (SERIES) await seriesCheck();

/* --- the run ---------------------------------------------------------------------------------- */
const ROUTES = routeList();
if (!ROUTES.length) { console.log("no routes to check"); process.exit(1); }
const viewports = MOBILE ? [VIEWPORTS[1]] : DESKTOP ? [VIEWPORTS[0]] : VIEWPORTS;

const browser = await chromium.launch();
const rows = [];
const stats = { total: 0, covered: 0, hovered: 0, coveredList: [], unresolvedList: [], unparsedList: [] };

for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  await seedTheme(ctx);
  for (const route of ROUTES) {
    const page = await ctx.newPage();
    await page.addInitScript(PROBE);
    try {
      await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(400);
      if (WORST > 0) await page.evaluate(() => { window.__cx.keepAll = true; });
      const here = [];
      if (PASS !== "hover") here.push(...await scanRoute(page));
      else await scanRoute(page);          // the hover pass diffs against the resting record
      if (PASS !== "rest") here.push(...await hoverRoute(page, HOVER_CAP));
      for (const r of here) rows.push({ ...r, route, vp: vp.name });
      const s = await page.evaluate(() => window.__cx.stats);
      stats.total += s.measured;
      stats.covered += s.covered;
      stats.hovered += s.hovered;
      stats.coveredList.push(...s.coveredWhat);
      stats.unresolvedList.push(...s.unresolved);
      stats.unparsedList.push(...s.unparsed);
      if (VERBOSE)
        console.log(`  ${route} @${vp.name}: ${s.measured} runs, ${s.hovered} hovers, ` +
          `${here.filter((r) => !r.pass).length} failing`);
    } catch (e) {
      console.log(`  FAIL  ${route} ${vp.name}  navigation failed: ${String(e).slice(0, 120)}`);
      rows.push({ route, vp: vp.name, phase: "load", sel: "(page)", fg: "-", bg: "-", pass: false,
                  ratio: 0, need: 4.5, px: 0, weight: 0, n: 1, text: "", approx: false });
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();

fmt(rows, stats.total, stats, viewports);
process.exit(rows.some((r) => r.pass === false) ? 1 : 0);
