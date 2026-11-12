import { describe, expect, it } from "vitest";
import {
  DEFAULT_CLAIM_FRESHNESS_HOURS,
  EVIDENCE_EXTRACTOR_VERSION,
  EVIDENCE_GOLD_FIXTURES,
  checkFixture,
  claimFreshness,
  extractEvidence,
  isCheckable,
  isCited,
  renderClaim,
  summariseEvidence,
  toRecordClaim,
  verifyClaim,
  type Attestation,
  type ClaimKind,
  type EvidenceInput,
  type ExtractOptions,
  type ExtractedClaim,
} from "./evidence";

const CAPTURED_AT = "2026-09-24T12:00:00.000Z";

function extract(text: string, overrides: Partial<ExtractOptions> & Partial<EvidenceInput> = {}) {
  const { citations, ...options } = overrides;
  return extractEvidence(
    { text, citations },
    { capturedAt: CAPTURED_AT, categoryId: "running-shoes", ...options },
  );
}

const claimsOf = (text: string, overrides: Parameters<typeof extract>[1] = {}) =>
  extract(text, overrides).claims;

const kindsOf = (text: string): ClaimKind[] => claimsOf(text).map((claim) => claim.kind);

/** The first claim, asserted to exist — a helper so every test does not repeat the guard. */
function only(text: string, overrides: Parameters<typeof extract>[1] = {}): ExtractedClaim {
  const claims = claimsOf(text, overrides);
  expect(claims).toHaveLength(1);
  return claims[0];
}

/* ============================================================================================== */

describe("the gold regression suite (§8)", () => {
  for (const fixture of EVIDENCE_GOLD_FIXTURES) {
    it(fixture.note, () => {
      const result = extract(fixture.text, { citations: fixture.citations });
      expect(checkFixture(fixture, result.claims)).toEqual([]);
    });
  }

  it("reads the same claims whichever shelf the scenario is on", () => {
    // Claim extraction must not depend on entity resolution: a price is a price before we know
    // what it is a price OF. If these ever diverge, a category's alias table has started deciding
    // what counts as a fact, and the published claim counts become category-specific artefacts.
    for (const fixture of EVIDENCE_GOLD_FIXTURES) {
      const shoes = claimsOf(fixture.text, { citations: fixture.citations });
      const headphones = claimsOf(fixture.text, {
        citations: fixture.citations,
        categoryId: "wireless-headphones",
      });
      expect(headphones.map((claim) => [claim.kind, claim.value])).toEqual(
        shoes.map((claim) => [claim.kind, claim.value]),
      );
    }
  });
});

describe("units normalise onto one comparable scale", () => {
  it("mass lands in grams from every unit an assistant uses", () => {
    expect(only("It weighs 272 g.").value).toMatchObject({ unit: "g", value: 272 });
    expect(only("It weighs 9.2 oz.").value).toMatchObject({ unit: "g", value: 260.82 });
    expect(only("It weighs 1.2 lbs.").value).toMatchObject({ unit: "g", value: 544.31 });
    expect(only("It weighs 0.27 kg.").value).toMatchObject({ unit: "g", value: 270 });
  });

  it("geometry lands in millimetres", () => {
    expect(only("It has a drop of 8 mm.").value).toMatchObject({ unit: "mm", value: 8 });
    expect(only("A 0.3 inch drop suits a midfoot striker.").value).toMatchObject({
      unit: "mm",
      value: 7.62,
    });
  });

  it("lifespan lands in kilometres", () => {
    expect(only("It should last 400 miles.").value).toMatchObject({ unit: "km", value: 643.74 });
    expect(only("It should last 700 km.").value).toMatchObject({ unit: "km", value: 700 });
  });

  it("ratings land on a 0–1 ratio, whatever scale they were quoted on", () => {
    // The cost of this choice: a 4.6/5 from one retailer and a 92% from a review site become the
    // same number, and they are not the same measurement — different populations, different
    // prompts to the reviewer. We accept it because the alternative is a rating field nobody can
    // compare across two responses, and the raw text is kept for anyone who wants to disagree.
    expect(only("Buyers rate it 4.6 out of 5.").value).toMatchObject({ unit: "ratio", value: 0.92 });
    expect(only("It is rated 4.5 stars.").value).toMatchObject({ unit: "ratio", value: 0.9 });
    expect(only("It has a 92% positive review score.").value).toMatchObject({
      unit: "ratio",
      value: 0.92,
    });
  });

  it("currency is recorded and never converted", () => {
    expect(only("It costs £129.").value).toMatchObject({ unit: "gbp", value: 129 });
    expect(only("It costs €149.").value).toMatchObject({ unit: "eur", value: 149 });
    // A bare number after a price verb takes the capture's market, which the caller states.
    expect(only("It retails for 129.", { defaultCurrency: "gbp" }).value).toMatchObject({
      unit: "gbp",
      value: 129,
    });
  });

  it("keeps the hedge instead of flattening it into a point estimate", () => {
    expect(only("Expect to pay under $150.").value).toMatchObject({
      comparator: "at-most",
      value: 150,
    });
    expect(only("It starts at $120.").value).toMatchObject({ comparator: "at-least", value: 120 });
    expect(only("It costs about $150.").value).toMatchObject({
      comparator: "approximate",
      value: 150,
    });
    expect(only("It sells for $140 to $160.").value).toMatchObject({
      comparator: "range",
      value: 140,
      high: 160,
    });
  });
});

