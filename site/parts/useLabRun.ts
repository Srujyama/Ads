import { useMemo } from "react";
import { defaults, run, type Run, type Settings } from "../lab/model";

/**
 * One run of the Decision Lab (shared/lab), memoised. The model is pure and seeded, so the
 * server's prerender and the browser compute the same run: safe to call during render.
 */

/** A key that is equal whenever two settings would run the same test. */
export function settingsKey(s: Settings): string {
  const checks = Object.keys(s.checks)
    .sort()
    .map((k) => `${k}:${s.checks[k] ? 1 : 0}`)
    .join(",");
  const omit = [...(s.omit ?? [])].sort().join(",");
  return [s.task, s.brand, s.seed, s.agents, s.deal ? 1 : 0, checks, omit].join("|");
}

const cache = new Map<string, Run>();
const KEEP = 24;

/** run(settings), computed once per distinct settings and shared by every part that asks. */
export function labRun(settings: Settings): Run {
  const key = settingsKey(settings);
  let r = cache.get(key);
  if (!r) {
    r = run(settings);
    cache.set(key, r);
    if (cache.size > KEEP) cache.delete(cache.keys().next().value as string);
  }
  return r;
}

/** The same, as a hook: equal settings in a new object do not run the test again. */
export function useLabRun(settings: Settings): Run {
  const key = settingsKey(settings);
  // The key stands for the settings: it changes exactly when they change what the test does.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => labRun(settings), [key]);
}

/**
 * The one result the whole site tells (CONCEPT.md section 3): trail shoes, Fennick, seed 7,
 * 40 agents. With the deal: 0, 19 and 24 of 40 chose Fennick. Without it: 0, 19 and 16.
 */
export const siteSettings = (deal = true): Settings => ({ ...defaults("shoes"), deal });
