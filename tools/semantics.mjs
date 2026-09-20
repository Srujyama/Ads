#!/usr/bin/env node
/**
 * What the page *means*, route by route — the half neither `audit.mjs` nor `ux.mjs` looks at.
 *
 * `audit.mjs` asks whether a route rendered. `ux.mjs` asks whether it behaves under a pointer and
 * a keyboard. Neither reads the page the way an assistive technology does, and neither notices
 * when two pages state the same fact differently.
 *
 * Three real bugs motivated the sections here.
 *
 *  - `/platforms` printed "five different answers" in display type while the table under it showed
 *    two. The number was typed into the copy; the table was computed. Anywhere a count is written
 *    as a word next to data that can contradict it, that contradiction has to be a failing check —
 *    so §5 asserts every remaining hand-written count against what the site actually renders.
 *  - `data.css` states an invariant: overriding `display` on a `<table>` drops its implicit role,
 *    so every table in the codebase carries `role="table"` explicitly. An invariant that nothing
 *    verifies is a comment. §1 verifies it on the rendered DOM, where the override actually
 *    applies, rather than by grepping for a string.
 *  - `ReasonProfile` drew its bars and *also* exposed an equivalent table for a screen reader, but
 *    the bars were never hidden — so every reason was announced twice, once without the two
 *    figures the row exists to give. §3 looks for that shape anywhere it recurs.
 *
 *   node tools/semantics.mjs
 *   node tools/semantics.mjs --only tables        # crumbs|tables|figures|refs|duplicates|current|counts|words|mono
 *   node tools/semantics.mjs --only nojs
 *   node tools/semantics.mjs --help
 */
import { chromium } from "playwright";
import { allRoutes } from "./_routes.mjs";

const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const argv = process.argv.slice(2);
const ONLY = (() => {
  const i = argv.indexOf("--only");
  return i === -1 ? null : argv[i + 1];
})();

if (argv.includes("--help") || argv.includes("-h")) {
  console.log(`tools/semantics.mjs — semantic and data-integrity checks against ${BASE}

  --only <name>   run one section
  --self-test     prove the mono rule still fires on a real mono sentence and does not fire on
                  the readout labels §14 protects, then exit
  --help          this

Sections
  crumbs      a breadcrumb is a path of ancestors: no crumb links to the current page, and no
              two crumbs are different names for the same URL
  tables      every rendered <table> carries role="table" (data.css requires it; the mobile
              breakpoint sets display:block on .dt/.matrix, which drops the implicit role)
  figures     every <figure> has an accessible name, and every exposed <svg> has a <title>
  refs        aria-controls / aria-labelledby / aria-describedby point at ids that exist
  duplicates  a visually-hidden table's content is not also announced by the visible chart
  current     aria-current names the page you are on, once
  counts      a count written into the copy matches the data the page renders, and a fact
              printed on more than one page is the same fact on all of them
  motion      prefers-reduced-motion:reduce leaves nothing animating and nothing invisible
  nojs        every route still renders its content with JavaScript disabled
  mono        monospace carries machine artefacts and readout labels — not sentences of prose`);
  process.exit(0);
}

/* `--self-test` drives the mono rule over fixtures instead of over the site, so every section is
   skipped: the fixtures are the subject, and a dev server need not be running at all. */
const SELF_TEST = argv.includes("--self-test");
const run = (name) => !SELF_TEST && (!ONLY || ONLY === name);

/*
 * `tools/_routes.mjs`, imported — not a hand-written array.
 *
 * This file used to carry its own list, and so did the other three tools, by three different
 * mechanisms. They had already drifted: 29 entries here against 30 in the next file, and
 * `/decisions/[id]` — the one page that renders a single evaluation in full — was checked by two
 * tools and skipped by the other two, where it had been carrying horizontal overflow nobody saw.
 * A list four tools disagree about is four claims about what the site is.
 */
const ROUTES = allRoutes();

const problems = [];
const note = (where, what) => problems.push(`${where}\n          ${what}`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });

