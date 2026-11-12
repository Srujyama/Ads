import { describe, expect, it } from "vitest";
import {
  canonicalKey,
  canonicalTokens,
  editDistance,
  expandToken,
  foldDiacritics,
  normalizeText,
  singularize,
  tokenSimilarity,
  tokenSpans,
} from "./normalize";

describe("normalisation", () => {
  it("folds case and diacritics", () => {
    expect(foldDiacritics("Vérity")).toBe("Verity");
    expect(normalizeText("Sennheiser Vérity 5")).toBe("sennheiser verity 5");
  });

  it("splits letter/digit boundaries so a glued model number still tokenises", () => {
    expect(normalizeText("Halcyon1000")).toBe("halcyon 1000");
    expect(normalizeText("1080v13")).toBe("1080 v 13");
  });

  it("deletes apostrophes rather than splitting on them", () => {
    // "bose s" would put a stray token between the brand and the designation.
    expect(normalizeText("Bose's")).toBe("boses");
    expect(normalizeText("Bose’s")).toBe("boses");
  });

  it("is deterministic and idempotent on its own output", () => {
    const once = normalizeText("  HOKA ONE ONE — Sirocco 4  ");
    expect(once).toBe("hoka one one sirocco 4");
    expect(normalizeText(once)).toBe(once);
  });

  it("drops filler but keeps designation words", () => {
    expect(canonicalTokens("the best running shoes")).toEqual([]);
    expect(canonicalTokens("a pair of Quietfield Lite headphones")).toEqual(["quietfield", "lite"]);
  });

  it("keeps everything when stopword removal is off, for alias generation", () => {
    expect(canonicalTokens("running", { dropStopwords: false })).toEqual(["running"]);
    expect(canonicalTokens("running")).toEqual([]);
  });
});

describe("singularisation", () => {
  it("strips one trailing s", () => {
    expect(singularize("cliftons")).toBe("clifton");
    expect(singularize("buds")).toBe("bud");
  });

  it("leaves brand names that end in s alone", () => {
    // "brook", "adida" and "asic" would lose the brand on every plural-looking mention.
    expect(singularize("brooks")).toBe("brooks");
    expect(singularize("adidas")).toBe("adidas");
    expect(singularize("asics")).toBe("asics");
  });

  it("leaves -ss and -us endings alone", () => {
    expect(singularize("glass")).toBe("glass");
    expect(singularize("pegasus")).toBe("pegasus");
  });

  it("handles a two-letter model suffix pluralised", () => {
    expect(singularize("trs")).toBe("tr");
  });
});

describe("model-number spellings", () => {
  it("reads roman numerals as numbers", () => {
    expect(expandToken("iv")).toEqual(["4"]);
    expect(expandToken("mkii")).toEqual(["2"]);
  });

  it("leaves i, v and x alone", () => {
    // "V" and "X" are model letters far more often than they are numbers; "I" is a pronoun.
    expect(expandToken("v")).toEqual(["v"]);
    expect(expandToken("x")).toEqual(["x"]);
    expect(expandToken("i")).toEqual(["i"]);
  });

  it("drops a prefix that only introduces a number", () => {
    expect(expandToken("mark")).toEqual([]);
    expect(canonicalKey("Sirocco Mark 4")).toBe("sirocco 4");
    expect(canonicalKey("Sirocco IV")).toBe("sirocco 4");
  });
});

describe("similarity", () => {
  it("costs one edit on a long word and none on an exact match", () => {
    expect(editDistance("sirocco", "siroco")).toBe(1);
    expect(tokenSimilarity("sirocco", "sirocco")).toBe(1);
    expect(tokenSimilarity("quietfeld", "quietfield")).toBeGreaterThan(0.85);
  });

  it("never treats two different numbers as similar", () => {
    // The single most expensive mistake available: Clifton 9 and Clifton 10 are different shoes.
    expect(tokenSimilarity("9", "10")).toBe(0);
    expect(tokenSimilarity("1000", "1001")).toBe(0);
  });

  it("is exact-only on short words", () => {
    expect(tokenSimilarity("bud", "bad")).toBe(0);
    expect(tokenSimilarity("st", "tr")).toBe(0);
  });

  it("rejects words that merely look alike", () => {
    expect(tokenSimilarity("helix", "helios")).toBe(0);
    expect(tokenSimilarity("sirocco", "solace")).toBe(0);
  });

  it("gives up early instead of walking the whole matrix", () => {
    expect(editDistance("a".repeat(40), "b".repeat(40), 2)).toBe(3);
  });
});

describe("token spans", () => {
  const text = "The Hoka Sirocco 4 is great.";

  it("points back at the raw text", () => {
    const spans = tokenSpans(text);
    const sirocco = spans.find((span) => span.tokens.includes("sirocco"));
    expect(sirocco).toBeDefined();
    expect(text.slice(sirocco!.start, sirocco!.end)).toBe("Sirocco");
  });

  it("records capitalisation and empties filler", () => {
    const spans = tokenSpans(text);
    expect(spans.find((span) => span.text === "The")?.tokens).toEqual([]);
    expect(spans.find((span) => span.text === "Hoka")?.capitalized).toBe(true);
    expect(spans.find((span) => span.text === "great")?.capitalized).toBe(false);
  });

  it("splits a glued designation into two tokens under one span", () => {
    const spans = tokenSpans("Halcyon1000");
    expect(spans).toHaveLength(1);
    expect(spans[0]!.tokens).toEqual(["halcyon", "1000"]);
  });
});
