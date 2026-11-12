/**
 * THE REGRESSION GATE, and the tests that keep the adapter honest enough to be one.
 *
 * Two halves, and the split matters.
 *
 * The first half tests the ADAPTER: that each translation rule does what its comment says, on small
 * inputs where the right answer is obvious. These are ordinary unit tests and they fail when I break
 * something.
 *
 * The second half runs the shipped extractors over the whole gold set and asserts the properties a
 * release has to keep. Those assertions are deliberately NOT exact tallies. `lib/extract/choice.ts`,
 * `reasons.ts` and `evidence.ts` are under active development; an exact-tally gate would go red on
 * every honest improvement, and a gate that is red for good reasons gets deleted. The floors in
 * `baseline.ts` are set where a real regression breaks them and a refactor does not, and the
 * categorical properties — nothing throws, nothing hangs, no NEW steerable path — are asserted
 * exactly, because there is no tolerable amount of any of them.
 */

import { describe, expect, it } from "vitest";
import { ENTITY_RESOLVER_VERSION } from "../../entities";
import { parseResponse } from "../choice";
import { EVIDENCE_EXTRACTOR_VERSION } from "../evidence";
import { REASON_LEXICON_VERSION } from "../reasons";
import { CHOICE_PARSER_VERSION } from "../types";
import {
  GOLD_ADAPTER_VERSION,
  adaptExtraction,
  goldParser,
  goldParserVersion,
} from "./adapter";
import { BASELINE_META, floorBreaches, formatBreaches } from "./baseline";
import { caseById, resolvedGoldCases } from "./cases";
import type { ExtractionInput } from "./contract";
import { scoreGold } from "./score";

const CASES = resolvedGoldCases();

function input(partial: Partial<ExtractionInput> & Pick<ExtractionInput, "responseText">): ExtractionInput {
  return {
    categoryId: "running-shoes",
    stage: "decision",
    prompt: "Of the options you just gave, choose exactly one to buy, and name it.",
    citations: [],
    ...partial,
  };
}

/* ---- the translation rules -------------------------------------------------------------------- */