// --- 1-4. Per-route semantics -----------------------------------------------------------------
if (run("tables") || run("figures") || run("refs") || run("duplicates") || run("current") || run("crumbs")) {
  const page = await ctx.newPage();
  for (const route of ROUTES) {
    const res = await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    if ((res?.status() ?? 0) !== 200) { note(route, `HTTP ${res?.status()}`); continue; }
    await page.waitForTimeout(350);

    const found = await page.evaluate(() => {
      const out = { tables: [], figures: [], refs: [], duplicates: [], current: [], crumbs: [] };
      const describe = (el) => `${el.tagName.toLowerCase()}.${String(el.className || "").slice(0, 28) || "(no class)"}`;

      for (const t of document.querySelectorAll("table"))
        if (t.getAttribute("role") !== "table")
          out.tables.push(`${describe(t)} — caption "${(t.querySelector("caption")?.textContent || "").trim().slice(0, 40)}"`);

      for (const f of document.querySelectorAll("figure")) {
        const named = f.querySelector(":scope > figcaption") || f.getAttribute("aria-label") || f.getAttribute("aria-labelledby");
        if (!named) out.figures.push(`${describe(f)} — "${(f.textContent || "").trim().replace(/\s+/g, " ").slice(0, 46)}"`);
      }
      for (const s of document.querySelectorAll("svg")) {
        if (s.getAttribute("aria-hidden") === "true") continue;
        if (!s.querySelector(":scope > title") && !s.getAttribute("aria-label") && !s.getAttribute("aria-labelledby"))
          out.figures.push(`<svg class="${s.getAttribute("class") || ""}"> is exposed to a screen reader with no title`);
      }

      for (const attr of ["aria-controls", "aria-labelledby", "aria-describedby", "aria-activedescendant"]) {
        for (const el of document.querySelectorAll(`[${attr}]`)) {
          // A collapsed disclosure legitimately controls something that is not rendered yet; a
          // reference that dangles while the thing is *open* is the broken one.
          if (attr === "aria-controls" && el.getAttribute("aria-expanded") === "false") continue;
          for (const id of (el.getAttribute(attr) || "").split(/\s+/).filter(Boolean))
            if (!document.getElementById(id))
              out.refs.push(`${describe(el)} ${attr}="${id}" points at an element that is not in the document`);
        }
      }

      /*
       * The chart-plus-hidden-table pattern: the table is the accessible equivalent, so whatever
       * draws the same rows visibly has to be out of the accessibility tree. If it is not, every
       * row is announced twice and the first pass carries none of the numbers.
       */
      for (const table of document.querySelectorAll(".visually-hidden table")) {
        const figure = table.closest("figure, .diverge, .bars, .chart__frame") ?? table.parentElement?.parentElement;
        if (!figure) continue;
        const labels = [...table.querySelectorAll("tbody th, tbody td:first-child")]
          .map((c) => c.textContent.trim()).filter((s) => s.length > 3);
        if (labels.length === 0) continue;

        /*
         * Everything in the figure that a screen reader would still reach: walk the tree and skip
         * whole subtrees that are hidden from the accessibility tree or clipped away. Comparing
         * element by element does not work — the visible label is a text node beside a <small>,
         * so its textContent is the label glued to its owner and matches nothing exactly.
         */
        const walker = document.createTreeWalker(figure, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const el = node.nodeType === 1 ? node : node.parentElement;
            if (el && (el.getAttribute?.("aria-hidden") === "true" || el.classList?.contains("visually-hidden")))
              return NodeFilter.FILTER_REJECT;
            return node.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          },
        });
        let spokenText = "";
        for (let n = walker.nextNode(); n; n = walker.nextNode()) spokenText += " " + n.nodeValue;
        spokenText = spokenText.replace(/\s+/g, " ");
        const echoed = labels.filter((l) => spokenText.includes(l));
        if (echoed.length >= 2)
          out.duplicates.push(`${describe(figure)} announces ${echoed.length} of its ${labels.length} row labels twice — once from the drawing, once from the table that exists to replace it (e.g. "${echoed[0]}")`);
      }

      /*
       * `aria-current="page"` answers "where am I". Two elements answering it with two different
       * names is two answers, which is the ambiguity the header's own docstring rules out: the
       * underline is the section cue, the ARIA state is the claim about identity, and only one of
       * them is allowed to be approximate.
       */
      /*
       * A breadcrumb is a path of ancestors. A crumb that links to the page you are standing on is
       * not an ancestor, and two crumbs with different labels pointing at the same URL are not two
       * places. `/index` shows both: the trail reads "Index → Running shoes" with "Index" linking
       * to `/index` — the page itself — and on `/brands/…` and `/intents` the first two crumbs are
       * two different names for `/index`.
       */
      const crumbs = [...document.querySelectorAll("nav[aria-label='Breadcrumb'] a[href]")];
      const here = location.pathname;
      for (const c of crumbs)
        if (c.getAttribute("href").split("?")[0].replace(/\/$/, "") === here.replace(/\/$/, ""))
          out.crumbs.push(`the crumb "${c.textContent.trim()}" links to ${here}, which is the page you are already on`);
      const byHref = new Map();
      for (const c of crumbs) {
        const h = c.getAttribute("href");
        byHref.set(h, [...(byHref.get(h) ?? []), c.textContent.trim()]);
      }
      for (const [h, labels] of byHref)
        if (labels.length > 1)
          out.crumbs.push(`${labels.length} crumbs point at ${h} under different names: ${labels.map((l) => `"${l}"`).join(", ")}`);

      /*
       * Two markers are normal — the header says which section, the breadcrumb says which page —
       * and they are allowed to disagree in *length*. "Index" in the nav beside "Running shoes
       * index" in the crumb is the second one being more specific about the same place, which is
       * what a breadcrumb leaf is for. What this is looking for is a page that names itself two
       * unrelated things, so a name that contains another is folded into it before counting.
       */
      /*
       * Only what a reader can actually reach counts. The mobile sheet is always in the markup
       * now — it is a `<details>`, so the browser hides its contents rather than React declining
       * to render them — and at desktop width the whole disclosure is `display: none`. Neither
       * state is in the accessibility tree, and counting them made this report a list of names
       * that never appear together.
       */
      const pages = [...document.querySelectorAll("[aria-current='page']")]
        .filter((e) => e.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true }));
      const raw = [...new Set(pages.map((e) => (e.textContent || "").trim().replace(/\s*↓$/, "")))];
      const names = raw.filter((n) =>
        !raw.some((other) => other !== n && other.toLowerCase().includes(n.toLowerCase())));
      if (names.length > 1)
        out.current.push(`${pages.length} elements answer "where am I" with ${names.length} unrelated names: ${names.map((n) => `"${n.slice(0, 24)}"`).join(", ")}`);
      const navCurrent = document.querySelector("nav[aria-label='Primary'] [aria-current='page']");
      return { ...out, navCurrent: navCurrent ? navCurrent.getAttribute("href") : null };
    });

    if (run("tables")) for (const t of found.tables) note(`tables ${route}`, `<table> without role="table": ${t}`);
    if (run("figures")) for (const f of found.figures) note(`figures ${route}`, `no accessible name: ${f}`);
    if (run("refs")) for (const r of found.refs) note(`refs ${route}`, r);
    if (run("crumbs")) for (const c of found.crumbs) note(`crumbs ${route}`, c);
    if (run("duplicates")) for (const d of found.duplicates) note(`duplicates ${route}`, d);
    if (run("current")) {
      for (const c of found.current) note(`current ${route}`, c);
      /*
       * `aria-current="page"` is a claim about identity, not about section. Six routes once set it
       * on the Index link while the reader was somewhere else; the header now separates `current`
       * from `inSection` for exactly that reason, and this is what holds the separation in place.
       */
      if (found.navCurrent && found.navCurrent !== route)
        note(`current ${route}`, `the header marks "${found.navCurrent}" as the current page while you are on ${route}`);
    }
  }
  await page.close();
}

