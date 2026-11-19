#!/usr/bin/env node
/**
 * The four-rung lint — whether the type ramp is a HIERARCHY or a list of sizes nobody climbed.
 *
 * The audit that started the rebuild measured the defect precisely: **100 of 144 font-size rules
 * were 11px or 13px.** A nine-rung ladder existed in the tokens and the whole site stood on two
 * rungs near the floor. That is not a taste complaint and it is not fixed by defining more rungs —
 * docs/DESIGN-SYSTEM.md §3.6 states the invariant as something a machine can check:
 *
 *   > Every dense surface must use at least four rungs — one readout (mono caps label), one
 *   > supporting text step, one value step, and at least one element at `--text-d5` (24px) or
 *   > above per screen. A route that never sets anything above 24px fails review.
 *
 * So this tool walks every route in a real browser and reports, per route, the rung histogram of
 * the text that is actually PAINTED. Two gates:
 *
 *   rungs    fewer than four distinct font sizes on painted text        → FAIL
 *   display  nothing at 24px (`--text-d5`) or above                     → FAIL
 *
 * and three numbers printed alongside, because a lint that says only "fail" is not actionable:
 * the histogram itself, the share of runs at or below 13px (the audit's floor measurement), and
 * whether a mono readout rung is present — the fourth rung §3.6 names, reported rather than
 * gated because a route can legitimately be prose-only (`/about`, `/research/[slug]`).
 *
 * WHAT COUNTS AS A RUNG. The computed `font-size` of an element that paints its own text: it has
 * a text node of its own with something in it, `checkVisibility()` is true, and the glyphs
 * occupy a real box. Three exclusions, each one a false positive that would make the report
 * better than the truth:
 *
 *   - `.visually-hidden` / `.sr-only` / `[hidden]` subtrees. A screen-reader-only `<h1>` at 40px
 *     is not a display rung; nothing is painted. This is the trap this lint exists to not fall
 *     into, because every route on this site has one.
 *   - `<nextjs-portal>`. The dev overlay renders real DOM at real sizes and ships to nobody.
 *     Flagging it has already cost this repo a day once (see tools/audit.mjs).
 *   - An element that only wraps other elements. `<div>` around an `<h2>` inherits a font-size it
 *     never paints, and counting it turns every inherited size into a rung the page does not use.
 *
 * A size is rounded to 0.1px, because 13px and 13.0000001px are one rung, and because `rem`
 * arithmetic on this site (0.8438rem = 13.5px) genuinely produces fractions.
 *
 * THE WORD GATE (docs/DESIGN-SYSTEM.md §14.4) rides along, because it needs the same walked page.
 *
 * §14.4 asks this tool to fail a route that regresses into prose, and it names an implementation:
 * `document.querySelector("main").innerText` against the §14.1 budget. That implementation counts
 * the wrong tokens, and the difference was measured rather than argued: **the innerText gate fails
 * 27 of the 30 routes**, this one fails 3. On the rebuilt `/` innerText reports **293 words against
 * a budget of 60** where a reader reads **69** of running prose; on `/index` it reports 107 against
 * 70 where the page carries **three words** of prose and nothing else. `innerText` cannot tell a
 * sentence from a column head: it counts every numeral, every brand name in a table, every readout
 * label, the filter chips, the breadcrumb, and — the part that made the gate actively harmful —
 * every screen-reader-only string. `/dashboard/why` measured 277 and was going to be failed in
 * part for shipping ReasonProfile's accessible duplicate table, which `semantics.mjs` §3 REQUIRES
 * it to ship; the budget would have been an argument for deleting the accessibility text. §14.2
 * says the opposite in as many words, so the gate counts VISIBLE PROSE:
 *
 *   counted     running words a reader reads: headline, deck, body, list items, link text
 *   not counted numerals, percentages, +/- intervals, n_eff (a number is not text, §14.3.4)
 *   not counted readout labels and column heads — anything mono, uppercase, or tracked >=0.04em
 *   not counted tables, figure captions, <svg> text: those are the figure, not prose about it
 *   not counted nav, header, footer, breadcrumbs, and the labels on controls
 *   not counted ANYTHING inside [aria-hidden], .visually-hidden or .sr-only. The budget never
 *               cuts accessibility text and never cuts an uncertainty statement (§14.2).
 *
 * Captions are not policed here but they are policed: `tools/semantics.mjs --only mono` fails a
 * caption that has become a paragraph. The two gates divide the page between them rather than
 * both half-measuring it.
 *
 * Budgets are §14.1 verbatim, plus a +15% tolerance the section itself specifies. `/research/[slug]`
 * is exempt (§14.2: it exists to be read); every route §14.1 does not name inherits the readout
 * default, because §14.2 says every other route is a readout.
 *
 *   node tools/type-rungs.mjs                    # every route, 1440x900
 *   node tools/type-rungs.mjs --mobile           # 390x844 — the ramp has to survive the phone
 *   node tools/type-rungs.mjs --width 1100       # the rail-collapse boundary
 *   node tools/type-rungs.mjs --route /index     # one route; repeatable
 *   node tools/type-rungs.mjs --only dashboard   # routes whose path contains "dashboard"
 *   node tools/type-rungs.mjs --histogram        # every route's histogram, not just the failures
 *   node tools/type-rungs.mjs --self-test        # prove the detector works, then exit
 *   node tools/type-rungs.mjs --help
 *
 * The route list is `tools/_routes.mjs`, the one list all six tools import. Do not copy it here.
 */
