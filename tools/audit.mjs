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
 *   node tools/audit.mjs --width 1100        # any other width
 *   node tools/audit.mjs --shot /index       # also write a PNG
 *   node tools/audit.mjs --only /dashboard
 *   node tools/audit.mjs --budget            # the client-JS ceiling, measured off the wire
 *
 * `--width` is not a convenience. Running only at 1440 and 390 means the audits are blind between
 * them, and a real bug lived there: the decision stream needs 1,221px for its columns, so from a
 * 1,000px window up to about 1,260px it pushed the whole document sideways on `/decisions` and
 * `/dashboard/decisions` — a 13-inch laptop window, squarely between the two widths that were
 * being checked. Worth a pass at 1100 before believing a layout is clean.
 *
 * ---------------------------------------------------------------------------------------------
 * --budget — THE CLIENT-JS CEILING (docs/DESIGN-SYSTEM.md §10.3c)
 *
 *   /                          <=  45 KB gz
 *   every other public route   <=  18 KB gz
 *   /dashboard/*               <=  90 KB gz   (the TanStack island, dynamically imported)
 *
 * The RSC-first build is the one genuinely good thing about the current charts, and it is the kind
 * of win that is lost by attrition rather than by a decision: this system adds cmdk, NumberFlow,
 * Radix NavigationMenu, vaul, sonner and a chart-hover island, and nothing on the page says what
 * they cost. So the cost is measured off the wire, per route, the way a visitor pays it.
 *
 * WHAT IS SUBTRACTED, AND WHO SAYS SO. "App-authored" means every JS file under `/_next/` that the route
 * loads except the framework shell — and the shell is not guessed from file names, because this
 * app builds with Turbopack and every chunk is an opaque hash (`1z99mlp5cofct.js`). Next names
 * them itself in `.next/build-manifest.json` (`rootMainFiles`, `polyfillFiles`, `lowPriorityFiles`),
 * which is read here. A shared vendor chunk is NOT subtracted: the app chose the library, so the
 * library is the app's weight — on the build in this tree that is how `motion` shows up as 38.9 KB
 * gz on a single route, which is the whole reason for having a number.
 *
 * DEV IS NOT THE SHIPPED BUNDLE, AND THE TOOL SAYS SO RATHER THAN PRETENDING. Against `next dev`
 * the same route transfers ~3.5 MB of unminified chunks, HMR client and devtools; comparing that
 * to 18 KB would be theatre. When the server is a dev server the budget is measured, printed and
 * marked ADVISORY, and the gate is not applied unless `--strict` is passed. The real gate is
 * §10.2's `npm run build && npm start`, and there the numbers are the ones a visitor pays.
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, join, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";
import { allRoutes } from "./_routes.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolvePath(HERE, "..");
const BASE = process.env.AUDIT_BASE ?? "http://localhost:3000";
const argv = process.argv.slice(2);
const MOBILE = argv.includes("--mobile");
const BUDGET = argv.includes("--budget");
const STRICT = argv.includes("--strict");
const VERBOSE = argv.includes("--verbose") || argv.includes("-v");
const flag = (name) => {
  const i = argv.indexOf(name);            // indexOf returns -1 when absent, and argv[0] is not
  return i === -1 ? null : argv[i + 1];    // the value of a flag that was never passed.
};
const only = flag("--only");
const shot = flag("--shot");
const WIDTH = Number(flag("--width")) || null;

if (argv.includes("--help") || argv.includes("-h")) {
  console.log(`tools/audit.mjs — every route loaded in a real browser (${BASE})

  --mobile          390x844 instead of 1440x900
  --width <n>       any other width (1100 is the rail-collapse boundary — do not skip it)
  --only <route>    one route, exactly as _routes.mjs prints it
  --shot <route>    also write audit/<route>.png
  --budget          measure app-authored client JS per route against the §10.3c ceiling
                    (/ 45 KB gz · /dashboard/* 90 KB gz · everything else 18 KB gz)
  --strict          enforce --budget even against a dev server, where the bundles are not the
                    ones that ship. Use it to prove the gate is not a no-op, not to judge a page.
  --verbose         with --budget, the per-chunk breakdown and how each size was obtained
  --help            this`);
  process.exit(0);
}
const VIEWPORT = WIDTH
  ? { width: WIDTH, height: 900 }
  : MOBILE
    ? { width: 390, height: 844 }
    : { width: 1440, height: 900 };

const all = only ? [only] : allRoutes();

/* ---------------------------------------------------------------------------------------------
 * The client-JS budget. §10.3c.
 * ------------------------------------------------------------------------------------------ */