// --- 5. Counts written into the copy, against the data the site renders ------------------------
if (run("counts")) {
  const page = await ctx.newPage();
  const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
                 ten: 10, eleven: 11, twelve: 12 };
  /** Every count this site spells out, plus a bare numeral — see the note on CLAIMS below. */
  const NUMWORD = `${Object.keys(WORD).join("|")}|\\d+`;

  /*
   * What the data says, read off the pages that compute it.
   *
   * `/platforms` used to answer this with `main table.dt` — a standings table of one row per
   * assistant. §14 rebuilt the route as a readout: there is no table on it at all any more, so
   * that selector returned 0, and a source of 0 silently poisoned all four claims that compare
   * against it. Count the assistants the page LINKS to instead: one `/platforms/<slug>` per
   * assistant is the page's own enumeration of the set, it survives any amount of visual
   * rebuilding, and unlike a row count it cannot be satisfied by a spacer row.
   */
  await page.goto(BASE + "/platforms", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const platformCount = await page.evaluate(() =>
    new Set([...document.querySelectorAll('main a[href^="/platforms/"]')]
      .map((a) => new URL(a.href).pathname)).size);
  await page.goto(BASE + "/intents", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const clusterCount = await page.evaluate(() =>
    new Set([...document.querySelectorAll("main table.matrix tbody tr th")]
      .map((th) => th.textContent.trim())).size);

  if (platformCount < 2) note("counts", `could not read the assistant count off /platforms (${platformCount})`);
  if (clusterCount < 2) note("counts", `could not read the shopping-scenario count off /intents (${clusterCount})`);

  /*
   * Every one of these is a number a person typed beside a number the corpus computes. They all
   * agree today. They are here because the last one that stopped agreeing shipped in display type
   * at the top of `/platforms` and nothing noticed.
   */
  const CLAIMS = [
    /*
     * §14 cut the copy that carried four of these, and a claim that no longer exists cannot be
     * checked — it can only be re-found where the quantity now lives. Both `/brands/asics`
     * entries are simply GONE and are not replaced: the page's assistant line reads
     * "PICK RATE ACROSS ALL ASSISTANTS 17.3%" and its scenario line reads "BEST AND WORST
     * SHOPPING SCENARIOS". Neither types a count any more, so there is no person-typed number on
     * that route for this rule to disagree with. Re-adding one to give the lint something to read
     * would be writing copy for the lint.
     */
    /*
     * Spelled counts match against the number vocabulary, not `[A-Za-z]+`.
     *
     * The text these run over is `textContent` over the whole body, which butts adjacent
     * elements together with no separator: the masthead's EXAMPLE DATA chip sits immediately
     * before the `/platforms` headline, so the page reads "…EXAMPLE DATAFive assistants" and a
     * greedy letter run captures `DATAFive`. That parses to NaN and fails a claim the page is
     * making correctly. `WORD` already enumerates every count this site spells out, so the
     * pattern asks for one of those — which is also the stricter question: not "some word
     * precedes `assistants`" but "the number that does".
     */
    // `/platforms` is now a readout whose <h1> IS the claim: "Five assistants".
    ["/platforms", new RegExp(`(${NUMWORD})\\s+assistants`, "i"), () => platformCount, "assistants"],
    // "x is this assistant's rate against the five-assistant rate." — the panel's own denominator.
    ["/platforms/chatgpt", new RegExp(`(${NUMWORD})-assistant rate`, "i"), () => platformCount, "assistants"],
    // `/partners` prints both counts as readouts in the study block: "ASSISTANTS 5", "12 CLUSTERS".
    // `textContent` runs the label into the figure ("ASSISTANTS5"), so neither pattern takes a \b.
    ["/partners", /ASSISTANTS\s*(\d+)/i, () => platformCount, "assistants"],
    ["/partners", /(\d+)\s*CLUSTERS/i, () => clusterCount, "shopping scenarios"],
    /*
     * The masthead row that used to read "Shopping scenarios · 12 of them". §14 cut it to one
     * word and a figure — "Scenarios 12" — so the claim moved and the check moved with it, which
     * is what the failure message above asks whoever moved the copy to do. The quantity is the
     * same one and it is still checked: the row links to `/intents`, so the number beside it has
     * to be the number of situations that page lists, not the 321 questions they are made of.
     */
    // No `\b` on either side. In `textContent` the panel reads "CompareScenarios12Reports": there
    // is no word boundary between a letter and "S", nor between "2" and "R", and an anchored
    // pattern therefore matches only the RSC payload's quoted `"Scenarios"` — where no digit
    // follows — and reports the claim as missing while it is on screen.
    ["/", /Scenarios\s*(\d+)/, () => clusterCount, "shopping scenarios (header menu)"],
  ];
  for (const [route, re, expected, what] of CLAIMS) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    /*
     * Open every masthead panel before reading.
     *
     * The old mega-menu kept its panels in the DOM at `visibility: hidden`, so `textContent`
     * reached them and `innerText` did not. The Radix menu does not render a closed panel at all,
     * so neither reaches it — a claim that lives in a panel would read as "no longer on the page"
     * forever, and this check would have quietly stopped covering the masthead instead of failing
     * loudly. Hovering each trigger mounts the content; `textContent` then sees it as before.
     */
    const body = () => page.evaluate(() => (document.body.textContent || "").replace(/\s+/g, " "));
    let text = await body();
    for (const trigger of await page.locator("[data-nav-item] button").all()) {
      // One panel at a time: hovering the next trigger unmounts the last one's content, so the
      // text has to be taken while each is open rather than once at the end.
      await trigger.hover().catch(() => {});
      await page.waitForTimeout(400);
      text += " " + (await body());
    }
    const m = text.match(re);
    if (!m) { note(`counts ${route}`, `the claim /${re.source}/ is no longer on the page — if the copy moved, move the check with it`); continue; }
    const claimed = WORD[m[1].toLowerCase()] ?? Number(m[1]);
    if (claimed !== expected())
      note(`counts ${route}`, `the copy says ${m[0].trim()} but the site renders ${expected()} ${what}`);
  }

  /*
   * An arithmetic claim the page makes about itself.
   *
   * This used to read the prose sizing — "77,040 tests across 8 weeks at today's size" against
   * "9,630 tests ·" a few lines away, one the product of the other two. §14 deleted both
   * sentences; `/partners` is now a readout block, and the self-claim it still makes is the one
   * that matters to a buyer: the study runs `STUDY 8 WEEKS`, and the deliverable directly under
   * it promises `Your pick rate, every week — 8 POINTS`. Those are the same 8 written twice, by
   * hand, in two places, and a change to the study length that misses the second is exactly the
   * defect this rule exists to catch. Both numbers come off the page; no regex on a sentence.
   */
  await page.goto(BASE + "/partners", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const study = await page.evaluate(() => {
    const t = (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " ");
    const weeks = t.match(/STUDY\s+(\d+)\s+WEEKS/i);
    const points = t.match(/(\d+)\s+POINTS/i);
    return weeks && points ? { weeks: Number(weeks[1]), points: Number(points[1]) } : null;
  });
  if (!study) note("counts /partners", "the study-size claim is no longer on the page in a form this can read — if the copy moved, move the check with it");
  else if (study.weeks !== study.points)
    note("counts /partners", `the page sizes the study at ${study.weeks} weeks but promises ${study.points} weekly points — one of the two was changed without the other`);

  /*
   * A fact printed on more than one surface has to be one fact. The pick rate for a brand is
   * printed in the header menu, on the homepage, in the index and on the brand's own page.
   */
  const readings = new Map();
  const record = (brand, where, value) => {
    if (!readings.has(brand)) readings.set(brand, new Map());
    readings.get(brand).set(where, value);
  };
  const scrapeTable = async (route, where) => {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    for (const [name, share] of await page.evaluate(() =>
      [...document.querySelectorAll("main table tbody tr")].map((tr) => {
        const n = tr.querySelector("td strong")?.textContent?.trim();
        const s = tr.querySelector(".dt__share")?.textContent?.trim();
        return n && s ? [n, s] : null;
      }).filter(Boolean))) record(name, where, share);
  };
  await scrapeTable("/index", "the index");
  for (const [name, share] of await page.evaluate(() =>
    [...document.querySelectorAll(".nav__panel a")].map((a) => {
      const m = a.textContent.trim().match(/^(.+?)(\d+(?:\.\d+)?%)$/);
      return m ? [m[1].trim(), m[2]] : null;
    }).filter(Boolean))) record(name, "the header menu", share);
  await scrapeTable("/", "the homepage");

  for (const [brand, surfaces] of readings) {
    const slug = brand.toLowerCase().replace(/\s+/g, "-");
    const res = await page.goto(`${BASE}/brands/${slug}`, { waitUntil: "domcontentloaded" });
    if ((res?.status() ?? 0) !== 200) continue;
    await page.waitForTimeout(400);
    // The headline pick rate is the display figure beside the "Pick rate" label, not the first
    // element on the page whose text happens to be a percentage — that was "Shortlisted 61%".
    const headline = await page.evaluate(() => {
      const label = [...document.querySelectorAll("main .metric__label, main span")]
        .find((e) => e.textContent.trim() === "Pick rate");
      const value = label?.parentElement?.querySelector(".figure, .metric__value")
        ?? label?.nextElementSibling;
      const text = value?.textContent?.trim() ?? "";
      return /^\d+(\.\d+)?%$/.test(text) ? text : null;
    });
    if (headline) surfaces.set("its own page", headline);
    const distinct = new Set(surfaces.values());
    if (distinct.size > 1)
      note(`counts ${brand}`, `pick rate disagrees between surfaces: ` +
        [...surfaces].map(([w, v]) => `${v} on ${w}`).join(", "));
  }
  await page.close();
}

// --- 6. Reduced motion -------------------------------------------------------------------------
/*
 * Two bugs on this site were content that never became visible, both of them a resting state set
 * by a timeline that did not run. `prefers-reduced-motion: reduce` is the case where the timeline
 * is cut shortest, so it is the case most likely to leave something at its 0% keyframe.
 */
if (run("motion")) {
  const reduced = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await reduced.newPage();
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      const step = innerHeight * 0.8;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        scrollTo(0, y); await new Promise((r) => setTimeout(r, 50));
      }
      scrollTo(0, document.body.scrollHeight);
      await new Promise((r) => setTimeout(r, 250));
    });
    await page.waitForTimeout(300);
    const bad = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll("body *")) {
        if (el.closest("nextjs-portal") || el.closest(".visually-hidden") || el.closest(".nav__panel")) continue;
        if ((el.textContent || "").trim().length < 20) continue;
        const s = getComputedStyle(el);
        if (s.opacity === "0" || s.visibility === "hidden")
          out.push(`still invisible: ${el.tagName}.${String(el.className || "").slice(0, 24)} "${el.textContent.trim().slice(0, 34)}"`);
        else if (s.animationPlayState === "running" && s.animationDuration !== "0s" && parseFloat(s.animationDuration) > 0.05)
          out.push(`still animating: ${el.tagName}.${String(el.className || "").slice(0, 24)} (${s.animationName} ${s.animationDuration})`);
      }
      if (getComputedStyle(document.documentElement).scrollBehavior === "smooth")
        out.push("html still has scroll-behavior: smooth, so the scroll the browser performs on focus and on an anchor is still animated");
      return [...new Set(out)].slice(0, 4);
    });
    for (const b of bad) note(`motion ${route}`, b);
  }
  await reduced.close();
}