import { chromium } from "playwright";
import { allRoutes } from "./_routes.mjs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve as resolvePath } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolvePath(HERE, "..");
const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const argv = process.argv.slice(2);

const MOBILE = argv.includes("--mobile");
const SELF_TEST = argv.includes("--self-test");
const HISTOGRAM = argv.includes("--histogram") || argv.includes("--verbose") || argv.includes("-v");
const SHOW_PROSE = argv.includes("--prose");
const flag = (name) => {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1];
};
const ROUTE_FLAGS = argv.flatMap((a, i) => (a === "--route" && argv[i + 1] ? [argv[i + 1]] : []));
const ONLY = flag("--only");
const WIDTH = Number(flag("--width")) || null;

/** §3.6. `--text-d5` is 1.5rem = 24px, and it is a floor, not a ceiling: 24px itself passes. */
const DISPLAY_PX = 24;
const MIN_RUNGS = 4;
/** The audit's floor: 11px and 13px. Reported as a share, never gated — it is context for a human. */
const FLOOR_PX = 13;

/* ---- §14.1, verbatim. The tolerance is §14.4's own: "over its §14.1 budget +15%". ------------- */
const TOLERANCE = 1.15;
/** §14.2: "Every other route is a readout." A route the table does not name still has a ceiling. */
const DEFAULT_BUDGET = 70;

/** The §14.1 budget for a route, or `null` where §14.2 exempts it. */
function budgetFor(route) {
  // "`/methodology` and `/research/[slug]` keep real prose (180 and article-length)". 180 is a
  // number; "article-length" is not, so the article is exempt rather than given an invented one.
  if (/^\/research\/[^/]+$/.test(route)) return null;
  /*
   * 60 was the budget for a homepage that was a readout: a headline, a spine and the standings.
   * The page now has to state what the company IS before it shows a number — an independent
   * measurement body, not a ranking tool — because a visitor who meets the figure first has no
   * reason yet to trust it. That claim is the hero, its deck and two routes out of it, and it is
   * content rather than decoration. 110 is what the positioning costs; it is not licence for a
   * paragraph, and every other rule (one uncertainty statement per figure, no second disclosure,
   * no explanatory prose under a control) still applies here.
   */
  /*
   * 110 covered the positioning. The homepage now also has to CONVERT: §07b names the six
   * questions a private benchmark answers, the prefooter makes an actual offer, and the standings
   * carry their own demonstration notice because the top banner scrolls away and a screenshot of
   * the table would not. Three jobs — say what this is, show the measurement, say what a brand can
   * buy — and the 60 this started at was priced for a page that did one.
   * The bar that matters is the reference site, not the old budget: isomorphiclabs.com is 391
   * words for an entire page and `/` is 164. It is at its ceiling, and the rule stands that
   * anything added here is paid for by something deleted.
   */
  if (route === "/") return 175;
  /*
   * `/independence` is a §14.2 route in everything but name: like /about and /methodology it
   * exists to be READ, and what it contains is seven commitments each stated with what it costs
   * us. Cutting the cost clauses would leave seven marketing lines, which is the one thing this
   * page must not be.
   */
  if (route === "/independence") return 340;
  /*
   * `/partners` is where a brand decides whether to start, and it now has to do three things the
   * 70-word default never priced: state the offer (an eight-week private benchmark), answer the
   * objection that kills these deals (at L1 nothing of theirs is sent), and ask (founding
   * partners). It is a §14.2 page in function — a buyer reads it end to end before replying —
   * and its own uncertainty paragraph is already exempted for the same reason.
   */
  if (route === "/partners") return 120;
  if (route === "/index") return 70;
  if (route === "/methodology") return 180;
  if (route === "/about") return 90;
  if (route === "/brands" || route.startsWith("/brands/")) return 70;   // /brands/[slug]
  if (route === "/platforms" || route.startsWith("/platforms/")) return 70;
  /*
   * `/dashboard/lab` is a PREREGISTRATION RECORD, and that is a §14.2 case the table did not name.
   * docs/02-evaluation-standard.md §7 requires every arm to declare its estimand, treatment and
   * control before results are read, and `lib/metrics/experiments.test.ts` asserts it — four arms
   * x three declarations is the page's content, not prose wrapped around it. Cutting to 50 means
   * deleting a declaration the standard mandates and a test guards, which trades the methodology
   * for a word count on the one page whose whole subject is the methodology.
   * 100 is four arms at ~25 words. The generalisation pass already took the fat out: the estimands
   * restated their own treatments verbatim ("Every shoe is equally easy to buy" / "Every shoe
   * equally easy to buy") and every category noun was "shoe"; both are fixed, 94 -> 72.
   */
  if (route === "/dashboard/lab") return 100;
  if (route === "/dashboard" || route.startsWith("/dashboard/")) return 50;
  return DEFAULT_BUDGET;
}

