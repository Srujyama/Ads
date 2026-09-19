/**
 * Look at the hero and the decision field in a real browser.
 *
 * Composition cannot be judged from code. This aims a real Chromium at the running page and
 * catches the field at four points in the one gesture it makes — unsorted, two frames of the
 * sort, and settled — then writes PNGs to read.
 *
 *   node tools/_field.mjs            # desktop
 *   node tools/_field.mjs --mobile
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const MOBILE = process.argv.includes("--mobile");
const tag = MOBILE ? ".mobile" : "";
mkdirSync("audit", { recursive: true });

const b = await chromium.launch();
const p = await b.newPage({
  viewport: MOBILE ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
await p.goto("http://localhost:3000/", { waitUntil: "domcontentloaded" });

// The sort starts on arrival, so the unsorted state is only there for a moment. Catch it.
await p.waitForSelector(".field[data-ready='true']", { timeout: 15000 });
await p.screenshot({ path: `audit/f-scatter${tag}.png` });
await p.waitForTimeout(1100);
await p.screenshot({ path: `audit/f-mid${tag}.png` });
await p.waitForTimeout(2600);
await p.screenshot({ path: `audit/f-hero${tag}.png` });

const box = await p.evaluate(() => {
  const el = document.querySelector(".field");
  const r = el.getBoundingClientRect();
  const cap = document.querySelector(".field__caption")?.getBoundingClientRect();
  return {
    fieldTop: Math.round(r.top),
    fieldBottom: Math.round(r.bottom),
    captionBottom: cap ? Math.round(cap.bottom) : null,
    fold: window.innerHeight,
    docH: document.body.scrollHeight,
  };
});
console.log(JSON.stringify(box));

// The funnel, wherever it now sits.
const fy = await p.evaluate(() => {
  const el = document.querySelector(".scene");
  if (!el) return null;
  return el.getBoundingClientRect().top + window.scrollY;
});
if (fy !== null) {
  await p.evaluate((y) => window.scrollTo(0, y - 90), fy);
  await p.waitForTimeout(700);
  await p.screenshot({ path: `audit/f-funnel${tag}.png` });
}

await b.close();
