#!/usr/bin/env node
/**
 * Route audit in a real browser.
 *
 * Everything here exists because a previous "verification" passed while the running site was
 * throwing on every request. `tsc`, `eslint` and even `next build` all passed; the page was
 * broken. The only thing that catches that is loading the page the way a person does.
 *
 *   node tools/audit.mjs                     # every route, desktop
 *   node tools/audit.mjs --mobile            # 390x844
 *   node tools/audit.mjs --shot /index       # also write a PNG
 *   node tools/audit.mjs --only /dashboard
 */
import { chromium } from "playwright";
import { readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const argv = process.argv.slice(2);
const MOBILE = argv.includes("--mobile");
const flag = (name) => {
  const i = argv.indexOf(name);            // indexOf returns -1 when absent, and argv[0] is not
  return i === -1 ? null : argv[i + 1];    // the value of a flag that was never passed.
};
const only = flag("--only");
const shot = flag("--shot");

/** Walk app/ for page.tsx, turning dynamic segments into a real example. */
function routes(dir = "app", prefix = "") {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("_") || name === "api") continue;
    const seg = name.startsWith("(") ? "" : name;
    const here = seg ? `${prefix}/${seg}` : prefix;
    if (readdirSync(p).includes("page.tsx")) out.push(here || "/");
    out.push(...routes(p, here));
  }
  return [...new Set(out)];
}

const SAMPLES = {
  "[slug]": { "/brands": "asics", "/platforms": "chatgpt", "/intents": "daily-trainer",
              "/research": "mention-is-not-choice" },
  "[pair]": { "/compare": "asics-vs-hoka" },
  "[period]": { "/reports": "2026-w38" },
  "[id]": { "/decisions": null },
};

function resolve(route) {
  const m = route.match(/^(.*)\/(\[[^\]]+\])$/);
  if (!m) return route;
  const sample = SAMPLES[m[2]]?.[m[1]];
  return sample ? `${m[1]}/${sample}` : null;
}

const all = (only ? [only] : routes().map(resolve).filter(Boolean)).sort();

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: MOBILE ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  deviceScaleFactor: 2,
});

let failed = 0;
const rows = [];

for (const route of all) {
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" || /hydrat|Warning:|did not match/i.test(t)) errors.push(t.slice(0, 200));
  });
  page.on("pageerror", (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`));

  let status = 0, problems = [];
  try {
    const res = await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 45000 });
    status = res?.status() ?? 0;
    if (status !== 200) problems.push(`HTTP ${status}`);

    // Walk the page the way a reader does, so every scroll-triggered reveal gets its chance.
    await page.evaluate(async () => {
      const step = window.innerHeight * 0.8;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 90));
      }
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise((r) => setTimeout(r, 400));
    });
    await page.waitForTimeout(600);

    // The Next dev overlay and the build-error page both render real DOM. A 200 means nothing.
    const bad = await page.evaluate(() => {
      const t = document.body?.innerText ?? "";
      const out = [];
      if (/Module not found|Failed to compile|Unhandled Runtime Error|Parsing ecmascript/i.test(t))
        out.push("build error rendered on the page");
      for (const portal of document.querySelectorAll("nextjs-portal")) {
        const txt = portal.shadowRoot?.textContent ?? "";
        if (/Unhandled Runtime Error|Build Error|Failed to compile|Module not found|Console Error/i.test(txt))
          out.push("dev overlay is showing an error: " + txt.replace(/\s+/g, " ").slice(0, 140));
      }
      if (t.trim().length < 200) out.push(`almost no text (${t.trim().length} chars)`);
      // Anything still invisible after load is content hidden behind an animation that never ran.
      const hidden = [...document.querySelectorAll("main *")].filter((el) => {
        const s = getComputedStyle(el);
        return s.opacity === "0" && el.textContent.trim().length > 20;
      }).length;
      if (hidden) out.push(`${hidden} element(s) still invisible after scrolling the whole page`);
      // Horizontal overflow is the single most common "looks broken on my machine" bug.
      if (document.documentElement.scrollWidth > window.innerWidth + 2)
        out.push(`overflows x by ${document.documentElement.scrollWidth - window.innerWidth}px`);
      return out;
    });
    problems.push(...bad);
  } catch (e) {
    problems.push(`navigation failed: ${String(e).slice(0, 120)}`);
  }

  if (shot && route === shot) {
    mkdirSync("audit", { recursive: true });
    const f = `audit/${route.replace(/\//g, "_") || "root"}${MOBILE ? ".mobile" : ""}.png`;
    await page.screenshot({ path: f, fullPage: true });
    console.log(`  screenshot -> ${f}`);
  }

  problems.push(...errors.map((e) => `console: ${e}`));
  if (problems.length) failed++;
  rows.push({ route, status, problems });
  await page.close();
}

await browser.close();

for (const { route, status, problems } of rows) {
  if (!problems.length) { console.log(`  ok    ${status}  ${route}`); continue; }
  console.log(`  FAIL  ${status}  ${route}`);
  for (const p of problems) console.log(`          ${p}`);
}
console.log(`\n${rows.length - failed}/${rows.length} routes clean${MOBILE ? " (390px)" : " (1440px)"}`);
process.exit(failed ? 1 : 0);
