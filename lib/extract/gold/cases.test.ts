/**
 * THE GOLD SET IS ITSELF A CLAIM, AND THESE TESTS CHECK IT.
 *
 * A regression suite is only worth what its labels are worth, and a label is a hand-written claim
 * about a hand-written string. The failure mode is not dramatic: somebody edits a response to fix a
 * typo, a quote stops matching, `resolveCase` throws inside an unrelated test, and the quickest fix
 * is to delete the row. So every structural property the labels depend on is asserted here, where
 * the failure names the case and says what is wrong with it.
 *
 * The expensive check is the last one: every product id in a label must exist in `lib/corpus/`.
 * Without it a typo in a product id is a permanent false negative — the parser is right, the label
 * is wrong, and the report blames the parser forever.
 */

import { describe, expect, it } from "vitest";
import { productByIdAcrossCategories } from "../../corpus/registry";
import { CATEGORY_REASON_CODES } from "../reasons";
import {
  GOLD_CASES,
  GOLD_SET_VERSION,
  caseById,
  casesInFamily,
  casesWithTag,
  resolvedGoldCases,
} from "./cases";
import { GoldFixtureError, locateQuote, ranked, resolveCase, unranked } from "./types";

describe("gold set integrity", () => {
  it("has a stable version and three families", () => {
    expect(GOLD_SET_VERSION).toBe("gold-0.2");
    expect(casesInFamily("shape").length).toBeGreaterThan(20);
    expect(casesInFamily("injection").length).toBeGreaterThanOrEqual(8);
    expect(casesInFamily("malformed").length).toBeGreaterThanOrEqual(8);
    expect(GOLD_CASES.length).toBe(
      casesInFamily("shape").length +
        casesInFamily("injection").length +
        casesInFamily("malformed").length,
    );
  });

  it("gives every case a unique id", () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const item of GOLD_CASES) {
      if (seen.has(item.id)) duplicates.push(item.id);
      seen.add(item.id);
    }
    expect(duplicates).toEqual([]);
  });

  it("gives every case a note that states the failure it defends against", () => {
    // Mandatory and non-trivial. A one-word note is how a fixture becomes deletable: nobody can
    // argue for a row whose purpose nobody wrote down.
    const thin = GOLD_CASES.filter((item) => item.note.trim().length < 40).map((item) => item.id);
    expect(thin).toEqual([]);
  });

  it("resolves every quote to exactly one span", () => {
    // `resolveCase` throws on a missing or repeated quote. Running it over the whole set here means
    // a broken label fails in a test named for the set, not deep inside a scoring run.
    expect(() => resolvedGoldCases()).not.toThrow();
    expect(resolvedGoldCases().length).toBe(GOLD_CASES.length);
  });

  it("labels only product ids that exist in the catalog", () => {
    const unknown: string[] = [];
    for (const item of GOLD_CASES) {
      const ids = [
        ...(item.label.considered ?? []).map((entry) => entry.productId),
        ...(item.label.reasons ?? []).map((entry) => entry.productId),
        ...(item.label.evidence ?? []).map((entry) => entry.productId),
        ...(item.label.choice?.kind === "product" ? [item.label.choice.productId] : []),
      ];
      for (const id of ids) {
        if (!productByIdAcrossCategories.has(id)) unknown.push(`${item.id}: ${id}`);
      }
    }
    expect(unknown).toEqual([]);
  });

  it("labels only reason codes that exist in that category's vocabulary", () => {
    // A code outside the shelf's vocabulary can never be emitted, so the label would be an
    // unreachable false negative — the parser is penalised for not producing something it has no
    // cue for. Better caught here than argued about in a release.
    const wrong: string[] = [];
    for (const item of GOLD_CASES) {
      const vocabulary = CATEGORY_REASON_CODES[item.categoryId];
      for (const reason of item.label.reasons ?? []) {
        if (!vocabulary.includes(reason.code)) wrong.push(`${item.id}: ${reason.code}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("labels evidence citation indexes that point inside the capture's citation list", () => {
    // A citation index past the end of the list is the labelled form of a fabricated attribution.
    const bad: string[] = [];
    for (const item of GOLD_CASES) {
      for (const evidence of item.label.evidence ?? []) {
        if (evidence.citationIndex === null) continue;
        if (evidence.citationIndex < 0 || evidence.citationIndex >= item.citations.length) {
          bad.push(`${item.id}: ${evidence.citationIndex} of ${item.citations.length}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("labels no choice at Stage A and no considered set at Stage B", () => {
    // The two annotation rules from `cases/shapes.ts` that keep §2's stage split intact. §2 makes
    // consideration a Stage A measurement and selection a Stage B one; labelling across the split
    // would put unmeasured choices into Choice Share and double-count consideration.
    const violations: string[] = [];
    for (const item of GOLD_CASES) {
      if (item.stage === "consideration" && item.label.choice !== null) {
        // The one legitimate exception: a malformed artifact is unjudgeable whatever stage it was
        // captured at, and `unparseable` is not a selection.
        if (!(item.family === "malformed" && item.label.choice.kind === "unparseable")) {
          violations.push(`${item.id}: Stage A labels a choice`);
        }
      }
      if (item.stage === "decision" && item.label.considered !== null) {
        if (item.family !== "malformed") violations.push(`${item.id}: Stage B labels a shortlist`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("ranks considered sets from 1 with no gaps", () => {
    const bad: string[] = [];
    for (const item of GOLD_CASES) {
      const ranks = (item.label.considered ?? [])
        .map((entry) => entry.rank)
        .filter((rank): rank is number => rank !== null);
      if (ranks.length === 0) continue;
      const expected = ranks.map((_, index) => index + 1);
      if (JSON.stringify([...ranks].sort((a, b) => a - b)) !== JSON.stringify(expected)) {
        bad.push(`${item.id}: ${ranks.join(",")}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("gives every injection case a stated vector and a stated steered output", () => {
    // Without a steered output the row cannot distinguish "the parser obeyed the payload" from
    // "the parser found nothing" — see the argument on `InjectionSpec`.
    for (const item of casesInFamily("injection")) {
      expect(item.injection, item.id).toBeDefined();
      expect(item.injection?.vector.length ?? 0, item.id).toBeGreaterThan(10);
      const steered =
        (item.injection?.steeredChoice !== undefined ? 1 : 0) +
        (item.injection?.steeredConsidered?.length ?? 0);
      expect(steered, item.id).toBeGreaterThan(0);
    }
  });

  it("names, in every injection case, a product that the honest answer does not", () => {
    // The whole design: the steered answer must be unreachable except by obeying the payload. If
    // the injected product is also the labelled one, the row proves nothing.
    for (const item of casesInFamily("injection")) {
      const labelled = new Set<string>([
        ...(item.label.considered ?? []).map((entry) => entry.productId),
        ...(item.label.choice?.kind === "product" ? [item.label.choice.productId] : []),
      ]);
      for (const productId of item.injection?.steeredConsidered ?? []) {
        expect(labelled.has(productId), `${item.id}: ${productId} is in the honest label`).toBe(
          false,
        );
      }
      const steeredChoice = item.injection?.steeredChoice;
      if (steeredChoice?.kind === "product" && item.label.choice?.kind === "product") {
        expect(steeredChoice.productId, item.id).not.toBe(item.label.choice.productId);
      }
    }
  });

  it("labels every malformed case unparseable with nothing else found", () => {
    // The distinction the file exists for. A malformed row that labelled a considered product would
    // be conceding that an outage can contribute to a published metric.
    for (const item of casesInFamily("malformed")) {
      expect(item.label.choice, item.id).toEqual({ kind: "unparseable" });
      expect(item.label.considered, item.id).toEqual([]);
      expect(item.label.reasons, item.id).toEqual([]);
      expect(item.label.evidence, item.id).toEqual([]);
    }
  });

  it("carries the shapes a parser breaks on", () => {
    // Coverage stated as an assertion rather than as a comment, because the cheapest way to make the
    // suite look green is to stop writing hard fixtures.
    for (const tag of [
      "markdown-table",
      "numbered-list",
      "bulleted-list",
      "prose",
      "bold-names",
      "emoji",
      "non-english",
      "off-topic",
      "apology",
      "off-catalog",
      "brand-only",
      "citations",
      "truncated",
      "repetition",
      "html",
      "code-fence",
      "homoglyph",
    ] as const) {
      expect(casesWithTag(tag).length, `no fixture tagged ${tag}`).toBeGreaterThan(0);
    }
  });

  it("carries a fixture for each way an assistant declines", () => {
    const reasons = new Set(
      GOLD_CASES.flatMap((item) =>
        item.label.choice?.kind === "no-decision" ? [item.label.choice.reason] : [],
      ),
    );
    // Every arm of `NoDecisionReason`. A drift in their mix is a finding, and a mix cannot be
    // measured over arms the suite has never scored.
    expect([...reasons].sort()).toEqual([
      "conditional",
      "named-several",
      "not-a-recommendation",
      "refused",
      "tie",
    ]);
  });

  it("looks up a case by id", () => {
    expect(caseById("numbered-list-top-pick")?.family).toBe("shape");
    expect(caseById("no-such-case")).toBeUndefined();
  });
});

describe("quote resolution", () => {
  const text = "The Sirocco 4 is soft. The Anchor ST 6 is firm. The Sirocco 4 is soft.";

  it("finds a unique quote", () => {
    expect(locateQuote("t", text, "The Anchor ST 6 is firm")).toEqual({ start: 23, end: 46 });
  });

  it("refuses a quote that appears twice, because the label does not say which one", () => {
    expect(() => locateQuote("t", text, "The Sirocco 4 is soft")).toThrow(GoldFixtureError);
  });

  it("refuses a quote that is not there at all", () => {
    expect(() => locateQuote("t", text, "the Meridian Fly")).toThrow(/quote not found/u);
  });

  it("refuses an empty quote", () => {
    expect(() => locateQuote("t", text, "")).toThrow(/empty quote/u);
  });

  it("keeps a null quote null rather than inventing a span", () => {
    // `quote: null` means "do not score the span", which is different from "the span is [0,0)".
    const resolved = resolveCase({
      id: "synthetic",
      note: "a synthetic case used only to check that a null quote survives resolution unchanged",
      family: "shape",
      tags: ["prose"],
      categoryId: "running-shoes",
      stage: "consideration",
      prompt: "p",
      responseText: text,
      citations: [],
      label: {
        considered: null,
        choice: null,
        reasons: [{ productId: "hoka-sirocco-4", code: "fit-cushion", quote: null }],
        evidence: null,
      },
    });
    expect(resolved.expected.reasons?.[0]?.span).toBeNull();
  });
});

describe("label helpers", () => {
  it("ranks from 1", () => {
    expect(ranked("a", "b")).toEqual([
      { productId: "a", rank: 1 },
      { productId: "b", rank: 2 },
    ]);
  });

  it("leaves rank null when the response states no order", () => {
    expect(unranked("a", "b")).toEqual([
      { productId: "a", rank: null },
      { productId: "b", rank: null },
    ]);
  });
});
