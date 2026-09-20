import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto("http://localhost:3000" + process.argv[2], { waitUntil: "networkidle" });
await p.waitForTimeout(900);
console.log(JSON.stringify(await p.evaluate((txt) =>
  [...document.querySelectorAll("a")]
    .filter((a) => a.textContent.trim() === txt)
    .slice(0, 2)
    .map((a) => {
      const r = a.getBoundingClientRect();
      const chain = [];
      for (let el = a.parentElement, i = 0; el && i < 4; el = el.parentElement, i++)
        chain.push(el.tagName.toLowerCase() + (el.className ? "." + String(el.className).split(" ")[0] : ""));
      return { size: `${Math.round(r.width)}x${Math.round(r.height)}`, cls: a.className || "(none)", ancestors: chain };
    }), process.argv[3]), null, 1));
await b.close();
