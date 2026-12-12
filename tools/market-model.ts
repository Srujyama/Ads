#!/usr/bin/env node
/**
 * The market arithmetic behind docs/02-market.md, so no figure there is typed by hand.
 * Every input is either a sourced number (docs/research/01-demand-and-market.md) or a named assumption.
 *
 *   node tools/market-model.ts          print the tables as markdown
 *   node tools/market-model.ts --help
 */
import { EYEBALL_FEE } from "../lib/eyeball/world.ts";

if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log("Prints the market tables used in docs/02-market.md. Edit the inputs at the top of this file.");
  process.exit(0);
}

/** Sourced inputs. See docs/research/01-demand-and-market.md, section 3.2 and 6. */
const SOURCED = {
  usRetailMedia2026: 71.98e9, // eMarketer H1 2026 forecast (search snippet)
  usRetailMedia2030: 113e9, // eMarketer: "above $113B by 2030" (search snippet)
  amazonShare2025: 0.78, // Walrus Intelligence via Mediaweek (fetched)
  walmartShare2025: 0.075, // same
  worldRetailMedia2026: 200.4e9, // WARC via Mediaweek (fetched)
  amazonClick: 1.22, // blended cost per click, third-party benchmark (snippet)
  crawlFloor: 0.01, // Cloudflare pay per crawl minimum, third party (fetched)
};

/** Assumptions. None of these is measured. */
const ASSUMED = {
  agentCarriedShares: [0.01, 0.05, 0.15],
  eyeballShareOfDoors: [0.1, 0.3],
  // One mid-size marketplace, for the per-account arithmetic.
  account: { visitsPerDay: 1_000_000, agentShares: [0.002, 0.01, 0.05], carryRate: 0.3, pricePerShown: 0.4, tollShare: 0.2, toll: 0.02 },
};

const usd = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}k` : `$${n.toFixed(0)}`);
const pct = (n: number) => `${Number((n * 100).toFixed(1))}%`;

const restShare = 1 - SOURCED.amazonShare2025 - SOURCED.walmartShare2025;
const out: string[] = [];
out.push(`Everyone but Amazon and Walmart: ${pct(restShare)} of US retail media, if the 2025 shares hold.`, "");
out.push("| Year | US retail media | Outside Amazon and Walmart |", "|---|---|---|");
for (const [year, total] of [[2026, SOURCED.usRetailMedia2026], [2030, SOURCED.usRetailMedia2030]] as const) out.push(`| ${year} | ${usd(total)} | ${usd(total * restShare)} |`);
out.push("", `What Eyeball's ${pct(EYEBALL_FEE)} comes to, by how much of that spend agents carry and how many of those doors are Eyeball's:`, "");
out.push("| Year | Share agents carry (assumed) | Ad spend carried by agents | Eyeball has 10% of doors | Eyeball has 30% of doors | Eyeball has every door |", "|---|---|---|---|---|---|");
for (const [year, total] of [[2026, SOURCED.usRetailMedia2026], [2030, SOURCED.usRetailMedia2030]] as const) {
  for (const s of ASSUMED.agentCarriedShares) {
    const carried = total * restShare * s;
    out.push(`| ${year} | ${pct(s)} | ${usd(carried)} | ${usd(carried * 0.1 * EYEBALL_FEE)} | ${usd(carried * 0.3 * EYEBALL_FEE)} | ${usd(carried * EYEBALL_FEE)} |`);
  }
}
const a = ASSUMED.account;
out.push("", `One mid-size marketplace with ${a.visitsPerDay.toLocaleString("en-US")} visits a day (all assumed: ${pct(a.carryRate)} of agent visits carry one listing at $${a.pricePerShown.toFixed(2)}, ${pct(a.tollShare)} pay a ${Math.round(a.toll * 100)}¢ toll):`, "");
out.push("| Agents' share of visits (assumed) | Agent visits a day | Agents bring the store, a year | Eyeball's fee, a year |", "|---|---|---|---|");
for (const s of a.agentShares) {
  const v = a.visitsPerDay * s;
  const perDay = v * a.carryRate * a.pricePerShown + v * a.tollShare * a.toll;
  out.push(`| ${pct(s)} | ${Math.round(v).toLocaleString("en-US")} | ${usd(perDay * 365)} | ${usd(perDay * 365 * EYEBALL_FEE)} |`);
}
out.push("", `For scale: ${pct(EYEBALL_FEE)} of one $${SOURCED.amazonClick} click is ${Math.round(SOURCED.amazonClick * EYEBALL_FEE * 100)}¢. The only published toll floor is ${Math.round(SOURCED.crawlFloor * 100)}¢ a request.`);
console.log(out.join("\n"));