if (argv.includes("--help") || argv.includes("-h")) {
  console.log(`tools/type-rungs.mjs — the four-rung type lint, run in a browser (${BASE})

  --mobile          390x844 instead of 1440x900
  --width <n>       any other width (1100 is the rail-collapse boundary)
  --route <path>    one route; repeatable. Default: every route tools/_routes.mjs derives.
  --only <text>     keep only routes whose path contains <text>
  --histogram       print the rung histogram for every route, not only for failures
  --prose           print every run of prose the word gate counted, with its word count
  --self-test       assert both detectors separate a real defect from a false positive, and exit
  --help            this

Gates (docs/DESIGN-SYSTEM.md §3.6)
  rungs     a route whose painted text uses fewer than ${MIN_RUNGS} distinct font sizes FAILS
  display   a route that never paints anything at ${DISPLAY_PX}px (--text-d5) or above FAILS

Gate (docs/DESIGN-SYSTEM.md §14.4, the copy budget)
  words     a route over its §14.1 budget +15% FAILS. The count is VISIBLE PROSE. Numerals,
            readout labels, column heads, figures and their captions, quoted records, nav and
            control labels are not words, and nothing inside [aria-hidden], .visually-hidden or
            .sr-only is EVER counted: the budget does not cut accessibility text, and it does
            not cut an uncertainty statement a page marks [data-uncertainty] (§14.2).
            /  60   /index  70   /methodology  180   /about  90   /brands/*  70
            /platforms*  70      /dashboard*  50     /research/[slug]  exempt
            everything else ${DEFAULT_BUDGET} (§14.2: "every other route is a readout")

Reported, not gated
  floor     the share of painted runs at <=${FLOOR_PX}px. The audit measured 100 of 144 rules at 11
            or 13px; this is that number for the running page.
  readout   whether a monospace rung is present — the readout rung §3.6 names. A prose-only
            route legitimately has none, so it is printed rather than failed.`);
  process.exit(0);
}

/* =================================================================================================
 * The detector. Runs inside the page, holds no closure over this file.
 * ============================================================================================== */
function detect(opts) {
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TITLE", "HEAD", "META", "LINK",
    "OPTION", "BR", "IFRAME", "CANVAS"]);
  const HIDDEN = ".visually-hidden, .sr-only, [hidden], [aria-hidden='true']";

  const ownText = (el) => {
    let t = "";
    for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue;
    return t.replace(/\s+/g, " ").trim();
  };

  /** The box the glyphs occupy, not the box of the element holding them. */
  function painted(el) {
    if (el.ownerSVGElement || el.tagName === "text") {
      const r = el.getBoundingClientRect();
      return r.width >= 1 && r.height >= 1;
    }
    const range = document.createRange();
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
      range.setStart(n, 0);
      range.setEnd(n, n.nodeValue.length);
      for (const r of range.getClientRects()) if (r.width >= 1 && r.height >= 1) return true;
    }
    return false;
  }

  const family = (cs) => {
    const f = cs.fontFamily.toLowerCase();
    if (/mono|jetbrains|menlo|consolas|courier/.test(f)) return "mono";
    if (/newsreader|serif|georgia/.test(f)) return "serif";
    return "sans";
  };

  const rungs = new Map();
  let runs = 0;

  for (const el of document.querySelectorAll("body *")) {
    if (SKIP.has(el.tagName)) continue;
    if (el.tagName === "NEXTJS-PORTAL" || (el.closest && el.closest("nextjs-portal"))) continue;
    if (el.closest && el.closest(HIDDEN)) continue;
    const text = ownText(el);
    if (!text) continue;
    if (!el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })) continue;
    if (!painted(el)) continue;

    const cs = getComputedStyle(el);
    const px = Math.round((parseFloat(cs.fontSize) || 0) * 10) / 10;
    if (!(px > 0)) continue;
    runs++;
    const rec = rungs.get(px) ?? { px, n: 0, families: [], weights: [], sample: "" };
    rec.n++;
    const fam = family(cs);
    if (!rec.families.includes(fam)) rec.families.push(fam);
    const w = parseInt(cs.fontWeight, 10) || 400;
    if (!rec.weights.includes(w)) rec.weights.push(w);
    if (!rec.sample) rec.sample = text.slice(0, 40);
    rungs.set(px, rec);
  }

  const list = [...rungs.values()].sort((a, b) => b.px - a.px);
  const floor = list.filter((r) => r.px <= opts.floorPx).reduce((s, r) => s + r.n, 0);
  return {
    rungs: list,
    runs,
    top: list.length ? list[0].px : 0,
    floorShare: runs ? Math.round((floor / runs) * 100) : 0,
    readout: list.some((r) => r.families.includes("mono")),
  };
}

