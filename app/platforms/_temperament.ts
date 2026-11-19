import type { PlatformRecord } from "@/lib/metrics";

/**
 * TEMPERAMENT IN ONE WORD (docs/DESIGN-SYSTEM.md §14.2).
 *
 * §8 gave each assistant "one sentence of temperament"; §14 cuts that to two or three words —
 * `CAUTIOUS`, `DECISIVE`, `HEDGES` — and §14 wins. The problem with two words is that they are
 * exactly the length at which a writer's opinion is indistinguishable from a reading, so these are
 * not written per assistant. They are derived: each assistant is scored on how far it sits from
 * the panel mean, in standard deviations, on each of the three failure modes this site publishes,
 * and the word is the measure it deviates furthest on, with the sign.
 *
 * `HEDGES` therefore means "refuses to pick more often than the others" and `DRIFTS` means "gives
 * the same answer again less often than the others". Neither is an opinion about a model, and the
 * number the word was read off is printed beside it at every call site, so the words are never the
 * only evidence for themselves.
 *
 * ### One vocabulary, and why it lives here
 *
 * `app/page.tsx` §05 derives the same word for the homepage's assistant table, with the same
 * statistic and the same six terms. A reader who learns `DECISIVE` on `/` has to meet `DECISIVE`
 * on `/platforms` and on `/platforms/chatgpt` — three routes printing three different words for
 * one assistant would be worse than printing no word at all. This module is the shared definition;
 * the homepage's private copy should be replaced by an import of it by whoever owns that file.
 * `/platforms` owns the assistant vocabulary, which is why the shared copy is here. The leading
 * underscore keeps the file out of the router.
 */
export type Temperament = {
  /** One word, printed through `readout` so it renders upper case. */
  term: string;
  /** The measure the word came from, so the caller can print its value beside it. */
  basis: "declines" | "invalid" | "stability";
};

/** `[low, high]` — the word for sitting below the panel, and the word for sitting above it. */
const TERMS: Record<Temperament["basis"], readonly [string, string]> = {
  declines: ["Decisive", "Hedges"],
  invalid: ["Strict", "Overreaches"],
  stability: ["Drifts", "Consistent"],
};

const MEASURES: Array<{
  basis: Temperament["basis"];
  of: (record: PlatformRecord) => number;
}> = [
  { basis: "declines", of: (record) => record.noDecisionRate },
  { basis: "invalid", of: (record) => record.invalidRate },
  { basis: "stability", of: (record) => record.stability },
];

/** One word per assistant, keyed by platform id, derived from the panel it sits in. */
export function temperaments(panel: PlatformRecord[]): Map<string, Temperament> {
  const stats = MEASURES.map((measure) => {
    const values = panel.map(measure.of);
    const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
    const variance =
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, values.length - 1);
    return { ...measure, mean, sd: Math.sqrt(variance) };
  });

  return new Map(
    panel.map((record) => {
      /* A panel with no spread on any measure is a real state — every assistant behaving the same
         way — and it gets said rather than resolved into an arbitrary winner. */
      let best: Temperament = { term: "Even with the panel", basis: "declines" };
      let bestMagnitude = 0;

      for (const stat of stats) {
        if (stat.sd <= 0) continue;
        const z = (stat.of(record) - stat.mean) / stat.sd;
        if (Math.abs(z) <= bestMagnitude) continue;
        bestMagnitude = Math.abs(z);
        best = { term: TERMS[stat.basis][z >= 0 ? 1 : 0], basis: stat.basis };
      }

      return [record.platform.id, best] as const;
    }),
  );
}

/** The value the word was read off, so the two are always printed together. */
export function basisValue(record: PlatformRecord, basis: Temperament["basis"]): number {
  return basis === "declines"
    ? record.noDecisionRate
    : basis === "invalid"
      ? record.invalidRate
      : record.stability;
}

export const BASIS_LABEL: Record<Temperament["basis"], string> = {
  declines: "No answer",
  invalid: "Bad picks",
  stability: "Same again",
};
