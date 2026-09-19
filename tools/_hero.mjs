import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
// Any element whose painted box is smaller than its own text wants to be is being clipped.
const clipped = await p.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("h1, h1 *, .display-1, .display-1 *, .tr-mask, .tr-word")) {
    const cs = getComputedStyle(el);
    if (cs.overflow === "hidden" || cs.overflowY === "hidden") {
      const r = el.getBoundingClientRect();
      if (el.scrollHeight > Math.ceil(r.height) + 1)
        out.push({ cls: el.className || el.tagName, boxH: +r.height.toFixed(1), needsH: el.scrollHeight, cut: el.scrollHeight - Math.round(r.height) });
    }
  }
  const h1 = document.querySelector("h1");
  return { clipped: out, h1: h1 && { text: h1.innerText.slice(0, 60), ...h1.getBoundingClientRect().toJSON() } };
});
console.log(JSON.stringify(clipped, null, 2).slice(0, 1400));
await p.screenshot({ path: "audit/hero.png", clip: { x: 0, y: 150, width: 1440, height: 700 } });
await b.close();