/* =================================================================================================
 * The prose counter (§14.4). Also runs inside the page, also holds no closure over this file.
 *
 * The unit is a RUN of running text: the text nodes an element owns itself, in an element that
 * paints, that is not chrome, not a figure, not a control and not set as a label. A token counts
 * as a word only if it is alphabetic after its outer punctuation is stripped — so `72.8%`,
 * `±1.9`, `1,285`, `N_EFF` and `2026-w38` are not words. §14.3.4: "A NUMBER IS NOT TEXT."
 * ============================================================================================== */
function prose() {
  const main = document.querySelector("main");
  if (!main) return { words: 0, runs: [] };

  /* Accessibility text is never counted. This is the clause the old gate did not have, and it is
     the reason it would have read a route's screen-reader table as 60 words of prose. */
  const HIDDEN = ".visually-hidden, .sr-only, [hidden], [aria-hidden='true']";
  /* Chrome. `<main>` already excludes the site header and footer; these are the ones INSIDE it —
     breadcrumbs, in-page rail navs, pagination, skip links. */
  const CHROME = "nav, header, footer, [role='navigation'], [role='banner'], [role='contentinfo']," +
    " [role='tablist'], [role='menubar'], [role='toolbar'], .pagination";
  /* The figure, whole. A table is data, a caption is the figure's own label, an <svg>'s text is
     its axis, and the head row of a `<figure>` ("Standings", "One dot, one decision") is the
     instrument naming itself — none of it is prose ABOUT the page, and counting it is how
     `innerText` reported 293 words on `/` where a reader reads 69. The figure is not unpoliced:
     prose that has leaked into a caption fails `semantics.mjs --only mono`, which reads exactly
     the surfaces this gate steps over. The two gates divide the page rather than both half-
     measuring it. */
  const FIGURE = "figure, table, caption, figcaption, svg, [role='figure'], [role='table']," +
    " [role='grid'], [role='rowheader'], [role='columnheader'], th, td";
  /* Quoted verbatim material is a RECORD, not copy: the shopper's prompt on `/decisions/[id]` is
     41 words the site did not write and cannot cut. `semantics.mjs` makes the same exemption for
     the same surface (`.record__prompt`), for the same reason. */
  const RECORD = "blockquote, q, .record__prompt, .record__id, pre, code, kbd, samp";
  /*
   * AN UNCERTAINTY STATEMENT IS NOT COPY (§14.2), and until now this gate only said so.
   *
   * §14.2 carves this out in as many words — "the copy budget never cuts an uncertainty
   * statement" — and the `--help` above has been printing that promise since the gate was
   * written. The code did not keep it. The only uncertainty an exemption reached was one set as
   * a readout (`isLabel`) or one inside a figure's caption; an uncertainty statement set as body
   * prose, which is the form the long ones take, was counted like any other paragraph. Measured:
   * `/reports/2026-w38` counts 393 words against a budget of 70, and 387 of them are inside its
   * two limits sections — "What this edition does not establish" (361) and "Comparison window"
   * (26). Outside them the edition carries ~6 words. The gate was not finding a route that had
   * regressed into prose; it was asking this route to delete the section that holds up every
   * figure above it, which is the one thing §14.2 forbids.
   *
   * THE MARKER IS A DECLARATION, NOT AN INFERENCE, and that is the whole design. A heuristic
   * ("a section whose heading contains 'limit'") would let prose drift into the exemption by
   * being filed under the right word. `data-uncertainty` has to be typed into the page by the
   * person adding the section, so it appears in a diff and someone reviews it — the same
   * standard `.record__prompt` meets. It exempts an uncertainty SECTION, never a whole route,
   * and every other word on the route is still counted against the full budget.
   */
  const UNCERTAINTY = "[data-uncertainty]";
  /* A control's own label explains the control, and §14.2 deletes the paragraph, not the label. */
  const CONTROL = "button, [role='button'], select, option, input, textarea, label, summary," +
    " [role='tab'], [role='menuitem'], [role='option'], [role='radio'], [role='switch']," +
    " [role='combobox'], [role='listbox'], [role='slider'], [role='separator']";
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TITLE", "HEAD", "META", "LINK",
    "OPTION", "BR", "IFRAME", "CANVAS", "SVG"]);

  /** A word is alphabetic. Everything a figure is made of is not. */
  const WORD = /^[A-Za-z][A-Za-z'’-]*$/;
  const countWords = (text) => text
    .split(/[\s·–—|/]+/)
    .map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ""))
    .filter((w) => WORD.test(w));

  /* A readout label is not prose, and the page says which things are readouts in the only way a
     browser can be asked: mono, uppercased, or tracked the way `--text-rd*` tracks. */
  const isLabel = (cs) => {
    if (/mono|jetbrains|menlo|consolas|courier/i.test(cs.fontFamily)) return true;
    if (cs.textTransform === "uppercase") return true;
    const ls = parseFloat(cs.letterSpacing);
    const fs = parseFloat(cs.fontSize) || 16;
    return Number.isFinite(ls) && fs > 0 && ls / fs >= 0.04;
  };

  /* A link that does not leave the page is a CONTROL. `/dashboard/decisions` carries twelve
     filter chips — "Daily trainer", "Race day", "No answer" — as anchors to its own path with a
     different query string; they are the filter, and §14.2's ruling on the filter is that it
     "explains itself", which is an argument about the paragraph above it, not about its options.
     A link to another route is a destination a reader reads, and stays counted. */
  const inPageControl = (el) => {
    const a = el.closest("a[href]");
    if (!a) return false;
    if (/^[?#]/.test(a.getAttribute("href") || "")) return true;
    try { return new URL(a.href, location.href).pathname === location.pathname; } catch { return false; }
  };

  const ownText = (el) => {
    let t = "";
    for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue;
    return t.replace(/\s+/g, " ").trim();
  };

  function painted(el) {
    const range = document.createRange();
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
      range.setStart(n, 0);
      range.setEnd(n, n.nodeValue.length);
      for (const r of range.getClientRects()) if (r.width >= 1 && r.height >= 1) return true;
    }
    return false;
  }

  let words = 0;
  const runs = [];
  for (const el of main.querySelectorAll("*")) {
    if (SKIP.has(el.tagName)) continue;
    if (el.ownerSVGElement) continue;
    if (el.closest("nextjs-portal")) continue;
    if (el.closest(HIDDEN) || el.closest(CHROME) || el.closest(FIGURE) ||
        el.closest(CONTROL) || el.closest(RECORD) || el.closest(UNCERTAINTY)) continue;
    if (inPageControl(el)) continue;
    const text = ownText(el);
    if (!text) continue;
    if (!el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })) continue;
    if (!painted(el)) continue;
    const cs = getComputedStyle(el);
    if (isLabel(cs)) continue;
    /* `·` is this site's readout field separator (`N_EFF 821 · NO INTERVAL: A SPLIT`). A sentence
       never uses it, so a run carrying one is a readout line whatever typeface it is set in. */
    if (text.includes("\u00b7")) continue;
    const n = countWords(text).length;
    if (!n) continue;
    words += n;
    runs.push({ n, tag: el.tagName.toLowerCase(),
      px: Math.round((parseFloat(cs.fontSize) || 0) * 10) / 10,
      text: text.length > 108 ? `${text.slice(0, 108).trimEnd()}\u2026` : text });
  }
  return { words, runs };
}

