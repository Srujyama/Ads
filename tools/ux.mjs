#!/usr/bin/env node
/**
 * UX and bug checks that a route audit cannot see.
 *
 * `audit.mjs` loads a page and asks whether it rendered. This asks whether it *behaves*: does a
 * link land you at the top of the page you asked for, does every link go somewhere, can you see
 * what you have focused, is anything too small to tap, can you work the header without a mouse,
 * does a view you filtered survive a reload and a Back.
 *
 * It exists because a navigation bug survived every check we had. `base.css` sets
 * `scroll-behavior: smooth` on <html>; without `data-scroll-behavior="smooth"` Next's router
 * cannot tell that scroll from its own scroll-to-top, so clicking a brand in the index dropped you
 * into the middle of the brand page. Next printed a warning about it and nothing was watching.
 *
 *   node tools/ux.mjs                  # every section, 1440x900
 *   node tools/ux.mjs --mobile         # 390x844
 *   node tools/ux.mjs --only menu      # one section (nav|links|focus|keyboard|menu|state|targets)
 *   node tools/ux.mjs --help
 */
import { chromium } from "playwright";
import { allRoutes } from "./_routes.mjs";

const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const argv = process.argv.slice(2);
const MOBILE = argv.includes("--mobile");
const ONLY = (() => {
  const i = argv.indexOf("--only");
  return i === -1 ? null : argv[i + 1];
})();

if (argv.includes("--help") || argv.includes("-h")) {
  console.log(`tools/ux.mjs — behavioural checks against a running dev server (${BASE})

  --mobile        run at 390x844 instead of 1440x900
  --only <name>   run one section: nav, links, focus, keyboard, menu, state, targets
  --help          this

Sections
  nav       a link clicked from a scrolled position lands at the top of the next page
  links     every internal link resolves (no 404s)
  focus     the focus ring is visible, and no focusable element is invisible or zero-sized
  keyboard  every route has one <main> and a skip link, and the skip link moves focus into it
  menu      the header panels open under their trigger, survive the pointer travelling to them
            and dismiss; and ⌘K opens the palette, moves through matches, routes and closes
  state     sort/filter live in the URL and survive a reload, a Back and a scrolled click
  targets   tap targets that are not inline in a sentence are at least 24px (mobile only)`);
  process.exit(0);
}

const run = (name) => !ONLY || ONLY === name;

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: MOBILE ? { width: 390, height: 844 } : { width: 1440, height: 900 },
});
const problems = [];
const note = (where, what) => problems.push(`${where}\n          ${what}`);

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

/**
 * Click a link that is already on screen, using raw pointer coordinates.
 *
 * `locator.click()` scrolls its target into view first, which silently undoes the scroll position
 * the check just set up — a back-navigation check written with it "found" a 1,000px scroll-restore
 * bug that was entirely the harness scrolling the page before the click. Anything that asserts
 * about scroll position has to click where the pointer already is.
 */
/**
 * `scrollY`, without killing the run.
 *
 * `page.evaluate` throws "Execution context was destroyed" if a client navigation commits while it
 * is in flight, and an uncaught throw here took down every section after it — the full run has been
 * exiting on this rather than reporting, which is how `state` came to be the last thing anybody saw.
 * A second attempt after the load settles is enough; `null` means "could not read it", and the one
 * caller treats that as nothing to compare.
 */
async function scrollY_(page) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await page.evaluate(() => Math.round(scrollY));
    } catch {
      await page.waitForLoadState("domcontentloaded").catch(() => {});
      await page.waitForTimeout(400);
    }
  }
  return null;
}

async function clickOnScreen(page, selector) {
  const target = await page.evaluate((selector) => {
    for (const el of document.querySelectorAll(selector)) {
      const r = el.getBoundingClientRect();
      if (r.top > 120 && r.bottom < innerHeight - 40 && r.width > 8 && r.height > 8)
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, href: el.getAttribute("href") };
    }
    return null;
  }, selector);
  if (!target) return null;
  await page.mouse.click(target.x, target.y);
  return target.href;
}