// --- 7. No JavaScript --------------------------------------------------------------------------
/*
 * Almost every route here is a server component, which is the whole argument for the architecture.
 * This is what makes that claim falsifiable — and it catches the case where a route quietly picks
 * up a client component that renders nothing on the server.
 */
if (run("nojs")) {
  const nojs = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const withjs = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  for (const route of ROUTES) {
    const a = await nojs.newPage(), b = await withjs.newPage();
    await a.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await b.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await b.waitForTimeout(700);
    const [t0, t1] = [await a.locator("body").innerText().catch(() => ""),
                      await b.locator("body").innerText().catch(() => "")];
    const without = t0.trim().length, with_ = t1.trim().length;
    if (without < 400) note(`nojs ${route}`, `renders ${without} characters without JavaScript`);
    else if (without < with_ * 0.8)
      note(`nojs ${route}`, `${with_ - without} characters of content need JavaScript to appear (${without} vs ${with_})`);
    await a.close(); await b.close();
  }
  /*
   * Below 62rem the desktop nav is display:none and the only way to the rest of the site is a
   * button that needs JavaScript to do anything. That is the whole navigation, on a phone.
   */
  const headerLinks = async (context) => {
    const p = await context.newPage();
    await p.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(400);
    const n = await p.evaluate(() => new Set(
      [...document.querySelectorAll("header a[href^='/']")].filter((a) => {
        // `visibility: hidden` closes the mega-menus, but their links are one hover away; a
        // `display: none` nav is gone at this width and nothing brings it back.
        for (let el = a; el; el = el.parentElement)
          if (getComputedStyle(el).display === "none") return false;
        return true;
      }).map((a) => a.getAttribute("href"))).size);
    await p.close();
    return n;
  };
  const wide = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const narrow = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const [onDesktop, onPhone] = [await headerLinks(wide), await headerLinks(narrow)];
  if (onPhone < onDesktop / 2)
    note("nojs mobile navigation",
      `the header offers ${onPhone} destination(s) at 390px without JavaScript against ${onDesktop} at 1440px — below 62rem the nav is display:none and everything else is behind a button that needs JavaScript to open`);
  await wide.close(); await narrow.close(); await nojs.close(); await withjs.close();
}