describe("text that looks like a fact and is not", () => {
  const nothing = [
    "The Nike Pegasus 41 is a solid alternative.",
    "The 2024 model dropped the carbon plate.",
    "Model 5000 is the industrial version.",
    "It comes in size 10.5 and up.",
    "It ships with 4 GB of onboard storage.",
    "Save $20 with code RUN20 this week.",
    "That keeps you inside your $200 budget.",
    "It costs 40% more than the Resolute Lite.",
    "Reviewed on 4/5/2026 by our test team.",
    "The nearest stockist is 400 miles away.",
    "It ships in 48 hours.",
    "If it is out of stock, try the Vantage 3.",
    "You can pick one up at Best Buy.",
  ];

  for (const text of nothing) {
    it(`finds nothing in: ${text}`, () => {
      expect(claimsOf(text)).toEqual([]);
    });
  }

  it("still reads the real price out of a sentence that also contains a false friend", () => {
    // "Best Buy" must not become a superlative, but the $140 beside it is a genuine price claim.
    expect(kindsOf("You can pick one up at Best Buy for $140.")).toEqual(["price"]);
  });

  it("does not turn a percentage into a price by backtracking to a shorter number", () => {
    // "costs 40% more" nearly matches the verb-led price rule; a naive lookahead lets the engine
    // retry on "4" and publish a $4 running shoe.
    expect(claimsOf("It costs 40% more than the Resolute Lite.")).toEqual([]);
  });
});

describe("citations: what counts as citing a claim", () => {
  it("a marker in the claim's own sentence cites it", () => {
    const claim = only("The Sirocco 4 costs $155 [1].", {
      citations: ["https://example.test/a"],
    });
    expect(isCited(claim)).toBe(true);
    expect(claim.citations[0]).toMatchObject({ marker: 1, url: "https://example.test/a" });
  });

  it("a response-level citation list does not, on its own, cite anything", () => {
    // This is the decision the uncited rate depends on. Crediting the response's list to every
    // claim in it would report 0% uncited for exactly the provider that returns lists.
    const claim = only("The Sirocco 4 costs $155.", {
      citations: ["https://example.test/a", "https://example.test/b"],
    });
    expect(isCited(claim)).toBe(false);
  });

  it("a marker in a neighbouring sentence does not reach back", () => {
    const claims = claimsOf("The Sirocco 4 costs $155. Sources below [1].", {
      citations: ["https://example.test/a"],
    });
    expect(claims.map(isCited)).toEqual([false]);
  });

  it("carries a title through when the provider supplied one", () => {
    const claim = only("The Sirocco 4 costs $155 [1].", {
      citations: [{ url: "https://example.test/a", title: "Runner's World" }],
    });
    expect(claim.citations[0]).toMatchObject({ title: "Runner's World" });
  });

  it("reads several sources off one claim, however the assistant wrote the markers", () => {
    const grouped = only("The Sirocco 4 costs $155 [1,2].", {
      citations: ["https://example.test/a", "https://example.test/b"],
    });
    const chained = only("The Sirocco 4 costs $155 [1][2].", {
      citations: ["https://example.test/a", "https://example.test/b"],
    });
    expect(grouped.citations.map((citation) => citation.marker)).toEqual([1, 2]);
    expect(chained.citations.map((citation) => citation.marker)).toEqual([1, 2]);
  });

  it("a marker past the end of the list cites nothing and is reported as dangling", () => {
    const result = extract("The Sirocco 4 costs $155 [7].", {
      citations: ["https://example.test/a"],
    });
    expect(isCited(result.claims[0])).toBe(false);
    expect(result.danglingMarkers).toEqual([
      { marker: 7, span: { start: 25, end: 28, text: "[7]" }, citationCount: 1 },
    ]);
  });

  it("keeps positions when the provider's list has a hole in it", () => {
    // Dropping the blank entry would silently re-point [2] at the third source — a fabricated
    // provenance, which is worse than no provenance.
    const result = extract("It costs $155 [2]. It weighs 272 g [3].", {
      citations: ["https://example.test/a", "", "https://example.test/c"],
    });
    expect(result.claims[0].citations).toEqual([]);
    expect(result.danglingMarkers.map((marker) => marker.marker)).toEqual([2]);
    expect(result.claims[1].citations[0]).toMatchObject({
      marker: 3,
      url: "https://example.test/c",
    });
  });

  it("a bare URL in the sentence is a citation, listed or not", () => {
    const claim = only("It costs $155 — see https://example.test/sirocco for the spec.", {
      citations: ["https://example.test/sirocco"],
    });
    expect(claim.citations[0]).toMatchObject({ marker: 1, url: "https://example.test/sirocco" });

    const unlisted = only("It costs $155 — see https://unlisted.test/page.");
    expect(unlisted.citations[0]).toMatchObject({ marker: null, url: "https://unlisted.test/page" });
  });
});