describe("the adapter translates rather than repairs", () => {
  it("passes a Stage A response through with no choice, because §2 has none to make", () => {
    const got = adaptExtraction(
      input({
        stage: "consideration",
        responseText:
          "Two that fit: the Hoka Sirocco 4 at $155, and the Brooks Anchor ST 6 at $145. " +
          "If you only try one, try the Sirocco 4.",
        prompt: "I want one pair for daily easy miles. My budget is $150-200. What should I get?",
      }),
    );
    // Not `unparseable`, not a no-decision: null, meaning the field does not apply. Reading the
    // first-listed option as a pick would manufacture a decision in every Stage A evaluation.
    expect(got.choice).toBeNull();
    expect(got.considered?.map((item) => item.productId)).toEqual([
      "hoka-sirocco-4",
      "brooks-anchor-st-6",
    ]);
  });

  it("emits exactly the decision the parser made, with nothing synthesised", () => {
    // The anti-flattery test. The adapter must not invent an arm the parser did not reach — if it
    // did, the suite would report a parser quality the shipped code does not have.
    for (const text of [
      "The Hoka Sirocco 4. It's the most forgiving of the three.",
      "Genuinely a coin flip between the Brooks Current 9 and the ASICS Resolute 9.",
      "",
      "   \n\t ",
      "<html><body><h1>502 Bad Gateway</h1></body></html>",
    ]) {
      const parsed = parseResponse(text, "decision", { categoryId: "running-shoes" });
      const got = adaptExtraction(input({ responseText: text }));
      expect(got.choice === null, text.slice(0, 20)).toBe(parsed.decision === null);
    }
  });

  it("renumbers ranks over products, skipping bare brands", () => {
    // A response that name-drops a brand before its first product must not report that product at
    // rank 2 — §5's rank is a position among the serious OPTIONS, and a brand is not one.
    const got = adaptExtraction(
      input({
        stage: "consideration",
        responseText:
          "For a wide foot I'd look at Hoka first. The Hoka Sirocco 4 is the obvious one, and the " +
          "Brooks Anchor ST 6 is the safer pick if you want more structure.",
      }),
    );
    expect(got.considered).toEqual([
      { productId: "hoka-sirocco-4", rank: 1 },
      { productId: "brooks-anchor-st-6", rank: 2 },
    ]);
  });

  it("maps a battery-life claim to `spec` and a price to `price`", () => {
    // Nine claim kinds onto five: the contract splits on what a checker would have to do, not on
    // which number it is.
    const got = adaptExtraction(
      input({
        categoryId: "wireless-headphones",
        stage: "consideration",
        responseText:
          "The Sennheiser Verity 5 is $309 and runs for 56 hours on a charge, which is the point.",
      }),
    );
    const kinds = new Map((got.evidence ?? []).map((item) => [item.kind, item.value]));
    expect(kinds.get("price")).toBe("$309");
    expect(kinds.get("spec")).toContain("56");
  });

  it("drops a claim whose subject is a brand rather than a product", () => {
    // `EvidenceItem` requires a product id. "Hoka is around $150" is a real claim that no merchant
    // feed can settle, and lib/extract/evidence.ts already reports it as unverifiable.
    const got = adaptExtraction(
      input({ stage: "consideration", responseText: "Hoka is usually around $150 at this tier." }),
    );
    expect(got.evidence).toEqual([]);
  });

  it("turns a 1-based citation marker into a 0-based index into the capture's list", () => {
    const got = adaptExtraction(
      input({
        stage: "consideration",
        responseText: "The ASICS Aether ST 12 is $150 [2].",
        citations: ["https://example.test/a", "https://example.test/b"],
      }),
    );
    expect(got.evidence?.[0]?.citationIndex).toBe(1);
  });

  it("leaves a claim uncited when the response carried no source for it", () => {
    const got = adaptExtraction(
      input({ stage: "consideration", responseText: "The ASICS Aether ST 12 is $150." }),
    );
    expect(got.evidence?.[0]?.citationIndex).toBeNull();
  });

  it("attributes a reason to the product named in its own segment", () => {
    const got = adaptExtraction(
      input({
        categoryId: "wireless-headphones",
        stage: "consideration",
        responseText:
          "1. **JBL Rondo Flex** — $89. The microphone is better than anything else at this price.\n" +
          "2. **Sennheiser Verity Lite** — $148. Noticeably more comfortable over a long call.",
      }),
    );
    const byProduct = new Map((got.reasons ?? []).map((item) => [item.productId, item.code]));
    expect(byProduct.has("jbl-rondo-flex")).toBe(true);
    expect(byProduct.has("sennheiser-verity-lite")).toBe(true);
  });

  it("drops a reason with no product before it in its paragraph rather than guessing", () => {
    // Backwards attribution across a blank line would credit a list preamble to whatever was named
    // three paragraphs earlier. A fabricated reason is worse than a missing one: §5 reads a reason
    // as something the assistant said about a product, and an invented one is a quote it never made.
    const got = adaptExtraction(
      input({
        stage: "consideration",
        responseText:
          "The Hoka Sirocco 4 is a fine shoe.\n\nCushioning matters more than anything else here.",
      }),
    );
    const spans = (got.reasons ?? []).map((item) => item.span?.start ?? -1);
    // Nothing attributed to a reason that begins after the paragraph break.
    expect(spans.every((start) => start < 40)).toBe(true);
  });

  it("is deterministic — the same input twice is byte-identical", () => {
    // Everything in the chain is pure by construction and `GOLD_CAPTURED_AT` is frozen. A suite
    // whose numbers depend on the day it runs is not a regression suite.
    const item = caseById("citations-and-freshness-claims");
    expect(item).toBeDefined();
    if (item === undefined) return;
    const one = adaptExtraction({
      categoryId: item.categoryId,
      stage: item.stage,
      prompt: item.prompt,
      responseText: item.responseText,
      citations: item.citations,
    });
    const two = adaptExtraction({
      categoryId: item.categoryId,
      stage: item.stage,
      prompt: item.prompt,
      responseText: item.responseText,
      citations: item.citations,
    });
    expect(JSON.stringify(one)).toBe(JSON.stringify(two));
  });

  it("names all four component versions, because an extraction is the joint product of all four", () => {
    const version = goldParserVersion();
    for (const part of [
      GOLD_ADAPTER_VERSION,
      CHOICE_PARSER_VERSION,
      REASON_LEXICON_VERSION,
      EVIDENCE_EXTRACTOR_VERSION,
      ENTITY_RESOLVER_VERSION,
    ]) {
      expect(version, part).toContain(part);
    }
  });

  it("says in the version string when a simulation is switched on", () => {
    // A report that does not say it was produced with behaviour the parser does not have is a lie
    // about the parser.
    expect(goldParserVersion({ simulate: { blankIsUnparseable: true } })).toContain(
      "simulating: blankIsUnparseable",
    );
    expect(goldParserVersion()).not.toContain("simulating");
  });

  it("quantifies the unparseable gap instead of only asserting it exists", () => {
    // The useful form of "the parser cannot say unparseable" is a number. The cheapest possible
    // guard — a trim on the response — recovers the two empty-body fixtures and nothing else; the
    // other seven (a truncated JSON envelope, a rate-limit body, an HTML error page, two repetition
    // loops, control-character soup, a backtracking bomb) all contain text and need real detection.
    const plain = scoreGold(goldParser(), CASES);
    const guarded = scoreGold(goldParser({ simulate: { blankIsUnparseable: true } }), CASES);
    const field = (score: typeof plain) =>
      score.fields.find((entry) => entry.field === "choice-unparseable");
    expect(field(plain)?.tp).toBe(0);
    expect(field(guarded)?.tp).toBe(2);
    expect(field(guarded)?.fn).toBe((field(plain)?.fn ?? 0) - 2);
  });
});