const CEILING = [
  [(r) => r === "/", 45, "/"],
  [(r) => r === "/dashboard" || r.startsWith("/dashboard/"), 90, "/dashboard/*"],
  [() => true, 18, "every other public route"],
];
const ceilingFor = (route) => {
  const [, kb, which] = CEILING.find(([test]) => test(route));
  return { kb, which };
};

/**
 * The framework shell, named by Next rather than inferred from file names.
 *
 * Turbopack emits `static/chunks/1z99mlp5cofct.js`; there is no `framework-*.js` to pattern-match
 * and a regex over hashes would either subtract a vendor chunk that the app chose (hiding the cost
 * of a library) or count the React runtime as app code (making the ceiling unreachable). The
 * manifest is the only honest source. Missing — a tree that has never been built — falls back to
 * the webpack-era names, and `--verbose` prints which of the two was used.
 */
const FRAMEWORK = (() => {
  try {
    const m = JSON.parse(readFileSync(join(ROOT, ".next/build-manifest.json"), "utf8"));
    const files = [...(m.rootMainFiles ?? []), ...(m.polyfillFiles ?? []),
                   ...(m.lowPriorityFiles ?? []), ...(m.devFiles ?? [])];
    const set = new Set(files.map((f) => "/_next/" + String(f).replace(/^\/+/, "")));
    if (set.size) return { has: (p) => set.has(p), from: `.next/build-manifest.json (${set.size} files)` };
  } catch { /* never built, or a manifest this version does not write */ }
  const re = /\/_next\/static\/chunks\/(webpack|main-app|main|framework|polyfills|react-refresh|turbopack)[-.]/;
  return { has: (p) => re.test(p), from: "file-name patterns (no build manifest in .next/)" };
})();

/** `next dev` ships an HMR client, the devtools bundle and unminified vendor chunks. */
const DEV_MARK = /hmr-client|react-refresh|%5Bturbopack%5D|\[turbopack\]|webpack-hmr|next-devtools|_devtools/i;

/** Only `/_next/**` JS is the app's payload; a third-party script is a different conversation. */
const isAppPayload = (pathname) => pathname.startsWith("/_next/") && /\.m?js$/.test(pathname);

/**
 * Transferred size, per chunk, deduped by path.
 *
 * `content-encoding` present → the bytes on the wire are what Playwright reports as the response
 * body size, and that is the number a visitor pays. Absent (the dev server serves the small chunks
 * raw) → the body is gzipped here at level 9, so the two cases are comparable and the report says
 * which one produced each figure.
 */
async function measureJs(seen) {
  const files = [];
  for (const [pathname, res] of seen) {
    let gz = null, raw = null, how = "unreadable";
    try {
      const body = await res.body();
      raw = body.length;
      const enc = String(res.headers()["content-encoding"] ?? "");
      if (/gzip|br|deflate|zstd/i.test(enc)) {
        const sizes = await res.request().sizes();
        gz = sizes.responseBodySize > 0 ? sizes.responseBodySize : gzipSync(body, { level: 9 }).length;
        how = sizes.responseBodySize > 0 ? `transferred (${enc})` : `gzipped here (${enc}, no size)`;
      } else {
        gz = gzipSync(body, { level: 9 }).length;
        how = "gzipped here (served raw)";
      }
    } catch (e) {
      how = `unreadable: ${String(e).slice(0, 60)}`;
    }
    files.push({ path: pathname, gz, raw, how, framework: FRAMEWORK.has(pathname) });
  }
  const app = files.filter((f) => !f.framework);
  const sum = (list) => list.reduce((n, f) => n + (f.gz ?? 0), 0);
  return {
    files,
    dev: files.some((f) => DEV_MARK.test(f.path)),
    appKb: sum(app) / 1024,
    frameworkKb: sum(files.filter((f) => f.framework)) / 1024,
    unreadable: files.filter((f) => f.gz === null).length,
  };
}

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: VIEWPORT,
  deviceScaleFactor: 2,
});

let failed = 0;
const rows = [];

