/**
 * Look at the hero and the decision field in a real browser.
 *
 * Composition cannot be judged from code. This aims a real Chromium at the running page, scrolls
 * to the points where the field is scattered / half-resolved / settled, and writes PNGs to read.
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
await p.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await p.waitForTimeout(2200);

// 1. The hero as it lands.
await p.screenshot({ path: `audit/f-hero${tag}.png` });

// Where does the field sit, and how far do we have to scroll to resolve it?
const box = await p.evaluate(() => {
  const el = document.querySelector(".field");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top + window.scrollY, height: r.height, docH: document.body.scrollHeight };
});
console.log(JSON.stringify(box));

if (box) {
  // 2. Scattered: the field just entering view.
  await p.evaluate((y) => window.scrollTo(0, y), Math.max(0, box.top - 700));
  await p.waitForTimeout(1400);
  await p.screenshot({ path: `audit/f-scatter${tag}.png` });

  // 3. Half resolved.
  await p.evaluate((y) => window.scrollTo(0, y), Math.max(0, box.top - 240));
  await p.waitForTimeout(1400);
  await p.screenshot({ path: `audit/f-mid${tag}.png` });

  // 4. Settled: the field pushed to the top of the viewport.
  await p.evaluate((y) => window.scrollTo(0, y), box.top + box.height * 0.35);
  await p.waitForTimeout(1600);
  await p.screenshot({ path: `audit/f-settled${tag}.png` });
}

await b.close();
