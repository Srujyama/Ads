import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
for (const [url, name] of [["https://linear.app", "linear"], ["https://vercel.com", "vercel"], ["https://stripe.com", "stripe"]]) {
  try {
    await p.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await p.waitForTimeout(4500);
    await p.screenshot({ path: `audit/ref3/${name}.png` });
    console.log(name, "OK", await p.title());
  } catch (e) { console.log(name, "FAILED", String(e).slice(0, 90)); }
}
await b.close();