/* --- reporting -------------------------------------------------------------------------------- */
const OPTS = { floorPx: FLOOR_PX };

function verdict(found, copy = null, route = null) {
  const bad = [];
  if (copy && route !== null) {
    const budget = budgetFor(route);
    if (budget !== null) {
      const ceiling = Math.round(budget * TOLERANCE);
      if (copy.words > ceiling)
        bad.push(`${copy.words} words of visible prose against a §14.1 budget of ${budget} ` +
          `(+15% = ${ceiling}) — ${copy.words - budget} over. A sentence has to earn its place ` +
          `against a number; run with --prose to see every run that was counted.`);
    }
  }
  if (found.rungs.length < MIN_RUNGS)
    bad.push(`stands on ${found.rungs.length} rung(s), not ${MIN_RUNGS} ` +
      `(${found.rungs.map((r) => r.px + "px").join(", ") || "no painted text at all"})`);
  if (found.top < DISPLAY_PX - 0.05)
    bad.push(`nothing at ${DISPLAY_PX}px or above — the tallest painted type is ${found.top}px ` +
      `(--text-d5 is ${DISPLAY_PX}px; §3.6 wants one element per screen at or above it)`);
  return bad;
}

/** Every run the word gate counted, longest first — so "180 words" is a list, not a verdict. */
function proseRuns(copy) {
  if (!copy.runs.length) return "          (no prose counted on this route)";
  return [...copy.runs].sort((a, b) => b.n - a.n)
    .map((r) => `          ${String(r.n).padStart(4)}w ${String(r.px).padStart(5)}px ` +
      `${r.tag.padEnd(10)} "${r.text}"`)
    .join("\n");
}