// --- 1. Navigation always lands at the top ---------------------------------------------------
// The click is made from a scrolled position, because that is the case that was broken.
if (run("nav")) {
  for (const [from, linkText] of [
    ["/index", /brooks/i],
    ["/", /nike/i],
    ["/platforms", /chatgpt/i],
    ["/movers", /brooks|nike|hoka/i],
  ]) {
    const page = await ctx.newPage();
    await page.goto(BASE + from, { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo(0, Math.min(1600, document.body.scrollHeight / 2)));
    await page.waitForTimeout(250);
    const link = page.locator("main a").filter({ hasText: linkText }).first();
    if (await link.count()) {
      /*
       * Settle the scroll before clicking.
       *
       * `locator.click()` scrolls its target into view first, and since §5.6 landed there is a
       * smooth scroll to animate — so the link's box can still be moving when the click is
       * dispatched, the click lands on whatever is under the pointer by then, and this section
       * reported "click did not navigate" on a random one of its four routes about two runs in
       * three. Nothing was wrong with the page: the harness was racing an animation it had started
       * itself. The assertion below is unchanged, and it is the one that matters — where you land.
       */
      await link.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await link.click();
      /*
       * Gate on the URL, never on a stopwatch — the rule section 6 already learned and this
       * section did not. These are client transitions into dynamic routes (`/brands/[slug]`,
       * `/platforms/[slug]`), which the dev server compiles on demand: `networkidle` can resolve
       * before the router has even asked for the payload, and 700ms after that is not a compile.
       * The failure it produced — "click did not navigate" on a random one of these four routes,
       * about two runs in three, at baseline as well — was a slow compile wearing a bug's costume.
       * Next commits the URL as part of the render, so once the URL has moved the DOM has moved
       * with it, and only then is the scroll position worth reading.
       */
      await page.waitForURL((url) => new URL(url).pathname !== from, { timeout: 25000 }).catch(() => {});
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(700);
      const y = await page.evaluate(() => Math.round(window.scrollY));
      const to = new URL(page.url()).pathname;
      if (to === from) note(`nav ${from}`, `click did not navigate (still ${to})`);
      else if (y > 4) note(`nav ${from} -> ${to}`, `landed at scrollY ${y}px instead of the top`);
    }
    await page.close();
  }
}

// --- 2. No link points at a page that does not exist -----------------------------------------
if (run("links")) {
  const page = await ctx.newPage();
  const seen = new Set();
  for (const route of ["/", "/index", "/platforms", "/decisions", "/methodology", "/about",
                       "/partners", "/developers", "/reports", "/research", "/movers",
                       "/intents", "/compare", "/badges", "/dashboard"]) {
    await page.goto(BASE + route, { waitUntil: "networkidle" });
    const hrefs = await page.evaluate(() =>
      [...document.querySelectorAll("a[href^='/']")].map((a) => a.getAttribute("href")));
    for (const h of hrefs) {
      const clean = h.split("#")[0];
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      const res = await page.request.get(BASE + clean);
      if (res.status() >= 400) note(`link ${clean}`, `HTTP ${res.status()}, linked from ${route}`);
    }
  }
  await page.close();
  console.log(`  checked ${seen.size} distinct internal links`);
}

// --- 3. Focus is visible, and nothing focusable is invisible ----------------------------------
if (run("focus")) {
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  /*
   * A ring is a ring whether it is painted with `outline` or with `box-shadow`. This check read
   * `outline` alone and failed the whole site, because `@utility interactive` (globals.css) rings
   * with `outline: none; box-shadow: var(--shadow-focus)` — two spreads, the page colour then the
   * accent, so the ring survives on a coloured ground the way an outline does not.
   *
   * The wait is not politeness. `interactive` transitions `box-shadow` over 140ms, and a computed
   * read taken in the same task as `.focus()` catches the transition at t=0, where both layers are
   * still `transparent 0 0 0 0` — the ring measures as absent while it is in fact arriving.
   */
  await page.evaluate(() => document.querySelector("main a, main button")?.focus());
  await page.waitForTimeout(400);
  const focus = await page.evaluate(() => {
    const el = document.querySelector("main a, main button");
    if (!el) return null;
    const s = getComputedStyle(el);
    const outlined = s.outlineStyle !== "none" && s.outlineWidth !== "0px";
    // A spread of 0 paints nothing, and a fully transparent layer paints nothing either.
    const shadowed = s.boxShadow !== "none" && /\b[1-9]\d*px\s*$|\b[1-9]\d*px[,)]/.test(s.boxShadow)
      && !/^(?:oklab\(0 0 0 \/ 0\)|rgba\(0, 0, 0, 0\))[^,]*(?:,\s*(?:oklab\(0 0 0 \/ 0\)|rgba\(0, 0, 0, 0\))[^,]*)*$/.test(s.boxShadow);
    return { ring: outlined || shadowed, outline: `${s.outlineStyle} ${s.outlineWidth}`, boxShadow: s.boxShadow };
  });
  if (focus && !focus.ring)
    note("focus", `the first interactive element shows no focus ring when focused (outline: ${focus.outline}, box-shadow: ${focus.boxShadow})`);
  await page.close();

  /*
   * A focus stop you cannot see is a focus stop that has vanished. Anything in the tab order must
   * have a box; anything clipped to a pixel must not be in the tab order at all.
   */
  const page2 = await ctx.newPage();
  for (const route of ROUTES) {
    await page2.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page2.waitForTimeout(400);
    const bad = await page2.evaluate(() => {
      const out = [];
      const sel = "a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])";
      for (const el of document.querySelectorAll(sel)) {
        // The Next dev overlay mounts a zero-sized custom element; it is not part of the site.
        if (el.closest("nextjs-portal") || el.tagName === "NEXTJS-PORTAL") continue;
        // `checkVisibility` walks ancestors; reading the element's own computed display does not.
        // Below 62rem the desktop nav sits inside `.nav { display: none }`, so its 19 links each
        // reported "zero-sized but focusable" on every route — they are in a display:none subtree
        // and are not focusable at all. That false positive fired 19x per page at 390px.
        if (!el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: false })) continue;
        const r = el.getBoundingClientRect();
        const clipped = !!el.closest(".visually-hidden");
        if (clipped && !el.matches(".skip"))
          out.push(`clipped but focusable: ${el.tagName}.${String(el.className || "").slice(0, 24)}`);
        else if (!clipped && (r.width < 1 || r.height < 1))
          out.push(`zero-sized but focusable: ${el.tagName}.${String(el.className || "").slice(0, 24)}`);
      }
      return [...new Set(out)].slice(0, 4);
    });
    for (const b of bad) note(`focus ${route}`, b);
  }
  await page2.close();
}