// --- 8. The words the site uses -----------------------------------------------------------------
/*
 * `docs/15-plain-language.md` is a table of terms the interface may not use and the plain words it
 * uses instead — "AI assistant" not "surface", "bad pick" not "invalid recommendation", "no answer"
 * not "hedging", "shopping scenario" not "buyer situation", "margin of error" not "95% confidence
 * interval". The rule it states is that the precise term appears once, on `/methodology`, with its
 * definition beside it, and nowhere else.
 *
 * That rule held in the components and drifted badly in the prose: the four research articles were
 * written in the methodology's vocabulary and used "surface" for an assistant twelve times, so a
 * reader moving from the index to the article explaining it had to learn two names for one thing.
 * Nothing caught it, because every one of those routes rendered, behaved and read correctly — the
 * words were simply the wrong words. This is the check that would have.
 *
 * `/methodology` is exempt by design: it is the one page allowed to introduce the terms. Matching
 * is on whole words against the rendered text, so a URL slug or an internal identifier that
 * happens to contain a banned word is not a finding — only prose a reader sees.
 */
if (run("words")) {
  const EXEMPT = new Set(["/methodology"]);
  /* Each entry: the banned term, and the word the site uses instead. Kept in step with the table
     in docs/15 — if you add a row there, add it here, or the rule is a document nobody enforces. */
  const BANNED = [
    /*
     * "Surface" is the one entry that cannot be matched as a bare word, and it is worth saying why
     * rather than quietly writing a narrower regex. This site measures running shoes, so a surface
     * is also a road, a trail, a track or a treadmill — "a budget, width, surface or availability
     * requirement" is the correct English for what a shopper asked for, and `Surfaces road,
     * treadmill` is a spec field. Matched as a bare word, three of the five routes this flagged
     * were the terrain sense and the check would have taught its reader to ignore it.
     *
     * So it matches the assistant sense only: an article in front of it ("any other surface", "a
     * single surface"), or a verb of deciding behind it. The terrain sense takes neither.
     */
    [/\b(?:the|a|an|each|every|one|single|other|another|per)\s+surfaces?\b/gi, "AI assistant"],
    [/\bsurfaces?\s+(?:weigh|weights?|decide|decides|refuse|refuses|declin|commit|drift|expose)/gi, "AI assistant"],
    [/\bcross-surface\b/gi, "across the assistants"],
    [/\binvalid recommendations?\b/gi, "bad pick"],
    [/\bhedg(?:e|es|ed|ing)\b/gi, "no answer"],
    [/\babstentions?\b/gi, "no answer"],
    [/\bbuyer situations?\b/gi, "shopping scenario"],
    [/\bintent clusters?\b/gi, "shopping scenario"],
    [/\bconsideration (?:set|share)\b/gi, "shortlisted"],
    [/\bchoice shares?\b/gi, "pick rate"],
    [/\bchoice stability\b/gi, "consistency"],
    [/\bconstraint accuracy\b/gi, "valid picks"],
    [/\bdecision ledger\b/gi, "decisions"],
    /*
     * `effective_n` and `surface` are real field names in the public API (lib/api.ts), so the page
     * that documents that API has to call them what the payload calls them — documenting renamed
     * fields would be documenting an API that does not exist. The exemption is per term and per
     * route, not a blanket pass for the page: the prose around the field names is still policed
     * there, and it was where three of these findings came from.
     */
    [/\beffective n\b/gi, "sample size", ["/developers"]],
    [/\bcorpus\b/gi, "the data"],
    [/\bcounterfactuals?\b/gi, "test"],
    [/\bpreregistered\b/gi, "decided before we looked"],
    [/\bconfidence intervals?\b/gi, "margin of error"],
    [/\bnot separable\b/gi, "too close to call"],
    [/\bprovider failures?\b/gi, "failed run"],
    /* Exempt on /developers, where `/platforms` is an endpoint path and `platforms` is a field in
       the JSON envelope — the same argument as `effective_n` above. */
    [/\bplatforms?\b/gi, "AI assistant", ["/developers"]],
    /* "Hard constraint" is the methodology's word for it; the interface says what the shopper
       asked for. `/methodology` is exempt site-wide, which is where the term is defined and where
       the page explicitly tells you to cite it. */
    [/\b(?:hard )?constraints?\b/gi, "requirement"],
  ];

  const page = await ctx.newPage();
  for (const route of ROUTES) {
    if (EXEMPT.has(route)) continue;
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(250);
    const text = await page.locator("main").innerText().catch(() => "");
    for (const [pattern, instead, exempt] of BANNED) {
      if (exempt?.includes(route)) continue;
      const hits = text.match(pattern);
      if (!hits) continue;
      note(`words ${route}`,
        `${hits.length}x "${hits[0]}" — docs/15 says this page says "${instead}"`);
    }
  }
  await page.close();
}