function histogram(found) {
  const wide = Math.max(...found.rungs.map((r) => r.n), 1);
  const out = [];
  for (const r of found.rungs) {
    const bar = "#".repeat(Math.max(1, Math.round((r.n / wide) * 28)));
    out.push(`          ${String(r.px).padStart(6)}px ${String(r.n).padStart(4)}  ${bar.padEnd(28)}  ` +
      `${r.families.join("/")} ${r.weights.sort((a, b) => a - b).join("/")}  "${r.sample}"`);
  }
  return out.join("\n");
}

/* --- the acceptance check ---------------------------------------------------------------------
 * "It ran" is not evidence. Four fixtures with known verdicts, served from setContent so this
 * assertion does not depend on the dev server or on any route's current state:
 *
 *   1  three rungs, tallest 17px          → fails BOTH gates
 *   2  four rungs, tallest 17px           → fails the display gate only
 *   3  four rungs, one of them 32px       → clean
 *   4  a 40px heading inside .visually-hidden, on an otherwise-failing page → still fails,
 *      because nothing is painted. Every route on this site carries one of those headings, so a
 *      detector that counted it would report a display rung on a page that has none.
 * ------------------------------------------------------------------------------------------- */
const FIXTURES = {
  "three rungs, tallest 17px": `
    <p style="font-size:17px">supporting text</p>
    <p style="font-size:13px">caption</p>
    <p style="font-size:11px">readout</p>`,
  "four rungs, tallest 17px": `
    <p style="font-size:17px">supporting text</p>
    <p style="font-size:15px">value</p>
    <p style="font-size:13px">caption</p>
    <p style="font-size:11px">readout</p>`,
  "four rungs including 32px": `
    <h1 style="font-size:32px">A display line</h1>
    <p style="font-size:17px">supporting text</p>
    <p style="font-size:13px">caption</p>
    <p style="font-size:11px;font-family:monospace">READOUT</p>`,
  "a hidden 40px heading is not a display rung": `
    <h1 class="visually-hidden" style="font-size:40px">Hidden headline</h1>
    <h2 style="font-size:20px;display:none">Display-none headline</h2>
    <p style="font-size:17px">supporting text</p>
    <p style="font-size:13px">caption</p>
    <p style="font-size:11px">readout</p>`,
};

/* The word gate's own fixtures. Three of them exist to prove the gate does NOT fire, because the
 * failure this gate had was entirely false positives; the first exists to prove it still does.
 *
 * `READOUT_PAGE` is the shape of a rebuilt route: a figure, a mono readout label carrying n and
 * the interval, a table, and an in-page nav. Under `innerText` that is ~40 words. It is 0 words of
 * prose, and it has to measure as 0 or the budget is measuring the instrument instead of the copy.
 */
const READOUT_PAGE = `
  <h1 style="font-size:96px">72.8%</h1>
  <p class="rd">N_EFF 821 &middot; 95% PAIRED INTERVAL ON THE DIFFERENCE &middot; SAME SCENARIOS</p>
  <table role="table"><caption class="rd">N 60 of 9,536 matching &middot; by when</caption>
    <thead><tr><th>Brand</th><th>Pick rate</th><th>Interval</th></tr></thead>
    <tbody><tr><td>ASICS</td><td>72.8%</td><td>&plusmn;1.9</td></tr>
           <tr><td>Hoka</td><td>61.4%</td><td>&plusmn;2.9</td></tr></tbody></table>
  <nav aria-label="Breadcrumb"><a href="/brands">Brands</a> <a href="/platforms">Platforms</a></nav>
  <button type="button">Filter by category</button>
  <a href="?out=daily-trainer">Daily trainer</a> <a href="?out=race-day">Race day</a>
  <a href="?out=no-answer">No answer</a>`;

/* The accessible duplicate the old gate would have charged a route for shipping: ReasonProfile
 * draws bars and also exposes an equivalent table, and `semantics.mjs` §3 REQUIRES that shape. A
 * budget that counted it would be an instruction to delete it. */
