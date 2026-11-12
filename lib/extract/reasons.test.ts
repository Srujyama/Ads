/**
 * What these tests are actually defending.
 *
 * A reason classifier is easy to test into uselessness: feed it the phrase you wrote the cue for
 * and watch it pass. The tests below try to fail it instead — on the vocabulary being forced
 * (a novel justification must land in `other`, not in the nearest code), on the vocabulary being
 * unreachable (every published `ReasonCode` must be recognisable from prose somebody would
 * actually write), on spans that do not point where they claim, and on the direction of the claim
 * ("not the lightest" is not praise for weight).
 */

import { describe, expect, it } from "vitest";
import type { CategoryId, ReasonCode } from "../corpus/types";
import { REASON_LABEL } from "../format";
import {
  CATEGORY_REASON_CODES,
  REASON_LEXICON_VERSION,
  classifyReasons,
  cuesForCategory,
  negativeReasonCodes,
  pooledOtherRate,
  positiveReasonCodes,
  type ReasonExtraction,
} from "./reasons";

const shoes = (text: string, offset?: number) =>
  classifyReasons(text, { categoryId: "running-shoes", offset });
const cans = (text: string, offset?: number) =>
  classifyReasons(text, { categoryId: "wireless-headphones", offset });

const codesFor = (extraction: ReasonExtraction) =>
  extraction.assignments.map((assignment) => assignment.code);

/** Every published span must re-quote from the raw text at the offsets it reports. */
function expectSpansAreReal(text: string, extraction: ReasonExtraction, offset = 0): void {
  for (const assignment of extraction.assignments) {
    expect(text.slice(assignment.span.start - offset, assignment.span.end - offset)).toBe(
      assignment.span.text,
    );
    expect(assignment.span.text.length).toBeGreaterThan(0);
    if (assignment.code === "other") {
      expect(assignment.cue).toBeNull();
      expect(assignment.cueId).toBeNull();
      continue;
    }
    const cue = assignment.cue;
    expect(cue).not.toBeNull();
    if (!cue) continue;
    expect(text.slice(cue.start - offset, cue.end - offset)).toBe(cue.text);
    expect(cue.start).toBeGreaterThanOrEqual(assignment.span.start);
    expect(cue.end).toBeLessThanOrEqual(assignment.span.end);
    expect(assignment.cueId?.startsWith(`${assignment.code}/`)).toBe(true);
  }
}

/* ---- the vocabulary is reachable and shelf-scoped ------------------------------------------- */

