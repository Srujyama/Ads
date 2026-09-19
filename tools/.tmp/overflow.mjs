import { chromium } from "playwright";
const route = process.argv[2] ?? "/platforms/chatgpt";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto("http://localhost:3000" + route, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
const out = await page.evaluate(() => {
  const vw = window.innerWidth;
  const res = [];
  const walk = (el, depth) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const over = Math.round(r.right - vw);
    if (over > 1) {
      res.push({ depth, tag: el.tagName.toLowerCase(),
        cls: typeof el.className === "string" ? el.className.slice(0, 70) : "",
        left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), over,
        text: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 45) });
    }
    // do not descend into clipping containers: their children cannot extend the page
    if (cs.overflowX !== "visible") return;
    for (const c of el.children) walk(c, depth + 1);
  };
  walk(document.body, 0);
  return { vw, doc: document.documentElement.scrollWidth, res };
});
console.log("viewport", out.vw, "doc scrollWidth", out.doc);
for (const r of out.res)
  console.log(`${"  ".repeat(r.depth)}OVER ${r.over}  <${r.tag} class="${r.cls}"> l=${r.left} r=${r.right} w=${r.w}  "${r.text}"`);
await browser.close();