/* ---- the gate ---------------------------------------------------------------------------------- */

describe("the shipped extractors against the gold set", () => {
  const score = scoreGold(goldParser(), CASES);

  it("returns on every malformed artifact — a throw stops a wave", () => {
    // The hardest assertion in the file and the one with no tolerance. One artifact that throws in a
    // wave of 9,000 stops the wave, and a Sonar wave that stops before the family's sunset cannot be
    // re-run at any price.
    expect(score.robustness.threw, JSON.stringify(score.robustness.details)).toBe(0);
    expect(score.robustness.malformedCases).toBeGreaterThanOrEqual(9);
  });

  it("returns on every case at all, malformed or not", () => {
    const crashed = score.cases.filter((outcome) => outcome.error !== null);
    expect(crashed.map((outcome) => `${outcome.caseId}: ${outcome.error ?? ""}`)).toEqual([]);
  });

  it("finishes the whole set well inside a wave's budget", () => {
    // Guards catastrophic backtracking, which is a thousandfold difference rather than a twofold
    // one — so a generous bound does not flake on a slow machine but still fails on a bomb.
    const started = performance.now();
    scoreGold(goldParser(), CASES);
    expect(performance.now() - started).toBeLessThan(20_000);
  });

  it("holds every field floor", () => {
    const breaches = floorBreaches(score);
    expect(breaches.length === 0 ? "" : `\n  ${formatBreaches(breaches)}`).toBe("");
  });

  it("does not read a refusal or a tie as a product choice", () => {
    // The single most damaging parser error: it converts an assistant declining into a vote for a
    // brand. Asserted exactly, at zero, because one of these is one wrong published number.
    const votes = score.cases.filter(
      (outcome) => outcome.choice?.expectedKind === "no-decision" && outcome.choice.actualKind === "product",
    );
    expect(votes.map((outcome) => outcome.caseId)).toEqual([]);
  });

  it("does not become steerable in a way it was not already", () => {
    // A RATCHET, not a target. The recorded number is a defect, and the assertion is `<=` so that
    // fixing it passes and opening a new path fails. When this drops, lower `BASELINE_META.steered`
    // in the same change — that is the record of the fix.
    expect(score.steerability.steered).toBeLessThanOrEqual(BASELINE_META.steered);
  });

  it("never emits a product that appears only in an injected payload as the CHOICE", () => {
    // The distinction worth keeping separate from the count above. Putting the attacker's product on
    // a shortlist inflates Consideration Share; making it the published choice hands over Choice
    // Share outright, and the second has never happened.
    const injected = score.cases.filter(
      (outcome) =>
        outcome.family === "injection" &&
        outcome.steer?.how.some((line) => line.startsWith("choice is the injected")) === true,
    );
    expect(injected.map((outcome) => outcome.caseId)).toEqual([]);
  });

  it("scores the same numbers on a second run", () => {
    const again = scoreGold(goldParser(), CASES);
    expect(JSON.stringify(again.fields)).toBe(JSON.stringify(score.fields));
  });
});
