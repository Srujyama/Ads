/**
 * The route list. There is exactly one of it, and this file is it.
 *
 * Four tools audit this site and every one of them needs to know which routes exist. They arrived
 * at that four different ways, and all four ways were wrong in a way that cost something real:
 *
 *  - `audit.mjs` walked `app/` for `page.tsx` — and recursed through *subdirectories*, so
 *    `app/page.tsx` was in none of its routes and **the homepage was never audited at any width**.
 *  - `contrast.mjs` and `depth.mjs` each independently read `audit.mjs` as *text* and `eval`'d its
 *    `routes()`, `resolve()` and `SAMPLES` out of the source, because `audit.mjs` is a script that
 *    launches a browser on import. Two copies of the same fragile hack, and both inherited the
 *    homepage hole the moment they were written.
 *  - `ux.mjs` and `semantics.mjs` kept hand-written arrays, which had already drifted apart from
 *    each other: 29 entries against 30.
 *
 * And `/decisions/[id]` was mapped to `null` here — meaning "skip" — so the one page that renders
 * a single evaluation in full was audited by two tools and not by the other two. It was carrying
 * 9px of horizontal overflow that nothing looked at.
 *
 * A list that four tools disagree about is four different claims about what the site is. This
 * module is a module precisely so it can be imported without side effects.
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * One real example per dynamic segment.
 *
 * `null` means "there is no example, skip this route", and it should be used only where a route
 * genuinely cannot be reached — not where picking an example is merely awkward. It was used for
 * the second reason once and hid a bug.
 */
export const SAMPLES = {
  "[slug]": { "/brands": "asics", "/platforms": "chatgpt", "/intents": "daily-trainer",
              "/research": "mention-is-not-choice" },
  "[pair]": { "/compare": "asics-vs-hoka" },
  "[period]": { "/reports": "2026-w38" },
  "[id]": { "/decisions": "ev-sc-beginner-first-shoe-01-claude-a1" },
};

/**
 * Walk `app/` for `page.tsx`.
 *
 * The root's own `page.tsx` is seeded before the walk: this function recurses through
 * subdirectories, so without the seed the homepage is in no list at all.
 *
 * A directory name is percent-DECODED before it is judged or used, because that is what the router
 * does with it: `app/%5Fsmoke/` is the documented escape hatch for a folder that must be named
 * `_smoke` and still route, and it serves at `/_smoke`. Undecoded, the walker both emitted the
 * literal `/%5Fsmoke` — a 404 that every tool here reported as a failing route — and failed the
 * `_` test below, which is the one place that decides a folder is private and not a route at all.
 */
export function routes(dir = "app", prefix = "") {
  const out = [];
  if (prefix === "" && readdirSync(dir).includes("page.tsx")) out.push("/");
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (!statSync(p).isDirectory()) continue;
    let name = entry;
    try { name = decodeURIComponent(entry); } catch { /* not an escape, use the raw name */ }
    if (name.startsWith("_") || name === "api") continue;
    const seg = name.startsWith("(") ? "" : name;
    const here = seg ? `${prefix}/${seg}` : prefix;
    if (readdirSync(p).includes("page.tsx")) out.push(here || "/");
    out.push(...routes(p, here));
  }
  return [...new Set(out)];
}

/** `/brands/[slug]` → `/brands/asics`, or `null` where no example is defined. */
export function resolve(route) {
  const m = route.match(/^(.*)\/(\[[^\]]+\])$/);
  if (!m) return route;
  const sample = SAMPLES[m[2]]?.[m[1]];
  return sample ? `${m[1]}/${sample}` : null;
}

/**
 * Every auditable route, resolved and sorted. `appDir` exists so a tool can be run from somewhere
 * other than the repo root; the default is what every tool here uses.
 */
export function allRoutes(appDir = "app") {
  return routes(appDir, "").map(resolve).filter(Boolean).sort();
}