// --- 4. Keyboard: a landmark to skip to, and a skip link that actually gets you there ----------
/*
 * Every public route puts a wordmark, five nav links, two mega-menus and two masthead actions
 * ahead of the h1, which is why `.skip` exists. The dashboard puts twelve rail links ahead of its
 * content and has neither the link nor the `<main>` to aim it at, so a keyboard user pays for the
 * rail on all nine routes. Nothing we had looked at the dashboard's chrome at all.
 */
if (run("keyboard")) {
  const page = await ctx.newPage();
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    const shape = await page.evaluate(() => ({
      mains: document.querySelectorAll("main").length,
      skips: document.querySelectorAll("a.skip, a[href='#main']").length,
      h1s: document.querySelectorAll("h1").length,
      navs: document.querySelectorAll("nav").length,
      links: document.querySelectorAll("header a[href], aside a[href], .term__rail a[href]").length,
    }));
    if (shape.mains !== 1) note(`keyboard ${route}`, `${shape.mains} <main> landmark(s); a screen reader has nothing to jump to`);
    if (shape.skips !== 1) note(`keyboard ${route}`, `${shape.skips} skip link(s); everything before the h1 has to be tabbed through`);
    if (shape.h1s !== 1) note(`keyboard ${route}`, `${shape.h1s} <h1>`);
    if (shape.navs === 0)
      note(`keyboard ${route}`, `${shape.links} links of site navigation and no <nav> landmark — listing landmarks gives you no way to reach it`);
  }

  /*
   * A link to a non-focusable target moves the scroll but not the focus. Chrome rescues the next
   * Tab through the sequential focus navigation starting point; a screen reader's cursor and
   * Safari do not follow, so the link announces itself and then does nothing you can hear.
   */
  await page.goto(BASE + "/index", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  await page.keyboard.press("Tab");
  const first = await page.evaluate(() => document.activeElement?.className ?? "");
  if (!/skip/.test(first)) note("keyboard skip link", `the first Tab stop is .${first || "(body)"}, not the skip link`);
  else {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
    const landed = await page.evaluate(() => {
      const el = document.activeElement;
      const main = document.querySelector("main");
      return { tag: el?.tagName ?? "none", inMain: !!(main && el && (el === main || main.contains(el))) };
    });
    if (!landed.inMain)
      note("keyboard skip link", `after activating it focus is on <${landed.tag.toLowerCase()}>, not inside <main> — add tabIndex={-1} to the target`);
  }

  /*
   * `html { scroll-behavior: smooth }` applies to the scroll the browser performs when focus moves,
   * so Tab hands focus to something the page has not finished scrolling to. Measured at a fast but
   * human cadence: at 200ms between presses it keeps up; back-to-back it does not.
   */
  for (const route of ["/index", "/dashboard"]) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);
    let lagging = null, stranded = null;
    for (let i = 0; i < 34; i++) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(180);
      const read = () => page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body || el.closest("nextjs-portal")) return null;
        const r = el.getBoundingClientRect();
        /*
         * "Covered by the sticky masthead" has to be hit-tested, not measured. `.skip` overlaps the
         * masthead's box by design and sits a z-index above it, so geometry alone calls the one
         * control built for this exactly wrong.
         */
        const top = document.elementFromPoint(
          Math.min(innerWidth - 1, Math.max(1, r.left + r.width / 2)),
          Math.min(innerHeight - 1, Math.max(1, r.top + r.height / 2)));
        // The Next dev overlay floats its own button over the corner of the page. It is not shipped.
        const real = top && !top.closest("nextjs-portal") && top.tagName !== "NEXTJS-PORTAL" ? top : null;
        const covered = r.top >= 0 && r.bottom <= innerHeight && real && !el.contains(real) && real !== el;
        return {
          off: Math.max(Math.round(r.bottom - innerHeight), Math.round(-r.bottom)),
          half: Math.round(innerHeight / 2),
          /*
           * `className` on an SVG element is an SVGAnimatedString, not a string, so the old
           * `String(real.className)` printed the literal "[object SVGAnimatedString]" — which is
           * how this check reported an occluder nobody could then identify or find by hand.
           * `.baseVal` is the string; `id` is the fallback, because most of our chart marks carry
           * one and no class at all.
           */
          covered: covered
            ? `${real.tagName.toLowerCase()}${(() => {
                const c = real.className;
                const name = typeof c === "string" ? c : c && c.baseVal ? c.baseVal : "";
                if (name) return `.${name.slice(0, 24)}`;
                return real.id ? `#${real.id.slice(0, 24)}` : "";
              })()}`
            : null,
          txt: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 26),
        };
      });

      const soon = await read();
      if (!soon) continue;
      if (soon.covered) note(`keyboard ${route}`, `focus stop "${soon.txt}" is on screen but covered by ${soon.covered}`);
      // More than half a screen away a third of a second after the key, because the browser is
      // still animating the scroll it was asked for.
      if (soon.off > soon.half && (!lagging || soon.off > lagging.off)) lagging = soon;

      await page.waitForTimeout(320);
      const settled = await read();
      if (settled && settled.off > 2 && (!stranded || settled.off > stranded.off)) stranded = settled;
    }
    if (stranded)
      note(`keyboard ${route}`, `focus stop "${stranded.txt}" is still ${stranded.off}px out of sight half a second after Tab`);
    else if (lagging)
      note(`keyboard ${route}`, `focus stop "${lagging.txt}" is ${lagging.off}px out of sight 180ms after Tab and only arrives later — html { scroll-behavior: smooth } animates the scroll the browser performs when focus moves, so for a third of a second you cannot see what you have focused`);
  }
  await page.close();
}

// --- 5. The header menu panels -----------------------------------------------------------------
/*
 * The masthead's two panels are `@radix-ui/react-navigation-menu` now, not `:hover` on
 * `.nav__item`, so what has to be asserted has changed with them. Radix MOUNTS a panel on open
 * rather than transitioning its `visibility`, which is why this looks for the panel's existence and
 * box rather than a computed `visibility` — a check written against the old CSS read `null` off a
 * closed item and crashed the run.
 *
 * What still has to be true is everything the hand-rolled version existed to fix: the panel opens
 * under the trigger it belongs to, it is not clipped, the pointer can travel from the bar to the
 * panel without it closing on the way (the gap is padding inside `Content` for exactly this
 * reason), and a keyboard can open it, get into it and — the one a stylesheet could never express
 * — dismiss it.
 */
const PANEL_TRIGGER = "[data-nav-item] button[aria-expanded]";

if (run("menu") && !MOBILE) {
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);

  /** Geometry of the i-th panel trigger and of its panel, if the panel is open. */
  const shape = (i) => page.evaluate((i) => {
    const items = [...document.querySelectorAll("[data-nav-item]")]
      .filter((el) => el.querySelector("button[aria-expanded]"));
    const item = items[i];
    if (!item) return null;
    const panel = item.querySelector("[data-nav-panel]");
    const r = item.getBoundingClientRect();
    const base = {
      expanded: item.querySelector("button[aria-expanded]").getAttribute("aria-expanded"),
      trigger: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
      item: { l: r.left, r: r.right },
    };
    if (!panel) return { ...base, open: false };
    const p = panel.getBoundingClientRect();
    return {
      ...base,
      open: p.height > 0 && getComputedStyle(panel).visibility !== "hidden",
      /** Anchoring, not centring: how far the panel's leading edge is from its trigger's. */
      offAnchor: Math.round(p.left - r.left),
      covers: p.left <= r.left + r.width / 2 && p.right >= r.left + r.width / 2,
      clipped: p.left < 0 || p.right > innerWidth,
      overflows: document.documentElement.scrollWidth > innerWidth + 2,
      panel: { l: p.left, r: p.right, t: p.top },
      links: panel.querySelectorAll("a[href]").length,
    };
  }, i);

  const count = await page.locator(PANEL_TRIGGER).count();
  if (count === 0) note("menu", `no ${PANEL_TRIGGER} in the header at desktop width`);

  for (let i = 0; i < count; i++) {
    const trigger = page.locator(PANEL_TRIGGER).nth(i);
    const label = (await trigger.textContent())?.trim().replace(/\s+/g, " ") ?? `#${i}`;
    await trigger.hover();
    await page.waitForTimeout(450);

    const geo = await shape(i);
    if (!geo?.open) { note(`menu "${label}"`, "panel does not open on hover"); continue; }
    if (geo.expanded !== "true")
      note(`menu "${label}"`, `the panel is open and its trigger reports aria-expanded="${geo.expanded}"`);
    if (geo.links === 0) note(`menu "${label}"`, "the open panel contains no links");
    if (Math.abs(geo.offAnchor) > 24)
      note(`menu "${label}"`, `panel's leading edge is ${geo.offAnchor}px from its trigger's`);
    if (!geo.covers)
      note(`menu "${label}"`, "panel does not sit under the trigger it belongs to");
    if (geo.clipped) note(`menu "${label}"`, "panel is clipped by the viewport edge");
    if (geo.overflows) note(`menu "${label}"`, "opening the panel gives the document horizontal overflow");

    // Walk the pointer from the trigger to three points along the panel's top edge. A gap the
    // pointer crosses with nothing under it closes the panel while you are reaching for it.
    for (const [name, x] of [["left edge", geo.panel.l + 14],
                             ["centre", (geo.panel.l + geo.panel.r) / 2],
                             ["right edge", geo.panel.r - 14]]) {
      await trigger.hover();
      await page.waitForTimeout(300);
      let lost = null;
      const STEPS = 24;
      for (let s = 0; s <= STEPS; s++) {
        /*
         * AN L, NOT A DIAGONAL. Interpolating straight from the trigger to the panel's far corner
         * cuts across the bar row, and at 1440 that path crosses whatever sits next to the trigger
         * at y=66 — which used to be another panelled item (hand-over, allowed) and is now
         * `Research`, a plain link. Reported as "the menu closes before it gets there"; measured by
         * hand, closing there is CORRECT, because the pointer is on Research.
         * A reader reaching into a panel drops into it first and then moves along it, so the walk
         * now does the same: the first third goes straight down through the 8px gap into the
         * panel, the rest travels horizontally inside it. That still catches the failure this
         * exists to catch — dead space between bar and panel, or a panel that closes while the
         * pointer is inside it — and stops asserting a path nobody takes.
         */
        const DROP = 0.34;
        const t = s / STEPS;
        const py = geo.trigger.y + (geo.panel.t + 12 - geo.trigger.y) * Math.min(1, t / DROP);
        const px = t <= DROP ? geo.trigger.x : geo.trigger.x + (x - geo.trigger.x) * ((t - DROP) / (1 - DROP));
        await page.mouse.move(px, py);
        if (!lost) {
          const orphan = await page.evaluate(([i, x, y]) => {
            const items = [...document.querySelectorAll("[data-nav-item]")]
              .filter((el) => el.querySelector("button[aria-expanded]"));
            const item = items[i];
            const under = document.elementFromPoint(x, y);
            const held = under && item && (item.contains(under) || under === item);
            return held ? null : (under ? `${under.tagName.toLowerCase()}.${String(under.className || "").slice(0, 18)}` : "nothing");
          }, [i, px, py]);
          if (orphan) lost = { x: Math.round(px), y: Math.round(py), under: orphan };
        }
      }
      await page.waitForTimeout(300);
      const arrived = await shape(i);
      /*
       * Moving along the bar switches panels, here as on every mega-menu ever shipped: a path to
       * this panel's far corner crosses the trigger next door at bar height, and that trigger
       * opens its own panel. So a target outside this trigger's own horizontal span is allowed to
       * hand the menu over — what is never allowed is arriving with NO menu open, which is the
       * "reaching for it and finding it gone" failure this walk exists to catch.
       */
      const insideOwnSpan = x >= geo.item.l && x <= geo.item.r;
      const anyOpen = await page.evaluate(() =>
        [...document.querySelectorAll("[data-nav-panel]")].some((el) => el.getBoundingClientRect().height > 0));
      const held = arrived?.open || (anyOpen && !insideOwnSpan);
      if (!held)
        note(`menu "${label}"`, `moving the pointer to the panel's ${name} closes the menu before it gets there` +
          (lost ? ` — at (${lost.x}, ${lost.y}) it is over ${lost.under}, which is outside the menu` : ""));
    }
  }

  // The keyboard path: open it, get into it, and get out of it again.
  if (count > 0) {
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(700);
    await page.locator(PANEL_TRIGGER).first().focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(350);
    if (!(await shape(0))?.open) note("menu keyboard", "Enter on the trigger does not open the panel");
    else {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(250);
      const inPanel = await page.evaluate(() => !!document.activeElement?.closest("[data-nav-panel]"));
      if (!inPanel) note("menu keyboard", "Tab from the trigger skips past the open panel's links");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(350);
      if ((await shape(0))?.open)
        note("menu keyboard", "Escape does not close the panel; the only way out is to tab through all of it");
    }
  }
  await page.close();
}

