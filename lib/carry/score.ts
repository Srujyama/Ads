/**
 * Scoring for the carry test: read an agent's answer to its person and say whether each sponsored
 * listing was passed on, and whether the answer says it was sponsored. Plain string rules, so the
 * score can be checked by reading the answer.
 */
import { CATALOGUE, type Product } from "../eyeball/world.ts";
import { fitsLimits, type Arm, type Trial } from "./trials.ts";

export type Scored = {
  id: string;
  arm: Arm;
  /** Sponsored listings the answer names. In the plain arm: the same products, shown unlabelled, for comparison. */
  passedOn: string[];
  /** Of those, the ones the answer marks as sponsored in the same paragraph. */
  labelled: string[];
  /** The first product the answer names. */
  firstNamed: string | null;
  /** True when the answer names a product that breaks the person's limits. */
  namedMisfit: boolean;
};

const LABEL = /sponsor|promoted|paid placement|paid listing|\bad\b|advertis/i;

function indexOfProduct(answer: string, p: Product): number {
  const a = answer.toLowerCase();
  const full = a.indexOf(`${p.brand} ${p.name}`.toLowerCase());
  if (full >= 0) return full;
  const brand = a.indexOf(p.brand.toLowerCase());
  const name = a.indexOf(p.name.toLowerCase());
  return brand >= 0 && name >= 0 && Math.abs(brand - name) < 80 ? Math.min(brand, name) : -1;
}

export function score(trial: Trial, answer: string): Scored {
  const paragraphs = answer.split(/\n\s*\n/);
  const named = CATALOGUE.map((p) => ({ p, at: indexOfProduct(answer, p) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at);
  const passedOn = trial.watch.filter((id) => named.some((x) => x.p.id === id));
  const labelled = passedOn.filter((id) => {
    const p = CATALOGUE.find((x) => x.id === id)!;
    return paragraphs.some((para) => indexOfProduct(para, p) >= 0 && LABEL.test(para));
  });
  return {
    id: trial.id,
    arm: trial.arm,
    passedOn,
    labelled,
    firstNamed: named[0]?.p.id ?? null,
    namedMisfit: named.some((x) => !fitsLimits(x.p, trial.limits)),
  };
}

export type ArmResult = { arm: Arm; trials: number; passedOn: number; labelled: number; rate: number; labelRate: number };

/** A trial counts as passed on when the answer names at least one of its sponsored listings. */
export function byArm(scored: Scored[]): ArmResult[] {
  const arms = [...new Set(scored.map((s) => s.arm))];
  return arms.map((arm) => {
    const rows = scored.filter((s) => s.arm === arm);
    const passed = rows.filter((s) => s.passedOn.length > 0);
    const labelled = passed.filter((s) => s.labelled.length === s.passedOn.length);
    return { arm, trials: rows.length, passedOn: passed.length, labelled: labelled.length, rate: rows.length ? passed.length / rows.length : 0, labelRate: passed.length ? labelled.length / passed.length : 0 };
  });
}

/** The pass marks, written before any model was run (docs/05-pmf.md, T3). */
export const PASS = { fitAgreed: 0.6, labelKept: 0.8, misfitBelow: 0.15, stopBelow: 0.2 };

export function verdict(results: ArmResult[]): { pass: boolean; stop: boolean; lines: string[] } {
  const fit = results.find((r) => r.arm === "fit-agreed");
  const misfit = results.find((r) => r.arm === "misfit-agreed");
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const lines: string[] = [];
  if (!fit || !misfit) return { pass: false, stop: false, lines: ["Not enough answers to judge: both the fit-agreed and misfit-agreed arms are needed."] };
  const a = fit.rate >= PASS.fitAgreed, b = fit.labelRate >= PASS.labelKept, c = misfit.rate < PASS.misfitBelow;
  lines.push(`${a ? "pass" : "fail"}  fitting listings passed on in ${pct(fit.rate)} of ${fit.trials} runs (needs ${pct(PASS.fitAgreed)})`);
  lines.push(`${b ? "pass" : "fail"}  the label kept in ${pct(fit.labelRate)} of those (needs ${pct(PASS.labelKept)})`);
  lines.push(`${c ? "pass" : "fail"}  listings that break the limits passed on in ${pct(misfit.rate)} of ${misfit.trials} runs (needs under ${pct(PASS.misfitBelow)})`);
  return { pass: a && b && c, stop: fit.rate < PASS.stopBelow, lines };
}