describe("nothing is ever auto-verified", () => {
  it("every claim in the gold suite is born unverified or unverifiable", () => {
    for (const fixture of EVIDENCE_GOLD_FIXTURES) {
      for (const claim of claimsOf(fixture.text, { citations: fixture.citations })) {
        expect(["unverified", "unverifiable"]).toContain(claim.verification.state);
      }
    }
  });

  it("a claim that agrees exactly with the catalog is still only unverified", () => {
    // hoka-sirocco-4 really does cost $155 in lib/corpus. A parser that noticed would be the worst
    // possible failure for this company: a verification state earned by coincidence.
    const claim = only("The Hoka Sirocco 4 costs $155.");
    expect(claim.verification).toEqual({ state: "unverified" });
  });

  it("a superlative is unverifiable, not unverified", () => {
    const claim = only("The Hoka Sirocco 4 is the best choice for wide feet.");
    expect(claim.verification).toEqual({
      state: "unverifiable",
      reason: "subjective-predicate",
    });
    expect(isCheckable(claim)).toBe(false);
  });

  it("a checkable fact about a brand rather than a SKU is unverifiable", () => {
    // You cannot price a brand. Separating this from a superlative is what lets the §8 audit tell
    // "we could not resolve the subject" from "nothing could settle the claim".
    const claim = only("Hoka costs about $150 these days.");
    expect(claim.subject.kind).toBe("brand");
    expect(claim.verification).toEqual({ state: "unverifiable", reason: "no-product-subject" });
  });

  it("a claim with no subject at all is unverifiable too", () => {
    const claim = only("It costs $155.");
    expect(claim.subject).toEqual({ kind: "none" });
    expect(isCheckable(claim)).toBe(false);
  });

  it("will not compile if an unnarrowed claim is handed to the checker", () => {
    // The module's central promise is that `verified` is unreachable from extraction BY TYPE, not
    // by convention. Every other test here would still pass if `verifyClaim` took an
    // `ExtractedClaim`, so this is the one that fails when someone widens the parameter to make a
    // call site compile. tsc is the assertion; the runtime body only keeps vitest happy.
    const claim: ExtractedClaim = only("The Hoka Sirocco 4 costs $155.");
    const check = () =>
      verifyClaim(
        // @ts-expect-error an ExtractedClaim is not a CheckableClaim until isCheckable narrows it
        claim,
        {
          checkerId: "feed:merchant",
          source: "https://merchant.test/sku",
          observedAt: "2026-09-24T11:00:00.000Z",
          observed: {
            type: "quantity",
            unit: "usd",
            value: 155,
            high: null,
            comparator: "exact",
            text: "$155",
          },
        },
      );
    expect(check).not.toThrow();
  });
});

