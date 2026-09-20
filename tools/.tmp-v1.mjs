import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto("http://localhost:3000/brands/brooks", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1600);
await p.screenshot({ path: "audit/show/v1-brand.png", clip: { x: 0, y: 0, width: 1440, height: 760 } });
console.log(JSON.stringify(await p.evaluate(() => {
  const card = document.querySelector(".metrics"), body = document.body;
  return { page: getComputedStyle(body).backgroundColor,
           cardImg: getComputedStyle(card).backgroundImage.slice(0, 50),
           border: getComputedStyle(card).borderColor };
})));
await b.close();
