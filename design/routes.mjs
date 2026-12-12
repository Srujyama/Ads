#!/usr/bin/env node
// Every page answers 200 with a headline, and every link on it to this site leads somewhere.
//
//   node design/routes.mjs                      all pages, against http://127.0.0.1:3100
//   node design/routes.mjs /developers /pilot   only these pages
//   node design/routes.mjs http://host:port     another server
//
// A link is dead when it answers 404, 5xx or nothing. 405 is alive: an API route that only takes POST.
const args = process.argv.slice(2);
const base = (args[0]?.startsWith("http") ? args.shift() : "http://127.0.0.1:3100").replace(/\/+$/, "");

export const PAGES = [
  "/",
  "/lab",
  "/brands",
  "/retailers",
  "/publishers",
  "/agents",
  "/how-it-works",
  "/developers",
  "/security",
  "/faq",
  "/company",
  "/privacy",
  "/sources",
  "/pricing",
  "/changelog",
  "/audit",
  "/doors",
  "/pilot",
];

const routes = args.length ? args : PAGES;
const statuses = new Map();
const status = (path) => {
  if (!statuses.has(path)) {
    statuses.set(
      path,
      fetch(base + path, { redirect: "follow" })
        .then((r) => r.status)
        .catch(() => 0),
    );
  }
  return statuses.get(path);
};

let failed = 0;
for (const route of routes) {
  let res;
  try {
    res = await fetch(base + route);
  } catch {
    console.log(`✗ ${route}: no answer from ${base}. Is the dev server running?`);
    failed++;
    continue;
  }
  const html = await res.text();
  const headline = /<h1[\s>]/.test(html);
  if (res.status !== 200 || !headline) {
    console.log(`✗ ${route}: ${res.status}${headline ? "" : ", no <h1>"}`);
    failed++;
    continue;
  }
  const links = [...new Set([...html.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]))].filter(
    (href) => !href.startsWith("/_next/") && !href.startsWith("//"),
  );
  const dead = [];
  for (const href of links) {
    const s = await status(href);
    if (s === 0 || s === 404 || s >= 500) dead.push(`${href} (${s || "no answer"})`);
  }
  if (dead.length) {
    console.log(`✗ ${route}: dead links ${dead.join(", ")}`);
    failed++;
  } else {
    console.log(`✓ ${route} (${links.length} links)`);
  }
}
process.exit(failed ? 1 : 0);