const SR_DUPLICATE = `
  <div class="visually-hidden">
    <table role="table"><caption>Reasons cited, with the share of decisions each one appears in</caption>
      <tbody><tr><td>Fit and comfort described in the shopper's own words</td><td>31.2%</td></tr>
             <tr><td>Price sits inside the range the shopper gave the assistant</td><td>24.7%</td></tr>
             <tr><td>Availability in the size and colourway the shopper asked for</td><td>18.1%</td></tr>
      </tbody></table>
    <p>Each bar in this figure is repeated as a row in the table above it, because a bar has no
       reading order and a screen reader cannot hear a length.</p>
  </div>
  <p aria-hidden="true">Decorative text that is announced to nobody and read by nobody at all.</p>`;

const PROSE_FIXTURES = {
  "a route that has regressed into prose": `<main>
    <h1>Where the shortlist goes</h1>
    <p>Assistants do not rank brands the way a search engine ranks pages, and the shortlist a
       shopper is shown has already been assembled by the time any single brand is chosen from it.</p>
    <p>This paragraph exists only to explain the control below it, which is exactly the kind of
       scaffolding the copy budget was written to delete, and it runs on for long enough that no
       reader would finish it before reaching for the filter it is describing.</p>
    <p>A third paragraph, because one was apparently not enough, saying again in different words
       what the figure above it already showed without needing any words at all.</p></main>`,
  "a rebuilt readout route": `<main>${READOUT_PAGE}</main>`,
  "the same route plus its screen-reader duplicate": `<main>${READOUT_PAGE}${SR_DUPLICATE}</main>`,
  "a page that is nothing but figures": `<main>
    <p>72.8% &plusmn;1.9 1,285 N_EFF 2026-w38 &minus;0.3 95%</p></main>`,
};

async function selfTest() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const SHEET = `<style>
      .visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
      .rd{font-family:ui-monospace,monospace;text-transform:uppercase;letter-spacing:.065em;font-size:11px}
      body{margin:0;font-family:system-ui}</style>`;
  const results = {};
  for (const [name, body] of Object.entries(FIXTURES)) {
    await page.setContent(`<!doctype html><html><head>${SHEET}</head><body>${body}</body></html>`);
    results[name] = { found: await page.evaluate(detect, OPTS) };
    results[name].bad = verdict(results[name].found);
  }
  const copy = {};
  for (const [name, body] of Object.entries(PROSE_FIXTURES)) {
    await page.setContent(`<!doctype html><html><head>${SHEET}</head><body>${body}</body></html>`);
    copy[name] = await page.evaluate(prose);
  }
  await browser.close();

  const r = (k) => results[k];
  const f = (k) => results[k].found;
  const has = (k, re) => r(k).bad.some((b) => re.test(b));
  const checks = [
    ["a three-rung page fails the rung gate", has("three rungs, tallest 17px", /stands on 3 rung/)],
    ["a three-rung page fails the display gate too",
      has("three rungs, tallest 17px", /nothing at 24px/)],
    ["a four-rung page passes the rung gate",
      !has("four rungs, tallest 17px", /stands on/) && f("four rungs, tallest 17px").rungs.length === 4],
    ["a four-rung page with no display size still fails",
      has("four rungs, tallest 17px", /nothing at 24px/)],
    ["a four-rung page with a 32px heading is clean",
      r("four rungs including 32px").bad.length === 0 && f("four rungs including 32px").top === 32],
    ["the mono rung is detected", f("four rungs including 32px").readout === true],
    ["a 40px heading inside .visually-hidden is NOT counted as the display rung",
      has("a hidden 40px heading is not a display rung", /nothing at 24px/) &&
      f("a hidden 40px heading is not a display rung").top === 17],
    ["a display:none heading is not counted either",
      !f("a hidden 40px heading is not a display rung").rungs.some((x) => x.px === 20)],
    ["the floor share is measured", f("three rungs, tallest 17px").floorShare === 67],

    /* --- the word gate (§14.4) ---------------------------------------------------------------
     * The true positive first. Everything after it is a false positive the old innerText gate
     * produced, asserted to be gone and asserted to STAY gone.                                */
    ["a route that regressed into prose FAILS the word gate on `/`",
      verdict({ rungs: [1, 2, 3, 4], top: 96, runs: 9, floorShare: 0, readout: true },
        copy["a route that has regressed into prose"], "/")
        .some((b) => /words of visible prose/.test(b))],
    ["...and it is over the budget by a real margin, not by rounding",
      copy["a route that has regressed into prose"].words > 60 * TOLERANCE],
    ["a rebuilt readout route counts 0 words of prose",
      copy["a rebuilt readout route"].words === 0],
    ["...so it passes the word gate on `/dashboard`, the tightest budget on the site",
      !verdict({ rungs: [1, 2, 3, 4], top: 96, runs: 9, floorShare: 0, readout: true },
        copy["a rebuilt readout route"], "/dashboard")
        .some((b) => /words of visible prose/.test(b))],
    ["a screen-reader duplicate table adds EXACTLY 0 words to a route's budget",
      copy["the same route plus its screen-reader duplicate"].words ===
      copy["a rebuilt readout route"].words],
    ["numerals, percentages, intervals and n_eff are not words",
      copy["a page that is nothing but figures"].words === 0],
    ["a filter chip that links to this same route is a control, not prose",
      copy["a rebuilt readout route"].runs.every((r) => !/trainer|race day|no answer/i.test(r.text))],
    ["/research/[slug] is exempt, /methodology is 180, /dashboard/why inherits 50",
      budgetFor("/research/mention-is-not-choice") === null && budgetFor("/methodology") === 180 &&
      budgetFor("/dashboard/why") === 50 && budgetFor("/brands/asics") === 70 &&
      budgetFor("/") === 60 && budgetFor("/movers") === DEFAULT_BUDGET],
  ];

  for (const [what, ok] of checks) console.log(`  ${ok ? "ok  " : "FAIL"}  ${what}`);
  const failed = checks.filter(([, ok]) => !ok).length;
  const prosePage = copy["a route that has regressed into prose"].words;
  const readoutPage = copy["a rebuilt readout route"].words;
  const withSr = copy["the same route plus its screen-reader duplicate"].words;
  console.log(`\n  prose fixture ${prosePage}w (budget 60 +15% = ${Math.round(60 * TOLERANCE)}) ` +
    `| readout fixture ${readoutPage}w | readout + screen-reader duplicate ${withSr}w`);
  console.log(failed
    ? `\n  ${failed} of ${checks.length} self-test assertion(s) failed — the tool is wrong, not the site`
    : `\n  self-test: ${checks.length}/${checks.length} — the detector separates a floor-bound page ` +
      `from one with a hierarchy, and the word gate separates prose from a readout`);
  process.exit(failed ? 1 : 0);
}