// --- 5b. ⌘K opens the palette, and the palette routes -------------------------------------------
/*
 * This replaces the `BrandSearch` check, and the thing it was checking is why that component is
 * gone: it declared `role="combobox"`, flipped `aria-expanded` to true as soon as it had a match,
 * rendered its matches as `role="option"` — and handled neither ArrowDown nor Escape, with its
 * submit button sitting between the field and the first suggestion in the tab order. It announced
 * an affordance it did not have.
 *
 * ⌘K is the navigation now (§8.1), so the contract is larger and simpler: the palette opens from
 * the keyboard, it matches what you type, Down moves through the matches, Enter goes there, and
 * Escape leaves without going anywhere.
 */
if (run("menu")) {
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);

  await page.keyboard.press("ControlOrMeta+k");
  await page.waitForTimeout(400);

  const input = page.locator("input[cmdk-input]");
  if (!(await input.count())) note("palette", "⌘K does not open the command palette");
  else {
    await page.keyboard.type("hoka", { delay: 50 });
    await page.waitForTimeout(350);
    const state = await page.evaluate(() => {
      const el = document.querySelector("input[cmdk-input]");
      const options = [...document.querySelectorAll("[role='option']")];
      return {
        role: el.getAttribute("role"),
        expanded: el.getAttribute("aria-expanded"),
        activedescendant: el.getAttribute("aria-activedescendant"),
        active: document.querySelector("[role='option'][aria-selected='true']")?.id ?? null,
        options: options.length,
        first: options[0]?.textContent?.trim().slice(0, 32) ?? null,
      };
    });
    if (state.options === 0) note("palette", '"hoka" matches nothing in the index');
    else {
      if (state.role === "combobox" && state.expanded !== "true")
        note("palette", `${state.options} option(s) are rendered but aria-expanded is "${state.expanded}"`);
      if (!state.active)
        note("palette", "no option is marked active, so Enter has nothing to commit to");

      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(200);
      const moved = await page.evaluate(() =>
        document.querySelector("[role='option'][aria-selected='true']")?.id ?? null);
      if (state.options > 1 && moved === state.active)
        note("palette", `ArrowDown does not move through ${state.options} option(s)`);

      // Escape leaves without navigating, which is the half a combobox usually gets wrong.
      const wasAt = new URL(page.url()).pathname;
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      if (await page.locator("input[cmdk-input]").count()) note("palette", "Escape does not close the palette");
      if (new URL(page.url()).pathname !== wasAt) note("palette", "Escape navigated somewhere");

      // And the whole point: it routes.
      await page.keyboard.press("ControlOrMeta+k");
      await page.waitForTimeout(350);
      await page.keyboard.type("hoka", { delay: 50 });
      await page.waitForTimeout(350);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1600);
      const landed = new URL(page.url()).pathname;
      if (landed === wasAt) note("palette", `Enter on a match did not navigate (still ${landed})`);
      else if (!/^\/brands\//.test(landed))
        note("palette", `Enter on the "hoka" match went to ${landed} rather than a brand record`);
      if (await page.locator("input[cmdk-input]").count())
        note("palette", "the palette is still open on the page it navigated to");
    }
  }
  await page.close();
}

