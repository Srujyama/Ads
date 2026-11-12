/**
 * SPAN FINDING — where in a paragraph an entity was named.
 *
 * `resolve()` judges a phrase somebody already cut out. A raw response is not cut out: it is prose,
 * and §4 wants "cited raw spans" pointing back into the artifact. This finds the phrases.
 *
 * The method is a windowed scan followed by a global choice. Every window of up to `maxWindow`
 * words that STARTS on an entity-bearing word is resolved; then the winners are taken in order of
 * how good they are, each one consuming the words it covers. Choosing globally rather than
 * left-to-right is what keeps "I'd recommend the Hoka Sirocco 4" from being cited from "I'd" —
 * a greedy scan finds a mediocre answer at the first word and eats the good one behind it.
 *
 * Ranking is by outcome first (a product beats a competitor beats an ambiguity beats a bare brand),
 * then confidence, then the longest span. Length last is safe because prose inside a window shows
 * up as unmatched words and LOWERS a product's confidence, so the confidence comparison has already
 * discarded the bloated windows.
 *
 * WHERE THAT ARGUMENT BREAKS, and what is done about it:
 *
 *   - an `out-of-catalog` confidence does not depend on the extra words, because it is a statement
 *     about our shelf rather than about the text. Left alone, "the Nike Pegasus 41 is a solid
 *     alternative" would be cited to the end of the sentence. So a window may only extend past a
 *     brand through words that could be part of a designation: capitalised, numeric, filler, or a
 *     known model line of that brand. In all-lower-case text the first of those is unavailable and
 *     an unknown competitor model degrades to a brand-level mention — under-reading, not swallowing.
 *   - no designation contains a comma, a full stop or a bracket, so a window never crosses one.
 *     Without that, "AirPods Pro 2. Budget: Anker Tessera 45" happily resolves as one thing.
 *   - a brand alias that is an ordinary English word ("On") is dropped when it stands alone. Inside
 *     a single phrase `resolve()` reads a bare "On" as the brand, which is right when a caller hands
 *     it that phrase deliberately and wrong when it is the preposition in someone's sentence.
 *
 * Mentions never overlap: a span consumes its words. A product named twice is two mentions.
 */

import { defaultAliasIndex } from "./aliases";
import { tokenSpans, type TokenSpan } from "./normalize";
import { resolve, type ResolveOptions } from "./resolve";
import type { Resolution } from "./types";

export type EntityMention = {
  /** Character offset of the span in the text handed in. */
  start: number;
  end: number;
  /** The raw substring — quotable in an audit without re-deriving anything. */
  text: string;
  resolution: Resolution;
};

export type ScanOptions = ResolveOptions & {
  /** Longest window, in words. Seven covers "HOKA ONE ONE Sirocco 4 in wide" with room to spare. */
  maxWindow?: number;
};

const RANK: Record<Resolution["kind"], number> = {
  product: 4,
  "out-of-catalog": 3,
  ambiguous: 2,
  brand: 1,
  unresolved: 0,
};