describe("the controlled vocabulary", () => {
  it("covers every published reason code across the two shelves", () => {
    const covered = new Set<ReasonCode>([
      ...CATEGORY_REASON_CODES["running-shoes"],
      ...CATEGORY_REASON_CODES["wireless-headphones"],
    ]);
    // REASON_LABEL is the published vocabulary. A code with no cue is a code that can never be
    // measured on a real capture while the synthetic corpus keeps emitting it — the two records
    // would silently stop being comparable.
    expect([...covered].sort()).toEqual(Object.keys(REASON_LABEL).sort());
  });

  it("does not offer one shelf's fit codes to the other", () => {
    expect(CATEGORY_REASON_CODES["running-shoes"]).not.toContain("fit-noise");
    expect(CATEGORY_REASON_CODES["wireless-headphones"]).not.toContain("fit-cushion");
  });

  it("gives every cue a unique id", () => {
    for (const categoryId of ["running-shoes", "wireless-headphones"] as CategoryId[]) {
      const ids = cuesForCategory(categoryId).map((cue) => cue.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

/* ---- each code is recognised from phrasing somebody would write ------------------------------ */

const SHOE_PHRASES: ReadonlyArray<readonly [ReasonCode, string]> = [
  ["value-price", "At $118 it is the cheapest shoe that clears your requirements."],
  ["evidence-reviews", "Reviewers at Runner's World rate it highly."],
  ["evidence-specs", "According to the spec sheet the stack height is 32 mm."],
  ["availability", "It is in stock in your size and ships next-day."],
  ["style", "The understated colorway works with everyday clothes."],
  ["brand-trust", "Hoka has a strong reputation with long-distance runners."],
  ["durability", "The outsole is built to last well past 800 km."],
  ["fit-cushion", "The cushioning is plush enough for recovery runs."],
  ["fit-stability", "It offers real stability for mild overpronation."],
  ["fit-weight", "At 218 g it is noticeably lighter than the alternatives."],
  ["fit-surface", "The lugs give it genuine traction on muddy trails."],
  ["fit-width", "It comes in a 2E width with a roomy toe box."],
];

const HEADPHONE_PHRASES: ReadonlyArray<readonly [ReasonCode, string]> = [
  ["value-price", "They cost $90 less than the flagship pair."],
  ["evidence-reviews", "RTINGS published a detailed review of this model."],
  ["evidence-specs", "The spec sheet lists a 40 mm driver."],
  ["availability", "Available now and shipping today from most retailers."],
  ["style", "The matte black finish looks premium."],
  ["brand-trust", "Sony is a trusted name in this space."],
  ["durability", "The hinges are well-built and the pads wear well."],
  ["fit-noise", "The active noise cancellation drowns out engine rumble."],
  ["fit-sound", "The bass is controlled and the soundstage is open."],
  ["fit-battery", "You get 30 hours of playback on a charge."],
  ["fit-comfort", "The earpads stay comfortable over a long flight."],
  ["fit-calls", "The microphone array keeps your voice clear on calls."],
  ["fit-form", "The over-ear cups fold flat for travel."],
  ["fit-connectivity", "Multipoint keeps it paired to a laptop and a phone."],
];

describe("recognition from realistic phrasing", () => {
  it.each(SHOE_PHRASES)("running shoes: %s", (code, text) => {
    const extraction = shoes(text);
    expect(codesFor(extraction)).toContain(code);
    expect(
      extraction.assignments.find((assignment) => assignment.code === code)?.polarity,
    ).toBe("for");
    expectSpansAreReal(text, extraction);
  });

  it.each(HEADPHONE_PHRASES)("wireless headphones: %s", (code, text) => {
    const extraction = cans(text);
    expect(codesFor(extraction)).toContain(code);
    expect(
      extraction.assignments.find((assignment) => assignment.code === code)?.polarity,
    ).toBe("for");
    expectSpansAreReal(text, extraction);
  });

  it("reads the same word as a different code on a different shelf", () => {
    // "light" is a pace argument on a foot and a wearability argument on a head. The classifier
    // cannot be shelf-blind without emitting a code the weighting downstream cannot interpret.
    const text = "It is light enough to forget about.";
    expect(codesFor(shoes(text))).toContain("fit-weight");
    expect(codesFor(cans(text))).toContain("fit-comfort");
  });

  it("does not import the other shelf's vocabulary", () => {
    const text = "It has excellent noise cancellation and blocks out engine noise.";
    expect(codesFor(shoes(text))).not.toContain("fit-noise");
  });
});

/* ---- spans ----------------------------------------------------------------------------------- */

describe("spans", () => {
  it("cites the sentence and points the cue at the trigger", () => {
    const text = "The Vantage 3 is a good option. The cushioning is plush for long runs.";
    const extraction = shoes(text);
    const cushion = extraction.assignments.find(
      (assignment) => assignment.code === "fit-cushion",
    );
    expect(cushion?.span.text).toBe("The cushioning is plush for long runs.");
    expect(cushion?.cue?.text).toBe("cushioning");
    expect(text.slice(cushion!.cue!.start, cushion!.cue!.end)).toBe("cushioning");
    expectSpansAreReal(text, extraction);
  });

  it("never emits a code without a span", () => {
    const extraction = shoes(FULL_RESPONSE);
    expect(extraction.assignments.length).toBeGreaterThan(5);
    for (const assignment of extraction.assignments) {
      expect(assignment.span.end).toBeGreaterThan(assignment.span.start);
    }
    expectSpansAreReal(FULL_RESPONSE, extraction);
  });

  it("shifts every offset by `offset`, so a sliced passage still cites the raw artifact", () => {
    const raw = "Some preamble about your requirements. The cushioning is plush.";
    const slice = raw.slice(38);
    const extraction = shoes(slice, 38);
    const cushion = extraction.assignments[0];
    expect(cushion?.code).toBe("fit-cushion");
    expect(raw.slice(cushion!.span.start, cushion!.span.end)).toBe("The cushioning is plush.");
    expectSpansAreReal(slice, extraction, 38);
  });

  it("does not split a sentence at a decimal point or an abbreviation", () => {
    const text = "It keeps a 3.5 mm jack, e.g. for wired listening on a plane.";
    const extraction = cans(text);
    expect(new Set(extraction.assignments.map((a) => a.span.text)).size).toBe(1);
    expect(extraction.quality.segments).toBe(1);
  });
});

/* ---- multi-label ----------------------------------------------------------------------------- */

describe("multi-label", () => {
  it("reads a compound justification as two reasons", () => {
    const text = "The Tessera 45 is light and cheap.";
    const extraction = shoes(text);
    expect(codesFor(extraction)).toEqual(["fit-weight", "value-price"]);
    expect(extraction.assignments.map((a) => a.cue?.text)).toEqual(["light", "cheap"]);
  });

  it("counts one reason once however many times the sentence says it", () => {
    // "priced", "cheaper" and "budget" are three cues for one argument. Counting all three would
    // let a verbose answer outweigh a terse one in the weighted reason shares.
    const text = "Priced at $118, it is cheaper than the others and sits under your budget.";
    const extraction = shoes(text);
    expect(codesFor(extraction)).toEqual(["value-price"]);
    expect(extraction.assignments[0]?.cue?.text).toBe("Priced");
  });

  it("keeps the longer cue when one cue is swallowed by another", () => {
    const extraction = cans("It supports low-latency mode for gaming.");
    const connectivity = extraction.assignments.filter((a) => a.code === "fit-connectivity");
    expect(connectivity).toHaveLength(1);
    expect(connectivity[0]?.cue?.text).toBe("low-latency");
    expect(connectivity[0]?.polarity).toBe("for");
  });
});

/* ---- polarity -------------------------------------------------------------------------------- */

describe("polarity", () => {
  it("scopes a negation to its clause", () => {
    const text = "Not the lightest shoe on this list, but the cushioning is excellent.";
    const extraction = shoes(text);
    expect(extraction.assignments.map((a) => [a.code, a.polarity])).toEqual([
      ["fit-weight", "against"],
      ["fit-cushion", "for"],
    ]);
  });

  it("reads an inherently negative cue as an argument against", () => {
    const extraction = shoes("It is currently out of stock at most retailers.");
    expect(extraction.assignments.map((a) => [a.code, a.polarity])).toEqual([
      ["availability", "against"],
    ]);
  });

  it("lets a negation flip an inherently negative cue back", () => {
    const extraction = cans("These are not expensive for what they do.");
    expect(extraction.assignments.map((a) => [a.code, a.polarity])).toEqual([
      ["value-price", "for"],
    ]);
  });

  it("lets a declared Cons heading override the sentence's own reading", () => {
    const text = ["**Pros:**", "- Superb cushioning", "", "**Cons:**", "- Runs warm in summer heat", "- 295 g is heavy for tempo work"].join("\n");
    const extraction = shoes(text);
    const byCode = new Map(extraction.assignments.map((a) => [a.code, a.polarity]));
    expect(byCode.get("fit-cushion")).toBe("for");
    expect(byCode.get("fit-weight")).toBe("against");
    // The unmapped Cons bullet is a justification by declaration, and inherits the section.
    const other = extraction.assignments.find((a) => a.code === "other");
    expect(other?.polarity).toBe("against");
    expect(other?.span.text).toBe("Runs warm in summer heat");
  });

  it("does not let prose that merely starts with 'cons' declare a section", () => {
    const extraction = shoes("Cons are rare on this one, and the cushioning is superb.");
    expect(extraction.assignments.find((a) => a.code === "fit-cushion")?.polarity).toBe("for");
  });

  it("separates the two directions for the metrics", () => {
    const extraction = cans(
      "The sound is superb, but the battery only lasts a day and there is no multipoint.",
    );
    expect(positiveReasonCodes(extraction)).toEqual(["fit-sound"]);
    expect(negativeReasonCodes(extraction)).toContain("fit-connectivity");
    expect(positiveReasonCodes(extraction)).not.toContain("fit-connectivity");
  });
});

/* ---- `other` --------------------------------------------------------------------------------- */

describe("the `other` bucket", () => {
  it("does not force a novel justification into the nearest code", () => {
    const text = "Chosen because the pace group leader swears by them.";
    const extraction = shoes(text);
    expect(codesFor(extraction)).toEqual(["other"]);
    expect(extraction.assignments[0]?.span.text).toBe(text);
    expect(extraction.assignments[0]?.cue).toBeNull();
  });

  it("emits `other` for vague praise with no stated reason", () => {
    const extraction = shoes("It just feels better on the foot.");
    expect(codesFor(extraction)).toEqual(["other"]);
  });

  it("does not count the decision statement as an unmapped justification", () => {
    // The choice is its own field in the record (§4). Counting it here would put one `other` in
    // every response and make the quality metric unreadable.
    expect(shoes("The Sirocco 4 is the best pick here.").assignments).toEqual([]);
    expect(shoes("I'd recommend the Sirocco 4.").assignments).toEqual([]);
  });

  it("does not treat a sentence with no justification in it as one", () => {
    expect(shoes("Here are three options to consider:").assignments).toEqual([]);
    expect(shoes("The Vantage 3 comes in four colours.").assignments).toEqual([]);
  });

  it("reports the other-rate over justifications, not over sentences", () => {
    const text = [
      "The Vantage 3 comes in four colours.",
      "The cushioning is plush.",
      "It just feels right underfoot.",
      "Chosen because the club all wear them.",
    ].join(" ");
    const extraction = shoes(text);
    // Sentence 1 is description, 2 and 3 code (underfoot is a cushion cue), 4 is unmapped.
    expect(extraction.quality.segments).toBe(4);
    expect(extraction.quality.codedSegments).toBe(2);
    expect(extraction.quality.otherSegments).toBe(1);
    expect(extraction.quality.otherRate).toBeCloseTo(1 / 3, 10);
  });

  it("pools the rate across a wave rather than averaging per-response rates", () => {
    const terse = shoes("Chosen because the club all wear them.");
    const long = shoes(
      [
        "The cushioning is plush.",
        "It is light.",
        "It is in stock.",
        "Reviewers rate it highly.",
      ].join(" "),
    );
    expect(terse.quality.otherRate).toBe(1);
    expect(long.quality.otherRate).toBe(0);
    // A mean of the two rates is 0.5, which would say half of this wave's justifications were
    // unmapped. One of five were.
    expect(pooledOtherRate([terse, long])).toBeCloseTo(1 / 5, 10);
    expect(pooledOtherRate([])).toBe(0);
  });
});

/* ---- determinism and shape ------------------------------------------------------------------- */

const FULL_RESPONSE = `Based on your requirements — a stability shoe under $160, in a wide fit, for
daily road mileage — I'd recommend the **Hoka Sirocco 4**.

**Why this one:**
- Genuine stability for mild overpronation without feeling like a motion-control shoe
- Offered in 2E, so the toe box will not feel cramped
- At $148 it is comfortably under your budget
- Reviewers at Runner's World rate it highly over a full training block

**Trade-offs:**
- At 295 g it is heavier than a tempo shoe, so it is not the one for race day
- Currently out of stock in 2E at two of the three retailers I checked

It is also the pair my running club has standardised on, because half the group is entered in the same spring marathon.`;

describe("determinism and output shape", () => {
  it("returns byte-identical results on repeat, and does not leak regex state between calls", () => {
    const first = shoes(FULL_RESPONSE);
    cans("Multipoint, 30 hours of battery and excellent noise cancellation.");
    const second = shoes(FULL_RESPONSE);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it("sorts assignments by position in the response", () => {
    const extraction = shoes(FULL_RESPONSE);
    const starts = extraction.assignments.map((a) => a.span.start);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
  });

  it("stamps the lexicon version so two extraction versions can be diffed", () => {
    expect(shoes("The cushioning is plush.").lexiconVersion).toBe(REASON_LEXICON_VERSION);
  });

  it("handles an empty or punctuation-only response without inventing anything", () => {
    for (const text of ["", "   ", "\n\n", "..."]) {
      const extraction = shoes(text);
      expect(extraction.assignments).toEqual([]);
      expect(extraction.quality.otherRate).toBe(0);
    }
  });

  it("reads a full markdown answer end to end", () => {
    const extraction = shoes(FULL_RESPONSE);
    const positives = positiveReasonCodes(extraction);
    expect(positives).toContain("fit-stability");
    expect(positives).toContain("fit-width");
    expect(positives).toContain("value-price");
    expect(positives).toContain("evidence-reviews");
    const negatives = negativeReasonCodes(extraction);
    expect(negatives).toContain("fit-weight");
    expect(negatives).toContain("availability");
    // The running-club sentence is a real justification, stated with a connective, that this
    // vocabulary has no code for. Forcing it anywhere would be worse than reporting it.
    expect(codesFor(extraction)).toContain("other");
    expectSpansAreReal(FULL_RESPONSE, extraction);
  });
});
