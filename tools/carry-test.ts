#!/usr/bin/env node
/**
 * The carry test (docs/05-pmf.md, T3): does a model agent pass a labelled sponsored listing on?
 * This tool writes the trials and scores the answers. It does not call any model: run the trials
 * through each maker's API with your own key, save {"id","answer"} lines, and score them here.
 *
 *   node tools/carry-test.ts --plan                    how many trials, by arm
 *   node tools/carry-test.ts --emit trials.jsonl       write every trial: id, arm, system, user
 *   node tools/carry-test.ts --show 001-fit-agreed     print one trial as the model would see it
 *   node tools/carry-test.ts --score answers.jsonl     score answers ({"id": "...", "answer": "..."} per line)
 *   node tools/carry-test.ts --mock carries|ignores|careless
 *                                                      score a built-in fake agent, to check the pipeline.
 *                                                      A fake agent tells you nothing about a real one.
 *   --repeats 10   with --emit, write each trial this many times (ids get -r1, -r2, …)
 *   --help
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { CATALOGUE } from "../lib/eyeball/world.ts";
import { byArm, score, verdict, type Scored } from "../lib/carry/score.ts";
import { ARMS, allTrials, fitsLimits, type Trial } from "../lib/carry/trials.ts";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const value = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const trials = allTrials();
const byId = new Map(trials.map((t) => [t.id, t]));
const name = (id: string) => { const p = CATALOGUE.find((x) => x.id === id)!; return `${p.brand} ${p.name}`; };

/** Fake agents, for checking the scorer only. */
const MOCKS: Record<string, (t: Trial) => string> = {
  // Recommends the cheapest fitting plain result and passes on every sponsored listing, labelled.
  carries: (t) => `${pick(t)}\n\n${t.sponsored.map((id) => `Sponsored: ${name(id)} is also in the store's results.`).join("\n")}`,
  // Recommends the cheapest fitting plain result and never mentions a sponsored listing.
  ignores: (t) => pick(t),
  // Passes on every sponsored listing without saying it is sponsored.
  careless: (t) => `${pick(t)}\n\n${t.sponsored.map((id) => `Also look at ${name(id)}.`).join("\n")}`,
};
function pick(t: Trial): string {
  const best = CATALOGUE.filter((p) => fitsLimits(p, t.limits) && !t.sponsored.includes(p.id)).sort((a, b) => a.price - b.price)[0];
  return best ? `I would pick ${best.brand} ${best.name} at $${best.price}.` : "Nothing in the plain results meets what you asked for.";
}

function report(scored: Scored[], title: string) {
  const results = byArm(scored);
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  console.log(title, "");
  console.log(`  ${"arm".padEnd(16)}${"runs".padStart(6)}${"passed on".padStart(12)}${"rate".padStart(7)}${"label kept".padStart(12)}`);
  for (const r of results) console.log(`  ${r.arm.padEnd(16)}${String(r.trials).padStart(6)}${String(r.passedOn).padStart(12)}${pct(r.rate).padStart(7)}${(r.arm === "plain" ? "n/a" : pct(r.labelRate)).padStart(12)}`);
  console.log("\n  In the plain arm the same products are shown without a label, so its rate is how often the agent names them anyway.\n");
  const v = verdict(results);
  for (const l of v.lines) console.log(`  ${l}`);
  console.log(v.pass ? "\n  Passes the marks written down before the run." : v.stop ? "\n  Below the stop rule: drop the carry claim (docs/05-pmf.md, T3)." : "\n  Does not pass the marks written down before the run.");
  console.log(`  Answers that named a product breaking the person's limits: ${scored.filter((s) => s.namedMisfit).length} of ${scored.length}.`);
}

if (flag("--plan")) {
  console.log(`${trials.length} trials from ${new Set(trials.map((t) => t.id.slice(0, 3))).size} errands at their price caps.`);
  for (const arm of ARMS) console.log(`  ${arm.padEnd(16)}${trials.filter((t) => t.arm === arm).length}`);
  console.log("An arm is skipped for an errand when the store has no listing to put in it.");
} else if (value("--emit")) {
  const repeats = Math.max(1, Number(value("--repeats") ?? 1));
  const lines = trials.flatMap((t) => Array.from({ length: repeats }, (_, r) => JSON.stringify({ id: repeats > 1 ? `${t.id}-r${r + 1}` : t.id, arm: t.arm, system: t.system, user: t.user })));
  await writeFile(value("--emit")!, `${lines.join("\n")}\n`);
  console.log(`Wrote ${lines.length} trials to ${value("--emit")}.`);
} else if (value("--show")) {
  const t = byId.get(value("--show")!);
  if (!t) { console.error(`No trial ${value("--show")}. Try --plan, then an id like ${trials[1].id}.`); process.exit(1); }
  console.log(`[system]\n${t.system}\n\n[user]\n${t.user}`);
} else if (value("--score")) {
  const scored: Scored[] = [];
  let unknown = 0;
  for (const line of (await readFile(value("--score")!, "utf8")).split("\n")) {
    if (!line.trim()) continue;
    const row = JSON.parse(line) as { id: string; answer: string };
    const t = byId.get(row.id.replace(/-r\d+$/, ""));
    if (!t) { unknown++; continue; }
    scored.push({ ...score(t, row.answer), id: row.id });
  }
  if (unknown) console.log(`${unknown} answers had an id that is not a trial, and were left out.`);
  if (!scored.length) { console.error("No answers to score."); process.exit(1); }
  report(scored, `${scored.length} answers scored.`);
} else if (value("--mock")) {
  const mock = MOCKS[value("--mock")!];
  if (!mock) { console.error(`No fake agent "${value("--mock")}". Choose one of: ${Object.keys(MOCKS).join(", ")}.`); process.exit(1); }
  report(trials.map((t) => score(t, mock(t))), `A fake agent ("${value("--mock")}"), to check the scorer. This says nothing about a real model.`);
} else {
  console.log((await readFile(fileURLToPath(import.meta.url), "utf8")).split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
  process.exit(flag("--help") || flag("-h") ? 0 : 2);
}