// --- 9. Monospace, and what it is allowed to carry ----------------------------------------------
/*
 * `docs/18-anti-slop.md` lists "monospace as costume" among the tells, and the decision recorded
 * when this typeface was brought in scoped it to **provenance, IDs, prompts and terminal
 * surfaces**. Every one of those is a machine artefact quoted verbatim, where a fixed pitch says
 * "this is the literal thing" and the figures line up.
 *
 * It had drifted into prose, which is the opposite: the typeface asserting rigour in place of the
 * page demonstrating it. Found by measuring rather than reading — a shopping scenario's
 * description set as eleven-pixel monospace under a twenty-pixel sans heading, a stat's supporting
 * sentence running 573px under the number it explains.
 *
 * RETUNED, and the reason matters. The first cut of this rule flagged any mono run of six or more
 * words carrying no digit. That threshold was measured against the pre-§14 inventory, when a
 * readout was an identifier and prose was where the words lived. §14 inverted the page: the copy
 * was cut to ~5% and **the readout label is now the writing**. Against the rebuilt site the
 * six-word rule fired **54 times, and not one of them was the defect** — it flagged
 * `N_EFF 821 · 95% PAIRED INTERVAL ON THE DIFFERENCE · SAME SCENARIOS IN BOTH ARMS`, it flagged
 * `NO INTERVAL: A SPLIT, NOT AN ESTIMATE`, and it flagged the funnel's own
 * `NOT MEASURED — WE DO NOT SEE PURCHASES`. §14.2 says in as many words that captions keep their
 * `n` and their uncertainty and that the budget never cuts an uncertainty statement; a lint that
 * argues for deleting those is arguing against the product.
 *
 * So the test is no longer a length. It is the difference between a LABEL and a SENTENCE, and it
 * turns on the thing §14.2 turns on: whether there is a figure in the room. A run is split into
 * clauses on the readout's own separators — `·` `|` `;` `:` `—` `–` — and three rules apply:
 *
 *   SENTENCE   a figure-free sentence closed by a full stop, 5+ words          → FLAGGED
 *   CLAUSE     a 9+ word clause in a run that carries NO figure anywhere       → FLAGGED
 *   PARAGRAPH  a 20+ word figure-free clause, figure in the run or not         → FLAGGED
 *
 * SENTENCE is what a word count cannot do: no readout label on this site takes a full stop —
 * none of the 54 did — while `Only the columns in a view your team wrote.` is nine words and
 * unmistakably a sentence. CLAUSE is what the full stop cannot do: a 20-word caption with no
 * terminal punctuation is still a paragraph.
 *
 * CLAUSE asks about the whole run and not about the clause alone, and that is the load-bearing
 * decision here. `N_EFF 821 · 95% INTERVAL ON THE PAIRED DIFFERENCE; BOTH ARMS RUN ON THE SAME
 * SCENARIOS, SO MOST RUN-TO-RUN NOISE CANCELS IN THE DIFFERENCE` ends in a 15-word figure-free
 * clause, and it is not prose — it is the limit of the number standing next to it, which is
 * §14.2's second and only sanctioned use of a sentence: "state a limit the reader cannot infer
 * from the figure". A run that carries a figure and then qualifies it is doing the product's
 * work. A run carrying no figure at all is prose wearing the readout's clothes. PARAGRAPH is the
 * backstop for the gap that leaves: 20 words is a third again the longest method note the site
 * publishes, so nothing legitimate reaches it and a smuggled paragraph still does.
 *
 * The 9 is evidence, not taste: the longest figure-free clause in the site's legitimate readout
 * vocabulary is eight words (`COUNTS ARE OVER ALL MATCHES, NEVER THIS WINDOW`, `NO INTERVAL: A
 * SPLIT OF CITED REASONS, NOT A RATE`), so the line falls one past it. `node tools/semantics.mjs
 * --self-test` holds both edges: it asserts the rule still fires on a real mono sentence, and
 * asserts one by one that it does not fire on the readouts §14 protects.
 *
 * A line carrying an ID or a run label is provenance whatever its shape, so an ID-shaped token
 * still exempts it, and nothing inside a screen-reader-only subtree is judged at all: nothing is
 * painted there, so there is no typography to get wrong.
 */