let anyDev = false;
for (const route of all) {
  const page = await ctx.newPage();
  const errors = [];
  const jsSeen = new Map();
  if (BUDGET) {
    page.on("response", (res) => {
      let pathname;
      try { pathname = new URL(res.url()).pathname; } catch { return; }
      if (!isAppPayload(pathname) || jsSeen.has(pathname)) return;
      jsSeen.set(pathname, res);
    });
  }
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

  let budget = null;
  if (BUDGET && status === 200) {
    const js = await measureJs(jsSeen);
    const { kb, which } = ceilingFor(route);
    const over = js.appKb > kb + 0.05;
    anyDev = anyDev || js.dev;
    budget = { ...js, kb, which, over, enforced: over && (!js.dev || STRICT) };
    if (budget.enforced)
      problems.push(`client JS ${js.appKb.toFixed(1)} KB gz over the ${kb} KB ceiling for ` +
        `${which} (§10.3c) — ${js.files.filter((f) => !f.framework).length} app chunk(s), ` +
        `framework ${js.frameworkKb.toFixed(1)} KB gz not counted`);
  }

  if (problems.length) failed++;
  rows.push({ route, status, problems, budget });
  await page.close();
}

await browser.close();

for (const { route, status, problems, budget } of rows) {
  // An unreadable chunk is named on the line, not only under --verbose: it makes the figure a
  // FLOOR rather than the total, and a budget that quietly under-reports is worse than none.
  const js = budget
    ? `  [js ${budget.appKb.toFixed(1)}/${budget.kb} KB gz` +
      `${budget.over ? (budget.enforced ? " OVER" : " over, advisory") : ""}` +
      `${budget.unreadable ? `, ${budget.unreadable} chunk(s) unreadable so this is a floor` : ""}]`
    : "";
  if (!problems.length) console.log(`  ok    ${status}  ${route}${js}`);
  else {
    console.log(`  FAIL  ${status}  ${route}${js}`);
    for (const p of problems) console.log(`          ${p}`);
  }
  if (budget && VERBOSE) {
    console.log(`          framework ${budget.frameworkKb.toFixed(1)} KB gz, ` +
      `app-authored ${budget.appKb.toFixed(1)} KB gz, ${budget.files.length} file(s)` +
      (budget.unreadable ? `, ${budget.unreadable} unreadable` : ""));
    for (const f of budget.files.sort((a, b) => (b.gz ?? 0) - (a.gz ?? 0)))
      console.log(`            ${f.framework ? "fw " : "app"} ` +
        `${((f.gz ?? 0) / 1024).toFixed(2).padStart(8)} KB gz  ${f.path}  (${f.how})`);
  }
}

if (BUDGET) {
  const measured = rows.filter((r) => r.budget);
  const worst = measured.slice().sort((a, b) => b.budget.appKb - a.budget.appKb)[0];
  console.log(`\n  client-JS budget (§10.3c): framework subtracted from ${FRAMEWORK.from}`);
  if (worst)
    console.log(`  heaviest route: ${worst.route} at ${worst.budget.appKb.toFixed(1)} KB gz ` +
      `against a ${worst.budget.kb} KB ceiling`);
  const over = measured.filter((r) => r.budget.over);
  // In dev the manifest names prod chunk hashes the dev server never serves, so the subtraction
  // finds nothing and every chunk lands in the app column. Saying so is the point: it is the second
  // reason the dev figure is not the shipped figure, and it is invisible unless the tool says it.
  if (anyDev && measured.every((r) => r.budget.frameworkKb === 0))
    console.log(`  none of the ${FRAMEWORK.from.startsWith(".next") ? "manifest's" : "pattern's"} ` +
      `framework chunks are served in dev, so nothing was subtracted — every chunk above is ` +
      `counted,
  including React itself.`);
  if (anyDev)
    console.log(`  ADVISORY: this is a dev server — the bundles measured are unminified and carry ` +
      `the HMR client and\n  the devtools payload, so they are not what ships. ` +
      `${over.length} route(s) are over the ceiling and\n  ${STRICT ? "--strict is failing them anyway" :
        "none of them fail here. Run the gate the way §10.2 does: npm run build && npm start"}.`);
  else if (over.length) console.log(`  ${over.length} route(s) over the ceiling.`);
  else console.log(`  every measured route is inside its ceiling.`);
}

console.log(`\n${rows.length - failed}/${rows.length} routes clean (${VIEWPORT.width}px)`);
process.exit(failed ? 1 : 0);