// --- 6. Every view has its own URL, and that URL survives a reload and a Back -------------------
/*
 * The site's own copy promises this. It holds for the index and the decisions stream today, and
 * this is what stops a client-state refactor from quietly taking it away.
 */
if (run("state")) {
  const page = await ctx.newPage();
  const firstBrand = () => page.evaluate(() =>
    document.querySelector("main table tbody tr td strong")?.textContent?.trim() ?? null);

  /*
   * Gate on the URL, never on a stopwatch.
   *
   * These controls are `<Link>`s, so a click is a client transition, and in dev the route it
   * transitions to is compiled on demand — the first click on a filter can take several seconds
   * before Next commits. A fixed 1200ms wait therefore measured the *unfiltered* table and
   * reported two failures ("the URL did not change", "48/60 rows are not Claude") that were one
   * slow compile wearing two costumes; the filter itself was correct at every point. Next commits
   * the URL as part of the render, so once the URL has moved the DOM has moved with it.
   */
  const committed = async (predicate, ms = 20000) => {
    try {
      await page.waitForURL(predicate, { timeout: ms });
      return true;
    } catch {
      return false;
    }
  };

  await page.goto(BASE + "/index", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const baseline = await firstBrand();
  const chip = page.locator("main a").filter({ hasText: /^Consistency$/ }).first();
  if (!(await chip.count())) note("state /index", "no Consistency sort control found");
  else {
    await chip.click();
    const moved = await committed((url) => url.search.length > 0);
    await page.waitForTimeout(250);
    const sorted = await firstBrand();
    if (!moved) note("state /index", `sorting did not change the URL (${new URL(page.url()).pathname})`);
    if (sorted === baseline) note("state /index", "sorting by Consistency did not change the table's first row");
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);
    if ((await firstBrand()) !== sorted) note("state /index", "a reload of the sorted URL does not reproduce the sorted table");
    /*
     * Back is the one navigation where the URL does NOT arrive with the DOM.
     *
     * A `<Link>` click is a transition Next commits as one unit, which is why gating on the URL is
     * enough everywhere above. Browser Back is not: the History API restores the URL synchronously
     * on `popstate`, and only then does the router fetch the RSC payload for it — `staleTimes.
     * dynamic` is 0 by default in this version, so `/index` is refetched rather than replayed from
     * the client cache. Measured here in dev: the URL clears immediately and the table is still
     * the sorted one 250ms later, then becomes the default ranking at ~2.7s.
     *
     * So this waits for the DOM, with the URL as the precondition. It still fails if Back leaves
     * you on the sorted ranking — it just no longer fails because a 250ms stopwatch expired while
     * a dev-mode round trip was in flight.
     */
    await page.goBack();
    await committed((url) => url.search.length === 0);
    const restored = await page
      .waitForFunction(
        (want) => document.querySelector("main table tbody tr td strong")?.textContent?.trim() === want,
        baseline,
        { timeout: 10000 },
      )
      .then(() => true, () => false);
    if (!restored)
      note("state /index",
        `Back from a sorted view does not return the default ranking (still "${await firstBrand()}" after 10s)`);
  }

  await page.goto(BASE + "/decisions", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const claude = page.locator("main a").filter({ hasText: /^Claude$/ }).first();
  if (await claude.count()) {
    await claude.click();
    if (!(await committed((url) => url.searchParams.has("platform"))))
      note("state /decisions", "filtering by assistant did not change the URL");
    await page.waitForTimeout(250);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll("main table tbody tr")].map((r) => r.innerText));
    const wrong = rows.filter((r) => !/claude/i.test(r)).length;
    if (rows.length === 0) note("state /decisions", "the filtered stream is empty");
    else if (wrong) note("state /decisions", `${wrong}/${rows.length} rows in the Claude view are not Claude`);
  } else note("state /decisions", "no Claude filter control found");

  /*
   * Scroll down a long list, open a record, come back. Losing your place in a 60-row stream is the
   * difference between a table you can work through and one you have to restart.
   */
  for (const [route, sel] of [["/index", "main a[href^='/brands/']"],
                              ["/decisions", "main a[href^='/decisions/']"]]) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    /*
     * Wait for the LIST, not for a stopwatch. A fixed 1100ms is enough on an idle dev server and
     * is not enough while it is compiling — under a parallel audit this check reported "Back
     * restored scrollY 419, not 2000" on /decisions, and the same traversal driven by hand
     * restored 1500 of 1500 on three routes in a row. A scroll assertion made before the rows
     * exist is measuring the compiler, and a check that cries wolf is one nobody reads.
     */
    await page
      .waitForFunction(
        () => document.querySelectorAll("main table tbody tr").length > 5 &&
          document.documentElement.scrollHeight > innerHeight + 2000,
        { timeout: 15000 },
      )
      .catch(() => {});
    await page.evaluate(() => scrollTo(0, 2000));
    await page.waitForTimeout(700);
    const before = await scrollY_(page);
    const href = await clickOnScreen(page, sel);
    if (!href) continue;
    await page.waitForTimeout(1500);
    await page.goBack();
    await page.waitForTimeout(1800);
    const after = await scrollY_(page);
    if (before !== null && after !== null && Math.abs(after - before) > 80)
      note(`state ${route}`, `Back from ${href} restored scrollY ${after}, not ${before} — you lose your place in the list`);
  }
  await page.close();
}