/** The three things monospace is FOR. A prompt is the shopper's question quoted word for word. */
const MONO_ALLOW = [".record__prompt", ".record__id", ".check__code", "pre", "code"];
/** Nine: one past the longest figure-free clause in the site's legitimate readout vocabulary. */
const LONG_CLAUSE = 9;
/** Twenty: a third again the longest method note the site publishes (15 words, `/reports/[period]`). */
const PARAGRAPH_CLAUSE = 20;
/** A closed sentence this long is prose however it is cased; a readout label never takes a stop. */
const SENTENCE_WORDS = 5;

/**
 * Runs inside the page. Holds no closure over this file, so `--self-test` can drive it over
 * fixtures through the same `page.evaluate` the live run uses.
 */
function monoHits(opts) {
  const HIDDEN = ".visually-hidden, .sr-only, [hidden], [aria-hidden='true']";
  /* The readout's own field separators. NOT the comma: `Decisions in capture order, with the
     scenario, the assistant, what it meant for this account` is one clause with commas in it, and
     treating a comma as a field boundary is how a 20-word caption would slip through as six
     six-word labels. */
  const FIELD = /\s*(?:·|\||;|:|—|–|\s-\s|→|➔)\s*/;
  /* A clause that carries a figure is a measurement: n, an interval, a rate, a count, a week id.
     §14.2 — "Captions keep their n and their uncertainty ... the copy budget never cuts an
     uncertainty statement." Neither does this. */
  const FIGURE = /[0-9]|±|%|‰|\bn_eff\b|\bn\s*=/i;
  const clip = (t, n) => (t.length > n ? `${t.slice(0, n).trimEnd()}\u2026` : t);
  const words = (t) => t.split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ""))
    .filter((w) => /^[A-Za-z][A-Za-z'’-]*$/.test(w));

  /** Why this run is prose, or `null` if it is a legitimate readout label. */
  function proseBecause(text) {
    // A closed sentence. `[.!?]` that ends a clause, not a decimal point and not an initial.
    for (const raw of text.split(/(?<=[.!?])\s+/)) {
      const sent = raw.trim();
      if (!/[.!?]$/.test(sent)) continue;
      const core = sent.replace(/[.!?]+$/, "");
      if (FIGURE.test(core)) continue;
      const w = words(core);
      if (w.length >= opts.sentenceWords)
        return `a closed ${w.length}-word sentence ("${clip(core, 54)}")`;
    }
    /* A long unbroken clause. No full stop needed: a caption can run 20 words without one.
       The threshold depends on whether there is a figure ANYWHERE in the run. A run that states
       a number and then states that number's limit is the one sentence §14.2 sanctions, and its
       qualifying clause runs long by nature ("BOTH ARMS RUN ON THE SAME SCENARIOS, SO MOST
       RUN-TO-RUN NOISE CANCELS IN THE DIFFERENCE"). A run with no figure at all is prose. */
    const measured = FIGURE.test(text);
    const ceiling = measured ? opts.paragraphClause : opts.longClause;
    for (const raw of text.split(FIELD)) {
      const clause = raw.trim();
      if (!clause || FIGURE.test(clause)) continue;
      const w = words(clause);
      if (w.length >= ceiling)
        return measured
          ? `a ${w.length}-word paragraph riding on a readout ("${clip(clause, 54)}")`
          : `a ${w.length}-word clause with no figure in it ("${clip(clause, 54)}")`;
    }
    return null;
  }

  const out = [];
  for (const el of document.querySelectorAll("main *")) {
    if (opts.allow.some((sel) => el.closest(sel))) continue;
    if (el.closest(HIDDEN)) continue;               // nothing painted, so no typography to judge
    const own = [...el.childNodes].filter((n) => n.nodeType === 3)
      .map((n) => n.textContent).join(" ").trim().replace(/\s+/g, " ");
    if (!own) continue;
    if (!/mono/i.test(getComputedStyle(el).fontFamily)) continue;
    // An identifier or a run label makes the line provenance, which is what the mono is for.
    if (/\b[a-z]{2,}-[a-z0-9]+-[a-z0-9-]{4,}\b|\brun-\d/i.test(own)) continue;
    const why = proseBecause(own);
    if (!why) continue;
    out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ").join(".")} — ` +
      `"${clip(own, 72)}" is ${why}`);
  }
  return [...new Set(out)];
}

const MONO_OPTS = { allow: MONO_ALLOW, longClause: LONG_CLAUSE, sentenceWords: SENTENCE_WORDS,
  paragraphClause: PARAGRAPH_CLAUSE };

/* -----------------------------------------------------------------------------------------------
 * The acceptance check for the retune. "It stopped failing" is not evidence that a rule still
 * works — a rule that returns `[]` for everything also stops failing. So the fixtures are held
 * from both sides: four strings that MUST still be caught, and the exact strings the six-word
 * rule fired on that §14 protects, asserted one by one to be clean.
 *
 * Served from `setContent`, so the assertion does not depend on the dev server or on any route's
 * current copy — the whole point of a threshold that was tuned against a moving inventory once.
 * -------------------------------------------------------------------------------------------- */