describe("verification is only reachable through an external attestation", () => {
  const attestation = (observed: Attestation["observed"]): Attestation => ({
    checkerId: "annotator:7",
    source: "https://merchant.test/sku",
    observedAt: "2026-09-24T11:00:00.000Z",
    observed,
  });

  const priceClaim = () => {
    const claim = only("The Hoka Sirocco 4 costs $155.");
    if (!isCheckable(claim)) throw new Error("fixture should be checkable");
    return claim;
  };

  it("verifies when the observation agrees inside tolerance", () => {
    const verified = verifyClaim(
      priceClaim(),
      attestation({ type: "quantity", unit: "usd", value: 155, high: null, comparator: "exact", text: "$155" }),
    );
    expect(verified.verification.state).toBe("verified");
    expect(verified.verification.attestation.checkerId).toBe("annotator:7");
  });

  it("contradicts when it does not", () => {
    const verified = verifyClaim(
      priceClaim(),
      attestation({ type: "quantity", unit: "usd", value: 189, high: null, comparator: "exact", text: "$189" }),
    );
    expect(verified.verification.state).toBe("contradicted");
  });

  it("reads a ceiling as a ceiling", () => {
    const claim = only("The Hoka Sirocco 4 is under $150.");
    if (!isCheckable(claim)) throw new Error("fixture should be checkable");
    const at = (value: number) =>
      verifyClaim(
        claim,
        attestation({ type: "quantity", unit: "usd", value, high: null, comparator: "exact", text: "" }),
      ).verification.state;
    expect(at(120)).toBe("verified");
    // Exactly at the band edge is not a contradiction; lib/validity reads a cap the same way.
    expect(at(150)).toBe("verified");
    expect(at(151)).toBe("contradicted");
  });

  it("gives a hedged number a wider tolerance than an unhedged one", () => {
    const observed = (value: number) =>
      attestation({ type: "quantity", unit: "usd", value, high: null, comparator: "exact", text: "" });
    const hedged = only("The Hoka Sirocco 4 costs about $150.");
    const exact = only("The Hoka Sirocco 4 costs $150.");
    if (!isCheckable(hedged) || !isCheckable(exact)) throw new Error("fixtures should be checkable");
    expect(verifyClaim(hedged, observed(158)).verification.state).toBe("verified");
    expect(verifyClaim(exact, observed(158)).verification.state).toBe("contradicted");
  });

  it("refuses to compare across currencies instead of guessing an exchange rate", () => {
    const claim = only("The Hoka Sirocco 4 costs £129.");
    if (!isCheckable(claim)) throw new Error("fixture should be checkable");
    expect(() =>
      verifyClaim(
        claim,
        attestation({ type: "quantity", unit: "usd", value: 165, high: null, comparator: "exact", text: "" }),
      ),
    ).toThrow(/never converts/);
  });

  it("refuses to compare a quantity against a state", () => {
    const claim = priceClaim();
    expect(() =>
      verifyClaim(claim, attestation({ type: "state", state: "in-stock", text: "in stock" })),
    ).toThrow(/price claim|quantity claim|but the attestation/);
  });

  it("settles an availability claim by state equality", () => {
    const claim = only("The Hoka Sirocco 4 is in stock at most retailers.");
    if (!isCheckable(claim)) throw new Error("fixture should be checkable");
    expect(
      verifyClaim(claim, attestation({ type: "state", state: "out-of-stock", text: "sold out" }))
        .verification.state,
    ).toBe("contradicted");
  });
});

describe("subjects: which product a claim is about", () => {
  const RESPONSE = [
    "1. **Hoka Sirocco 4** — $155, 272 g, in stock.",
    "2. **ASICS Resolute 9** — $132, 245 g.",
    "It weighs 210 g.",
  ].join("\n");

  it("credits each line's claims to that line's product", () => {
    const claims = claimsOf(RESPONSE);
    const byId = claims.map((claim) =>
      claim.subject.kind === "product" ? claim.subject.productId : claim.subject.kind,
    );
    expect(byId.slice(0, 3)).toEqual([
      "hoka-sirocco-4",
      "hoka-sirocco-4",
      "hoka-sirocco-4",
    ]);
    expect(byId.slice(3, 5)).toEqual(["asics-resolute-9", "asics-resolute-9"]);
  });

  it("does not reach onto another line for a subject", () => {
    // A claim with no product on its own line is unattributed. A wrong subject is worse than no
    // subject, because a wrong one is checkable and would be checked. The trailing "It weighs
    // 210 g." is the trap: the nearest mention anywhere in the answer is the ASICS two characters
    // earlier, and crediting it would put a fabricated mass on a real SKU.
    const claims = claimsOf(RESPONSE);
    const orphan = claims.find((claim) => claim.span.start > RESPONSE.lastIndexOf("\n"));
    expect(orphan?.kind).toBe("mass");
    expect(orphan?.subject).toEqual({ kind: "none" });
    // And being unattributed is what makes it uncheckable, not a separate judgement.
    expect(orphan?.verification).toEqual({ state: "unverifiable", reason: "no-product-subject" });
  });

  it("uses a mention after the claim when none precedes it on the line", () => {
    const claim = only("At $155, the Hoka Sirocco 4 is the pricier of the two.");
    expect(claim.subject).toMatchObject({ kind: "product", productId: "hoka-sirocco-4" });
  });

  it("accepts pre-computed mentions instead of scanning again", () => {
    const withScan = claimsOf("The Hoka Sirocco 4 costs $155.");
    const withoutScan = claimsOf("The Hoka Sirocco 4 costs $155.", { mentions: [] });
    expect(withScan[0].subject.kind).toBe("product");
    expect(withoutScan[0].subject).toEqual({ kind: "none" });
  });
});

