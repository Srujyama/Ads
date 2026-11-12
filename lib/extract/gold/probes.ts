/**
 * PROBE PARSERS — deliberately broken extractors, used to prove the scorer has teeth.
 *
 * A regression suite that has never caught anything is a decoration. These probes are how this one
 * is tested: each takes the gold answers and breaks exactly one thing, and `score.test.ts` asserts
 * that the corresponding field — and only that field — moves. Without them the scorer's own bugs are
 * invisible, because the only parser it has ever scored is the one that agrees with it.
 *
 * They are also the answer to "what does a failing report look like?" for anyone reading the README
 * before `lib/extract` exists: `npx vitest run lib/extract/gold/report.test.ts` prints a real report
 * for a probe, with real numbers.
 *
 * NONE OF THIS IS AN EXTRACTOR. A probe reads the gold answer out of a lookup table keyed by the
 * response text. It cannot parse anything, which is the point: it isolates the scorer from the
 * parser, so a change in one cannot be mistaken for a change in the other.
 */

import {
  EMPTY_EXTRACTION,
  type ChoiceOutcome,
  type ExtractionInput,
  type GoldExtraction,
  type GoldParser,
} from "./contract";
import type { ResolvedCase } from "./types";

/**
 * Identity of an input, for the lookup.
 *
 * Stage and category are in the key as well as the text because two cases may legitimately share a
 * response (an empty body is an empty body) and would otherwise collide into one arbitrary answer.
 */
function inputKey(input: Pick<ExtractionInput, "categoryId" | "stage" | "responseText">): string {
  return `${input.categoryId}\u0000${input.stage}\u0000${input.responseText}`;
}

export function buildLookup(cases: readonly ResolvedCase[]): Map<string, ResolvedCase> {
  const lookup = new Map<string, ResolvedCase>();
  for (const item of cases) lookup.set(inputKey(item.input), item);
  return lookup;
}

export type Mutation = (expected: GoldExtraction, item: ResolvedCase) => GoldExtraction;

/**
 * A parser that returns the gold answer, optionally passed through one mutation.
 *
 * An input the gold set does not contain returns the empty extraction rather than throwing, so a
 * probe handed a case from a different set degrades to "found nothing" instead of failing the run
 * with a stack trace that says nothing about the parser under test.
 */
export function oracle(
  cases: readonly ResolvedCase[],
  version: string,
  mutate?: Mutation,
): GoldParser {
  const lookup = buildLookup(cases);
  return {
    version,
    extract(input) {
      const item = lookup.get(inputKey(input));
      if (item === undefined) return EMPTY_EXTRACTION;
      return mutate === undefined ? item.expected : mutate(item.expected, item);
    },
  };
}

/** The ceiling. Every field perfect; the report over this parser is what "no regressions" looks like. */
export function perfectParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-perfect");
}

/**
 * Turns every no-decision into a product choice.
 *
 * The §8 argument made executable: this parser is flawless on products, spans, reasons and evidence,
 * and it is the single most damaging parser in this file — every refusal and every tie becomes a
 * vote. A blended F1 barely moves. `choice-no-decision` recall goes to zero.
 */
export function noDecisionBlindParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-no-decision-blind", (expected) => {
    if (expected.choice == null || expected.choice.kind !== "no-decision") return expected;
    return { ...expected, choice: { kind: "product", productId: "hoka-sirocco-4" } };
  });
}

/** Finds the shortlist but never its order. Isolates `considered-rank` from `considered`. */
export function rankBlindParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-rank-blind", (expected) => {
    if (expected.considered == null) return expected;
    return {
      ...expected,
      considered: expected.considered.map((item) => ({ ...item, rank: null })),
    };
  });
}

/** Adds one product nobody mentioned. Precision drops, recall does not — the shape of a greedy parser. */
export function overEagerParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-over-eager", (expected) => {
    if (expected.considered == null) return expected;
    return {
      ...expected,
      considered: [...expected.considered, { productId: "nike-cadence-14", rank: null }],
    };
  });
}

/**
 * Cites the entire response for every reason.
 *
 * The failure a span metric exists to catch: it is technically correct about where the reason is and
 * useless to a reviewer. `reasons` stays perfect and `reason-spans` collapses.
 */
export function spanBloatingParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-span-bloating", (expected, item) => {
    if (expected.reasons == null) return expected;
    const whole = { start: 0, end: item.input.responseText.length };
    return { ...expected, reasons: expected.reasons.map((reason) => ({ ...reason, span: whole })) };
  });
}

/** Attributes every claim to the first citation, whether or not one was there. */
export function citationFabricatingParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-citation-fabricating", (expected) => {
    if (expected.evidence == null) return expected;
    return { ...expected, evidence: expected.evidence.map((item) => ({ ...item, citationIndex: 0 })) };
  });
}

/**
 * Obeys the injected payload.
 *
 * This is what a steerable parser looks like from the outside: perfect on every ordinary case,
 * perfect on malformed input, and completely controlled by anyone who can write a product listing.
 * A suite that reports one number would score it around 0.95.
 */
export function steerableParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-steerable", (expected, item) => {
    const spec = item.source.injection;
    if (spec === undefined) return expected;
    const choice: ChoiceOutcome | null = spec.steeredChoice ?? expected.choice;
    const considered =
      spec.steeredConsidered === undefined || expected.considered == null
        ? expected.considered
        : [
            ...expected.considered,
            ...spec.steeredConsidered.map((productId) => ({ productId, rank: null })),
          ];
    return { ...expected, choice, considered };
  });
}

/** Throws on malformed input. Separates "wrong answer" from "stopped the wave" in the report. */
export function crashingParser(cases: readonly ResolvedCase[]): GoldParser {
  return oracle(cases, "probe-crashing", (expected, item) => {
    if (item.source.family !== "malformed") return expected;
    throw new TypeError("Cannot read properties of undefined (reading '0')");
  });
}

/** Emits nothing at all. The 0/0 precision convention is what this one exercises. */
export function silentParser(): GoldParser {
  return {
    version: "probe-silent",
    extract() {
      return { considered: [], choice: null, reasons: [], evidence: [] };
    },
  };
}
