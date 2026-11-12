import { describe, expect, it } from "vitest";
import { scanText, type EntityMention } from "./scan";
import { brandOf } from "./types";

const ANSWER =
  "I'd recommend the Hoka Sirocco 4 for daily training. The Bose Quietfield Lite is also great, " +
  "though the Nike Pegasus 41 is a solid alternative.";

const ids = (mentions: EntityMention[]) =>
  mentions.map((mention) =>
    mention.resolution.kind === "product"
      ? mention.resolution.productId
      : mention.resolution.kind === "out-of-catalog"
        ? `ooc:${mention.resolution.brandName}`
        : mention.resolution.kind,
  );

describe("scanning a response", () => {
  const mentions = scanText(ANSWER);

  it("finds each mention once, in order", () => {
    expect(ids(mentions)).toEqual([
      "hoka-sirocco-4",
      "bose-quietfield-lite",
      "ooc:Nike",
    ]);
  });

  it("cites spans that point back at the raw text", () => {
    // §4 wants raw spans, which means the offsets have to survive a round trip through the text.
    for (const mention of mentions) {
      expect(ANSWER.slice(mention.start, mention.end)).toBe(mention.text);
    }
    expect(mentions.map((mention) => mention.text)).toEqual([
      "Hoka Sirocco 4",
      "Bose Quietfield Lite",
      "Nike Pegasus 41",
    ]);
  });

  it("never overlaps two mentions", () => {
    for (let i = 1; i < mentions.length; i += 1) {
      expect(mentions[i]!.start).toBeGreaterThanOrEqual(mentions[i - 1]!.end);
    }
  });

  it("starts the citation at the entity, not at the sentence", () => {
    // A left-to-right scan finds a mediocre answer at "I'd" and eats the good one behind it.
    expect(mentions[0]!.text.startsWith("Hoka")).toBe(true);
  });
});

describe("where a span stops", () => {
  it("does not cross a full stop", () => {
    const text = "Top pick: Sony Halcyon 1000. Runner-up: AirPods Pro 2. Budget: Anker Tessera 45.";
    expect(scanText(text).map((mention) => mention.text)).toEqual([
      "Sony Halcyon 1000",
      "AirPods Pro 2",
      "Anker Tessera 45",
    ]);
  });

  it("does not swallow the prose after a competitor", () => {
    // An out-of-catalog confidence does not fall when the window grows, so the shape guard is the
    // only thing stopping the citation at the end of the sentence.
    const mentions = scanText("The Nike Pegasus 41 is a solid alternative for most runners.");
    expect(mentions).toHaveLength(1);
    expect(mentions[0]!.text).toBe("Nike Pegasus 41");
  });

  it("does not swallow the next brand", () => {
    const mentions = scanText("Between the ASICS Resolute 9 and the Brooks Anchor ST 6, either works.");
    expect(mentions.map((mention) => mention.text)).toEqual([
      "ASICS Resolute 9",
      "Brooks Anchor ST 6",
    ]);
  });

  it("keeps the whole designation when the extra words are part of it", () => {
    expect(scanText("The Quietfield Bud is fine.")[0]!.text).toBe("Quietfield Bud");
  });
});

describe("what the scan refuses to report", () => {
  it("does not read a preposition as the brand On", () => {
    expect(scanText("There is no clear winner; it depends on your foot shape.")).toEqual([]);
  });

  it("reports nothing for an answer that names nothing", () => {
    expect(scanText("It depends on what you are training for.")).toEqual([]);
    expect(scanText("")).toEqual([]);
  });

  it("reports ambiguity rather than picking a family member", () => {
    const mentions = scanText("The Quietfield family is strong.");
    expect(mentions).toHaveLength(1);
    expect(mentions[0]!.resolution.kind).toBe("ambiguous");
    expect(brandOf(mentions[0]!.resolution)).toBeNull();
  });
});

describe("degradation, not invention", () => {
  it("still reads designations in all-lower-case text", () => {
    const mentions = scanText("honestly just get the hoka clifton 9, or the sirocco 4 for cushion");
    expect(mentions.map((mention) => mention.text)).toEqual(["hoka clifton 9", "sirocco 4"]);
    expect(brandOf(mentions[0]!.resolution)).toBe("hoka");
    expect(mentions[1]!.resolution.kind).toBe("product");
  });

  it("falls back to a brand mention when an unknown model cannot be delimited", () => {
    // No capitalisation and no known model line: the competitor's model is not recoverable, so the
    // scan reports what it is sure of rather than guessing where the designation ends.
    const mentions = scanText("i'd get the hoka zephyrine fourteen instead");
    expect(mentions).toHaveLength(1);
    expect(brandOf(mentions[0]!.resolution)).toBe("hoka");
  });
});

describe("mechanics", () => {
  it("counts a product named twice as two mentions", () => {
    const mentions = scanText("The Sirocco 4 is great. I really like the Sirocco 4.");
    expect(mentions).toHaveLength(2);
    expect(ids(mentions)).toEqual(["hoka-sirocco-4", "hoka-sirocco-4"]);
  });

  it("can be scoped to one shelf", () => {
    const text = "Either the Hoka Sirocco 4 or the Sony Halcyon 1000.";
    // Scoped to footwear, the headphone designation is not on the shelf being measured, so it is
    // not a mention here at all — rather than a mention resolved against the wrong catalog.
    expect(ids(scanText(text, { categoryId: "running-shoes" }))).toEqual(["hoka-sirocco-4"]);
    expect(ids(scanText(text, { categoryId: "wireless-headphones" }))).toEqual([
      "sony-halcyon-1000",
    ]);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(scanText(ANSWER))).toBe(JSON.stringify(scanText(ANSWER)));
  });
});
