import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
const mobile = process.argv.includes("--mobile");
const routes = process.argv.slice(2).filter((a) => !a.startsWith("--"));
mkdirSync("audit", { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({
  viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});
for (const r of routes) {
  const p = await ctx.newPage();
  try {
    await p.goto("http://localhost:3000" + r, { waitUntil: "networkidle", timeout: 60000 });
    await p.waitForTimeout(2000);
    const f = `audit/${(r.replace(/\//g, "_") || "root")}${mobile ? ".m" : ""}.png`;
    await p.screenshot({ path: f });
    console.log(f);
  } catch (e) {
    console.log(`${r} FAILED: ${String(e).slice(0, 90)}`);
  }
  await p.close();
}
await b.close();