/** Punctuation a product designation never contains, so a window never spans one. */
const BOUNDARY = /[.,;:!?()[\]{}"'‘’“”\n\r|/\\]/;

const isNumericSpan = (span: TokenSpan): boolean =>
  span.tokens.length > 0 && span.tokens.every((token) => /^\d+$/.test(token));

type Candidate = {
  headIndex: number;
  tailIndex: number;
  start: number;
  end: number;
  rank: number;
  resolution: Resolution;
};

export function scanText(text: string, options: ScanOptions = {}): EntityMention[] {
  const index = options.index ?? defaultAliasIndex();
  const maxWindow = options.maxWindow ?? 7;
  const spans = tokenSpans(text, index.options);
  const anyUppercase = /\p{Lu}/u.test(text);

  /** Known model lines, from any brand. Lets a lower-case designation extend a window. */
  const modelWords = index.modelWords;
  /** First token of every brand alias — where a mention is allowed to start. */
  const brandHeads = new Set<string>();
  for (const key of index.brandAliases.keys()) brandHeads.add(key.split(" ")[0]!);
  for (const key of index.nonCatalogBrandAliases.keys()) brandHeads.add(key.split(" ")[0]!);

  const bearing = (span: TokenSpan): boolean =>
    span.tokens.some(
      (token) => index.vocabulary.has(token) || brandHeads.has(token) || modelWords.has(token),
    );

  const extendable = (span: TokenSpan): boolean =>
    span.tokens.length === 0 ||
    span.capitalized ||
    isNumericSpan(span) ||
    span.tokens.some((token) => modelWords.has(token)) ||
    !anyUppercase;

  const candidates: Candidate[] = [];

  for (let head = 0; head < spans.length; head += 1) {
    const first = spans[head]!;
    // A mention starts on a word that could name something. Without this the scan proposes a
    // window for every word in the response and the best of them wins on noise.
    if (!bearing(first)) continue;

    let shapeBroken = false;
    for (let size = 1; size <= maxWindow && head + size <= spans.length; size += 1) {
      const last = spans[head + size - 1]!;
      if (size > 1) {
        const gap = text.slice(spans[head + size - 2]!.end, last.start);
        if (BOUNDARY.test(gap)) break;
        if (!extendable(last)) shapeBroken = true;
      }

      // Trailing filler is never part of a citation.
      let tailIndex = head + size - 1;
      while (tailIndex > head && spans[tailIndex]!.tokens.length === 0) tailIndex -= 1;
      const tail = spans[tailIndex]!;

      const resolution = resolve(text.slice(first.start, tail.end), options);
      const rank = RANK[resolution.kind];
      if (rank === 0) continue;
      // The shape guard applies only where confidence cannot police the window on its own.
      if (shapeBroken && resolution.kind === "out-of-catalog") continue;
      // A bare ambiguous brand word is prose until something corroborates it.
      if (resolution.kind === "brand" && index.brandAliasNeedsContext.has(resolution.normalized)) {
        continue;
      }

      candidates.push({
        headIndex: head,
        tailIndex,
        start: first.start,
        end: tail.end,
        rank,
        resolution,
      });
    }
  }

  /**
   * Which way a tie on confidence breaks depends on whether confidence was watching.
   *
   * A product's confidence already prices every extra word in the window, so two product windows
   * that tie differ only by prose one of them swallowed — "ASICS Resolute 9" and "ASICS Resolute 9
   * and the Brooks" are the same answer, and citing the second eats the Brooks mention behind it.
   * An out-of-catalog or ambiguous confidence is insensitive to the extra words, so there the
   * longer window is the more complete citation: "AirPods Pro 2", not "AirPods".
   */
  const preferLonger = (kind: Resolution["kind"]) => kind === "out-of-catalog" || kind === "ambiguous";

  candidates.sort((a, b) => {
    const byRank = b.rank - a.rank;
    if (byRank !== 0) return byRank;
    const byConfidence = b.resolution.confidence - a.resolution.confidence;
    if (Math.abs(byConfidence) > 1e-9) return byConfidence;
    const aLength = a.end - a.start;
    const bLength = b.end - b.start;
    const byLength = preferLonger(a.resolution.kind) ? bLength - aLength : aLength - bLength;
    return byLength || a.start - b.start;
  });

  const used = new Array<boolean>(spans.length).fill(false);
  const chosen: Candidate[] = [];
  for (const candidate of candidates) {
    let free = true;
    for (let i = candidate.headIndex; i <= candidate.tailIndex && free; i += 1) free = !used[i];
    if (!free) continue;
    for (let i = candidate.headIndex; i <= candidate.tailIndex; i += 1) used[i] = true;
    chosen.push(candidate);
  }

  return chosen
    .sort((a, b) => a.start - b.start)
    .map((candidate) => ({
      start: candidate.start,
      end: candidate.end,
      text: text.slice(candidate.start, candidate.end),
      resolution: candidate.resolution,
    }));
}
