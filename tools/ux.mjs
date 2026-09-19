#!/usr/bin/env node
/**
 * UX and bug checks that a route audit cannot see.
 *
 * `audit.mjs` loads a page and asks whether it rendered. This asks whether it *behaves*: does a
 * link land you at the top of the page you asked for, does every link go somewhere, can you see
 * what you have focused, is anything too small to tap.
 *
 * It exists because a navigation bug survived every check we had. `base.css` sets
 * `scroll-behavior: smooth` on <html>; without `data-scroll-behavior="smooth"` Next's router
 * cannot tell that scroll from its own scroll-to-top, so clicking a brand in the index dropped you
 * into the middle of the brand page. Next printed a warning about it and nothing was watching.
 */
import { chromium } from "playwright";

const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const MOBILE = process.argv.includes("--mobile");

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: MOBILE ? { width: 390, height: 844 } : { width: 1440, height: 900 },
});
const problems = [];
const note = (where, what) => problems.push(`${where}\n          ${what}`);

// --- 1. Navigation always lands at the top ---------------------------------------------------
// The click is made from a scrolled position, because that is the case that was broken.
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
    await link.click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(700);
    const y = await page.evaluate(() => Math.round(window.scrollY));
    const to = new URL(page.url()).pathname;
    if (to === from) note(`nav ${from}`, `click did not navigate (still ${to})`);
    else if (y > 4) note(`nav ${from} -> ${to}`, `landed at scrollY ${y}px instead of the top`);
  }
  await page.close();
}

// --- 2. No link points at a page that does not exist -----------------------------------------
{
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

// --- 3. Focus is visible, and tap targets are reachable ---------------------------------------
{
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const focus = await page.evaluate(() => {
    const el = document.querySelector("main a, main button");
    if (!el) return null;
    el.focus();
    const s = getComputedStyle(el);
    return { outline: s.outlineStyle, width: s.outlineWidth };
  });
  if (focus && (focus.outline === "none" || focus.width === "0px"))
    note("focus", "the first interactive element shows no focus ring when focused");

  if (MOBILE) {
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("a, button")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.height < 24 || r.width < 24);
        })
        .map((el) => `${el.tagName}.${(el.className || "").toString().slice(0, 20)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`)
        .slice(0, 6));
    if (small.length) note("tap targets", `below 24px: ${small.join(", ")}`);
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