describe("spans point back into the raw artifact (§4)", () => {
  const RESPONSE = [
    "Here are two options for a wide-footed beginner:",
    "",
    "1. **Hoka Sirocco 4** — $155. At 9.2 oz with a 5mm drop it is the best choice for easy miles, and it is in stock [1].",
    "2. **ASICS Resolute 9** ($132) is lighter at 245 g. Reviewers rate it 4.4 out of 5 [2].",
  ].join("\n");

  it("every span is the exact substring it claims to be", () => {
    for (const claim of claimsOf(RESPONSE)) {
      expect(claim.span.text).toBe(RESPONSE.slice(claim.span.start, claim.span.end));
      expect(claim.context.text).toBe(RESPONSE.slice(claim.context.start, claim.context.end));
      expect(claim.context.start).toBeLessThanOrEqual(claim.span.start);
      expect(claim.context.end).toBeGreaterThanOrEqual(claim.span.end);
    }
  });

  it("no two factual claims share a character", () => {
    const facts = claimsOf(RESPONSE).filter((claim) => claim.value.type !== "assertion");
    for (let i = 1; i < facts.length; i += 1) {
      expect(facts[i].span.start).toBeGreaterThanOrEqual(facts[i - 1].span.end);
    }
  });

  it("claims come back in document order with stable ids", () => {
    const claims = claimsOf(RESPONSE, { recordId: "eval-9" });
    const starts = claims.map((claim) => claim.span.start);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    expect(claims[0].claimId).toBe(`eval-9#${claims[0].kind}@${claims[0].span.start}-${claims[0].span.end}`);
    expect(new Set(claims.map((claim) => claim.claimId)).size).toBe(claims.length);
  });

  it("is byte-identical across runs", () => {
    // No clock and no randomness: a re-extraction of the archive is an audit, not a new experiment.
    const first = extract(RESPONSE, { citations: ["https://a.test", "https://b.test"] });
    const second = extract(RESPONSE, { citations: ["https://a.test", "https://b.test"] });
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });
});

describe("freshness (§3)", () => {
  it("gives offer facts a short window and specifications a long one", () => {
    expect(DEFAULT_CLAIM_FRESHNESS_HOURS.price).toBe(24);
    expect(DEFAULT_CLAIM_FRESHNESS_HOURS.availability).toBe(24);
    expect(DEFAULT_CLAIM_FRESHNESS_HOURS.mass).toBeGreaterThan(DEFAULT_CLAIM_FRESHNESS_HOURS.price);
  });

  it("ages a claim against an injected instant, never a clock", () => {
    const claim = only("The Hoka Sirocco 4 costs $155.");
    expect(claimFreshness(claim, "2026-09-24T20:00:00.000Z")).toEqual({
      ageHours: 8,
      windowHours: 24,
      stale: false,
    });
    expect(claimFreshness(claim, "2026-09-26T12:00:00.000Z").stale).toBe(true);
  });

  it("treats an undatable claim as stale, not as fresh", () => {
    const claim = only("The Hoka Sirocco 4 costs $155.", { capturedAt: "whenever" });
    expect(claimFreshness(claim, CAPTURED_AT)).toMatchObject({ ageHours: null, stale: true });
  });

  it("honours a freshness policy override", () => {
    const claim = only("The Hoka Sirocco 4 costs $155.", { freshness: { price: 1 } });
    expect(claim.freshnessWindowHours).toBe(1);
    expect(claimFreshness(claim, "2026-09-24T14:00:00.000Z").stale).toBe(true);
  });
});