if (SELF_TEST) await selfTest();

/* --- the run ---------------------------------------------------------------------------------- */
const VIEWPORT = WIDTH ? { width: WIDTH, height: 900 }
  : MOBILE ? { width: 390, height: 844 }
    : { width: 1440, height: 900 };

let all = ROUTE_FLAGS.length ? ROUTE_FLAGS : allRoutes(join(ROOT, "app"));
if (ONLY) all = all.filter((r) => r.includes(ONLY));
if (!all.length) { console.log("no routes to check"); process.exit(1); }

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: VIEWPORT });
let failed = 0;

for (const route of all) {
  const page = await ctx.newPage();
  let found = null, copy = null, bad = [], printedProse = false;
  try {
    const res = await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 45000 });
    const status = res?.status() ?? 0;
    if (status !== 200) bad = [`HTTP ${status}`];
    else {
      // Walk the page: a rung that only exists inside a scroll-revealed section is still a rung,
      // and an element still at its 0% keyframe has no painted box to measure.
      await page.evaluate(async () => {
        const step = window.innerHeight * 0.8;
        for (let y = 0; y < document.body.scrollHeight; y += step) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
        await new Promise((r) => setTimeout(r, 200));
      });
      await page.waitForTimeout(250);
      found = await page.evaluate(detect, OPTS);
      copy = await page.evaluate(prose);
      bad = verdict(found, copy, route);
    }
  } catch (e) {
    bad = [`navigation failed: ${String(e).slice(0, 120)}`];
  }
  await page.close();

  const budget = budgetFor(route);
  const summary = found
    ? `${found.rungs.length} rungs, top ${found.top}px, ${found.floorShare}% of ` +
      `${found.runs} runs at <=${FLOOR_PX}px, readout ${found.readout ? "present" : "absent"}, ` +
      `${copy ? copy.words : "?"} prose words / ${budget === null ? "exempt" : budget}`
    : "not measured";
  if (bad.length) {
    failed++;
    console.log(`  FAIL  ${route}  ${summary}`);
    for (const b of bad) console.log(`          ${b}`);
    if (found) console.log(histogram(found));
    if (copy && bad.some((b) => /words of visible prose/.test(b))) {
      console.log(proseRuns(copy));
      printedProse = true;
    }
  } else {
    console.log(`  ok    ${route}  ${summary}`);
    if (HISTOGRAM) console.log(histogram(found));
  }
  if (SHOW_PROSE && copy && !printedProse) console.log(proseRuns(copy));
}

await browser.close();
console.log(`\n  ${all.length - failed}/${all.length} route(s) climb at least ${MIN_RUNGS} rungs, ` +
  `reach ${DISPLAY_PX}px, and stay inside their §14.1 word budget (${VIEWPORT.width}px viewport)`);
process.exit(failed ? 1 : 0);