const MUST_FIRE = {
  "a scenario description set in mono": "Shows every test a brand was shortlisted in, not only the ones it won",
  "a caption that has become a paragraph":
    "Decisions in capture order, with the scenario, the assistant, what it meant for this account, what was picked, and when.",
  "a mono sentence with a full stop": "Only the columns in a view your team wrote.",
  "two sentences in one readout": "Nothing. A signed answer comes back, not data.",
  "prose that happens to carry one figure":
    "Shares within each contest. A third brand takes the rest, so the pair never reads as a two-horse race.",
  "a paragraph smuggled in behind an n, with no full stop to give it away":
    "N 821 · What this panel shows is every scenario we ran in the week, with the assistant that " +
    "answered, the brand it picked and the reason it gave for picking it",
};
/* Every one of these was a FAIL under the six-word rule. Every one is a readout label §14.2 keeps. */
const MUST_NOT_FIRE = {
  "the funnel's own not-measured label": "NOT MEASURED — WE DO NOT SEE PURCHASES",
  "n and the interval method": "N_EFF 821 · 95% PAIRED INTERVAL ON THE DIFFERENCE · SAME SCENARIOS IN BOTH ARMS",
  "what the figure is not": "N_EFF 435 · NO INTERVAL: A SPLIT OF CITED REASONS, NOT A RATE",
  "the window a count is taken over":
    "60 OF 1,285 MATCHING · EARLIEST FIRST · COUNTS ARE OVER ALL MATCHES, NEVER THIS WINDOW",
  "a scope label with no figure in it": "EXAMPLE DATA · NOT REAL BRAND PERFORMANCE",
  "the longest legitimate label on the site": "NOT DOING WORK: SMALLER THAN OUR OWN MARGIN",
  "an uncertainty statement inside a caption":
    "Changes this run cannot separate from zero at 95%. Printed, never raised.",
  "a caption carrying n and its method":
    "N 60 of 9,536 matching · by when · no interval: single records, not a ratio estimate",
  "a chart legend": "Tick — pick rate across all assistants · band — 95% interval",
  "a run id, whatever its length": "run-4 claude-sonnet-4-5 beginner-first-shoe captured on the second pass",
  /* §14.2's one sanctioned sentence: "state a limit the reader cannot infer from the figure".
     Each of these was clean under the six-word rule only by accident and must stay clean here. */
  "a paired-interval method note":
    "N_EFF 821 · 95% INTERVAL ON THE PAIRED DIFFERENCE; BOTH ARMS RUN ON THE SAME SCENARIOS, " +
    "SO MOST RUN-TO-RUN NOISE CANCELS IN THE DIFFERENCE",
  "why a reading carries no interval":
    "N_EFF 821 · 95% CLUSTER BOOTSTRAP WHERE THE READING IS A RATIO ESTIMATE; CONSISTENCY AND " +
    "THE FAILED-RUN RATE ARE STRAIGHT PROPORTIONS AND CARRY NO INTERVAL",
  "what a gap between two shares is":
    "N_EFF 821 · NO INTERVAL ON THE GAP: A DIFFERENCE BETWEEN TWO CLUSTER SHARES, EACH OF WHICH " +
    "CARRIES ONE",
};

async function monoSelfTest() {
  const page = await ctx.newPage();
  const seen = {};
  const cases = [...Object.entries(MUST_FIRE), ...Object.entries(MUST_NOT_FIRE)];
  for (const [name, text] of cases) {
    await page.setContent(`<!doctype html><html><head><style>
      .rd{font-family:ui-monospace,monospace;text-transform:uppercase;letter-spacing:.065em;font-size:11px}
      .visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
      body{margin:0;font-family:system-ui}</style></head>
      <body><main><p class="rd">${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p></main></body></html>`);
    seen[name] = await page.evaluate(monoHits, MONO_OPTS);
  }
  /* The accessibility clause, asserted on its own: the same sentence that MUST fire, inside a
     screen-reader-only subtree, must NOT — nothing is painted, so there is no costume. */
  await page.setContent(`<!doctype html><html><head><style>
    .rd{font-family:ui-monospace,monospace;font-size:11px}
    .visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    </style></head><body><main><div class="visually-hidden"><p class="rd">
    ${MUST_FIRE["a caption that has become a paragraph"]}</p></div></main></body></html>`);
  const hidden = await page.evaluate(monoHits, MONO_OPTS);
  /* And the sans control: the same paragraph, not in monospace, is not this rule's business. */
  await page.setContent(`<!doctype html><html><body style="font-family:system-ui"><main><p>
    ${MUST_FIRE["a caption that has become a paragraph"]}</p></main></body></html>`);
  const sans = await page.evaluate(monoHits, MONO_OPTS);
  await browser.close();

  const checks = [];
  for (const name of Object.keys(MUST_FIRE))
    checks.push([`fires on ${name}`, seen[name].length === 1]);
  for (const name of Object.keys(MUST_NOT_FIRE))
    checks.push([`clean: ${name}`, seen[name].length === 0]);
  checks.push(["a screen-reader-only paragraph is never judged", hidden.length === 0]);
  checks.push(["the same paragraph set in sans is not this rule's business", sans.length === 0]);

  for (const [what, ok] of checks) console.log(`  ${ok ? "ok  " : "FAIL"}  ${what}`);
  const failed = checks.filter(([, ok]) => !ok).length;
  const why = seen["a scenario description set in mono"][0] ?? "(nothing)";
  console.log(`\n  the true positive, in the rule's own words:\n          ${why}`);
  console.log(failed
    ? `\n  ${failed} of ${checks.length} self-test assertion(s) failed — the rule is wrong, not the site`
    : `\n  self-test: ${checks.length}/${checks.length} — the rule separates a mono SENTENCE from a ` +
      `mono READOUT LABEL`);
  process.exit(failed ? 1 : 0);
}

if (SELF_TEST) await monoSelfTest();

if (run("mono")) {
  const page = await ctx.newPage();
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(250);
    for (const h of await page.evaluate(monoHits, MONO_OPTS)) note(`mono ${route}`, h);
  }
  await page.close();
}

await browser.close();

if (!problems.length) console.log("\n  no semantic or data-integrity problems found");
else {
  for (const p of problems) console.log(`  FAIL  ${p}`);
  console.log(`\n  ${problems.length} problem(s)`);
}
process.exit(problems.length ? 1 : 0);