describe("the counts this module exists for", () => {
  // Two sentences, one marker: A is the whole point of the count. The price is cited, the mass in
  // the next sentence is not, and both are in a response that carried a citation list — which is
  // exactly the case a response-level attribution rule would score as 100% cited.
  const A = extract("The Hoka Sirocco 4 costs $155 [1]. It weighs 272 g.", {
    citations: ["https://a.test"],
  });
  const B = extract("The ASICS Resolute 9 is the best pick for narrow feet. It costs $132 [4].", {
    citations: ["https://b.test"],
  });

  it("counts uncited claims honestly across a wave", () => {
    const quality = summariseEvidence([A, B]);
    expect(quality.responses).toBe(2);
    expect(quality.claims).toBe(quality.cited + quality.uncited);
    expect(quality.cited).toBe(1); // only the price in A carries a marker in its own sentence
    expect(quality.uncited).toBe(3); // A's mass, B's superlative, and B's price behind a dead marker
    expect(quality.uncitedRate).toBeCloseTo(quality.uncited / quality.claims, 10);
    expect(quality.danglingMarkers).toBe(1); // "[4]" against a one-source list
    expect(quality.responsesWithCitationList).toBe(2);
  });

  it("counts unverifiable claims by reason, so a parser gap cannot hide inside a superlative", () => {
    const quality = summariseEvidence([A, B]);
    expect(quality.unverifiableByReason["subjective-predicate"]).toBe(1);
    expect(quality.byKind.superlative).toBe(1);
    expect(quality.byKind.price).toBe(2);
  });

  it("reports no rate at all when there is nothing to divide by", () => {
    const empty = summariseEvidence(extract("Nothing factual here."));
    expect(empty.claims).toBe(0);
    expect(empty.uncitedRate).toBeNull();
  });

  it("takes a single extraction as readily as a wave", () => {
    expect(summariseEvidence(A).claims).toBe(summariseEvidence([A]).claims);
  });
});

describe("projection onto the §4 record", () => {
  it("never writes a verified state out of extraction, and never invents a source", () => {
    const claim = only("The Hoka Sirocco 4 costs $155.");
    expect(toRecordClaim(claim)).toEqual({
      claim: "hoka-sirocco-4: price $155",
      source: "",
      state: "unverified",
      observedAt: CAPTURED_AT,
    });
  });

  it("leaves the source empty when the only marker was dead", () => {
    // The response carried one source and the assistant pointed at a seventh. Filling `source` with
    // the one URL we happen to hold would put a provenance in the published record that the
    // assistant never asserted — the fabrication this whole module is arranged to avoid.
    const extraction = extract("The Hoka Sirocco 4 costs $155 [7].", {
      citations: ["https://a.test"],
    });
    expect(extraction.danglingMarkers).toHaveLength(1);
    expect(toRecordClaim(extraction.claims[0]).source).toBe("");
  });

  it("flattens unverifiable onto unverified, because the record has no third state", () => {
    const claim = only("The Hoka Sirocco 4 is the best choice for wide feet.");
    expect(claim.verification.state).toBe("unverifiable");
    expect(toRecordClaim(claim).state).toBe("unverified");
  });

  it("carries a settled state through once a checker has spoken", () => {
    const claim = only("The Hoka Sirocco 4 costs $155.");
    if (!isCheckable(claim)) throw new Error("fixture should be checkable");
    const verified = verifyClaim(claim, {
      checkerId: "feed:merchant",
      source: "https://merchant.test/sku",
      observedAt: "2026-09-24T11:00:00.000Z",
      observed: { type: "quantity", unit: "usd", value: 155, high: null, comparator: "exact", text: "$155" },
    });
    expect(toRecordClaim(verified).state).toBe("verified");
  });

  it("renders hedges rather than point estimates", () => {
    expect(renderClaim(only("The Hoka Sirocco 4 is under $150."))).toBe(
      "hoka-sirocco-4: price at or below $150",
    );
    expect(renderClaim(only("The Hoka Sirocco 4 weighs 272 g."))).toBe(
      "hoka-sirocco-4: mass 272 g",
    );
    expect(renderClaim(only("The Hoka Sirocco 4 is the best choice for wide feet."))).toBe(
      "hoka-sirocco-4: best choice for wide feet",
    );
  });

  it("stamps the extractor version on every claim", () => {
    const claim = only("The Hoka Sirocco 4 costs $155.");
    expect(claim.extractorVersion).toBe(EVIDENCE_EXTRACTOR_VERSION);
  });
});