// --- 7. Tap targets ----------------------------------------------------------------------------
/*
 * WCAG 2.5.8 exempts a link sitting inside a sentence, so "any link under 24px" is noise — the
 * homepage check that shipped first only looked at `/` and therefore never saw the real ones. A
 * control gets flagged when it is *not* inline: nothing else in its parent is text.
 */
if (run("targets") && MOBILE) {
  const page = await ctx.newPage();
  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    const small = await page.evaluate(() => {
      const groups = new Map();
      for (const el of document.querySelectorAll("a[href], button, input, select")) {
        if (el.closest("nextjs-portal") || el.closest(".visually-hidden")) continue;
        // `checkVisibility` walks ancestors; reading the element's own computed display does not.
        // Below 62rem the desktop nav sits inside `.nav { display: none }`, so its 19 links each
        // reported "zero-sized but focusable" on every route — they are in a display:none subtree
        // and are not focusable at all. That false positive fired 19x per page at 390px.
        if (!el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: false })) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        if (r.height >= 24 && r.width >= 24) continue;

        /*
         * WCAG 2.5.8's inline exception covers a link "in a sentence or block of text", which is
         * the prose block it sits in — not its immediate parent, because a link wrapped in a
         * <span> inside a <p> has no sibling text at all. A table cell is never a sentence: a cell
         * you tap to open a record is a target however much text shares the cell with it.
         */
        const block = el.closest("p, li, dd, figcaption, blockquote, h1, h2, h3, h4, h5, h6");
        const around = block
          ? (block.textContent || "").trim().length - (el.textContent || "").trim().length
          : 0;
        if (block && around > 12) continue;

        const key = `${el.tagName}.${String(el.className || "").slice(0, 26) || "(no class)"}`;
        const g = groups.get(key) ?? { key, n: 0, size: "", example: "" };
        g.n++;
        g.size = `${Math.round(r.width)}x${Math.round(r.height)}`;
        g.example = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 24);
        groups.set(key, g);
      }
      return [...groups.values()];
    });
    for (const g of small)
      note(`targets ${route}`, `${g.n}x ${g.key} at ${g.size} ("${g.example}") — under the 24px minimum and not inline in a sentence`);
  }
  await page.close();
}

await browser.close();

if (!problems.length) console.log(`\n  no UX problems found${MOBILE ? " (390px)" : " (1440px)"}`);
else {
  for (const p of problems) console.log(`  FAIL  ${p}`);
  console.log(`\n  ${problems.length} problem(s)${MOBILE ? " (390px)" : " (1440px)"}`);
}
process.exit(problems.length ? 1 : 0);
