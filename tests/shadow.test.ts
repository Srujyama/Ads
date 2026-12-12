import { describe, expect, test } from "vitest";
import { LISTING_DEFAULT } from "@/lib/audit/audit";
import { extractLine, type ExtractLine } from "@/lib/audit/extract";
import { createLineReader } from "@/lib/audit/parse";
import { sampleLog } from "@/lib/audit/sample";
import { offersFor, parseCampaigns, shadow, wordsOf } from "@/lib/shadow/tally";

const CSV = ["id,name,advertiser,bid,keywords", 'a,"Cairn Two-person tent",Cairn,0.70,"tents 2-person"', "b,Family tent,Cairn,0.66,tents", "c,Solo shelter,Bivy,0.44,tents;shelter", "d,Micro stove,Cinder,0.20,stoves", "e,Free thing,Nobody,0,tents"].join("\n");
const campaigns = parseCampaigns(CSV);
const visit = (path: string, over: Partial<ExtractLine> = {}): ExtractLine => ({ time: "t", agent: "ChatGPT-User", maker: "OpenAI", kind: "for a person", path, listing: true, status: 200, signed: false, ...over });

describe("what a visit was after", () => {
  test("the search words when the path has them", () => {
    expect(wordsOf("/search?q=backpacking+stove&page=2")).toEqual(["backpacking", "stove"]);
    expect(wordsOf("/s?k=two%20person%20tents")).toEqual(["two", "person", "tent"]);
  });
  test("otherwise the words of the path", () => {
    expect(wordsOf("/c/tents")).toEqual(["tent"]);
    expect(wordsOf("/p/corrie-alpine")).toEqual(["corrie", "alpine"]);
  });
});

describe("a campaign export", () => {
  test("reads quoted cells and leaves out a campaign with no bid", () => {
    expect(campaigns.map((c) => c.id)).toEqual(["a", "b", "c", "d"]);
    expect(campaigns[0]).toMatchObject({ name: "Cairn Two-person tent", advertiser: "Cairn", bid: 0.7 });
    expect(campaigns[0].keywords).toContain("tent");
  });
  test("says which column is missing", () => {
    expect(() => parseCampaigns("id,name\n1,x")).toThrow(/no bid, keywords column/);
  });
});

describe("what a visit would have been offered", () => {
  const terms = { toll: 0.02, floor: 0.25, slots: 2 };
  test("the best bids, each clearing just over the next one down", () => {
    expect(offersFor(["tent"], campaigns, terms)).toEqual([
      { id: "a", name: "Cairn Two-person tent", advertiser: "Cairn", bid: 0.7, clears: 0.67 },
      { id: "b", name: "Family tent", advertiser: "Cairn", bid: 0.66, clears: 0.45 },
    ]);
  });
  test("nothing under the floor, and the last one clears at the floor", () => {
    expect(offersFor(["stove"], campaigns, terms)).toEqual([]);
    expect(offersFor(["shelter"], campaigns, terms)).toEqual([{ id: "c", name: "Solo shelter", advertiser: "Bivy", bid: 0.44, clears: 0.25 }]);
  });
});

describe("the tally", () => {
  const terms = { toll: 0.02, floor: 0.25, slots: 2 };
  const day = [
    visit("/c/tents"),
    visit("/search?q=stove"),
    visit("/about", { listing: false }),
    visit("/c/tents", { status: 403 }),
    visit("/c/tents", { kind: "ai training", agent: "GPTBot" }),
  ];
  const t = shadow(day, campaigns, terms);
  test("counts only agents that came for a person, and prices a refused visit at nothing", () => {
    expect(t).toMatchObject({ visits: 3, refused: 1, withOffer: 1, offers: 2 });
  });
  test("gives the two ends: every visit tolled, or every visit carrying what there is", () => {
    expect(t.ifTolled).toBe(0.06);
    expect(t.fromListings).toBe(1.12);
    expect(t.ifCarried).toBe(1.16);
  });
  test("says what was looked for with nothing to offer", () => {
    expect(t.nothingFor).toEqual([{ words: "stove", n: 1 }]);
  });
  test("is the same every time on the made-up day", () => {
    const read = createLineReader();
    const lines = sampleLog().split("\n").flatMap((l) => { const hit = read(l); const row = hit ? extractLine(hit, LISTING_DEFAULT) : null; return row ? [row] : []; });
    const a = shadow(lines, campaigns, terms);
    expect(shadow(lines, campaigns, terms)).toEqual(a);
    expect(a.visits + a.refused).toBe(lines.filter((l) => l.kind === "for a person").length);
    expect(a.ifCarried).toBeGreaterThanOrEqual(a.ifTolled);
  });
});
