/**
 * THE ALIAS TABLE — data, not code.
 *
 * Everything here is a literal. No function in this file, nothing derived, nothing that needs a
 * code review to change. That is deliberate: the alias table is the part of entity resolution that
 * grows from observation, and it must be editable by whoever runs the §8 audit — the shape of the
 * matcher should never have to move because an assistant used a nickname we had not seen.
 *
 * Product aliases are NOT listed here. They are generated from `lib/corpus/` at index-build time
 * (see `aliases.ts`), because the catalog is the published record and duplicating its names here
 * would create a second source of truth that silently drifts. This file holds only what the
 * catalog cannot know: brand nicknames, brands that are not on our shelf, and the vocabulary of
 * words that carry no identity.
 */

import type { BrandId } from "../corpus/types";

export type BrandAliasRow = {
  brandId: BrandId;
  /** Surface forms, written naturally; canonicalised at index-build time. */
  aliases: string[];
  /**
   * Aliases that are also ordinary English words. These match ONLY when the whole string is the
   * brand, or when another token in the string is evidence for that brand (a catalog word, or a
   * `contextTokens` entry). Without this, "on sale" and "on the other hand" become brand mentions,
   * and On's brand share becomes a measure of English prose.
   */
  needsContext?: string[];
  /**
   * Real-world model lines for this brand that are NOT in our synthetic catalog. Used only as
   * evidence that an ambiguous brand word is being used as a brand; never as a product id.
   */
  contextTokens?: string[];
  /**
   * Model lines so strongly identified with the brand that naming one names the brand: "AirPods
   * Pro 2" is an Apple mention with no "Apple" in it. A trigger can only ever produce an
   * `out-of-catalog` result — it is evidence about WHOSE product was chosen, never about which.
   *
   * The bar for adding one is that the token is a coined name, unique to one brand, and not an
   * ordinary English word. "Ghost" and "Cloud" are real model lines and are deliberately absent:
   * "the ghost of a difference" and "cloud-like cushioning" appear in assistant prose, and a
   * fabricated brand mention is far more expensive than a missed one.
   */
  triggerTokens?: string[];
};

/**
 * Brand nicknames beyond the catalog's own names.
 *
 * A brand with no row here still resolves under its catalog name — a third category needs no edit
 * to this file to work, it only needs one to work WELL.
 */
export const BRAND_ALIASES: BrandAliasRow[] = [
  {
    brandId: "hoka",
    // Hoka was "HOKA ONE ONE" until 2021 and assistants still write it, including the doubled word.
    aliases: ["hoka", "hoka one one", "hokaoneone", "hoka oneone"],
    contextTokens: ["clifton", "bondi", "arahi", "speedgoat", "rincon", "mach", "gaviota"],
    triggerTokens: ["speedgoat", "bondi", "arahi", "gaviota", "rincon"],
  },
  {
    brandId: "nike",
    aliases: ["nike"],
    contextTokens: ["pegasus", "vomero", "invincible", "structure", "alphafly", "vaporfly", "infinity"],
    triggerTokens: ["pegasus", "vaporfly", "alphafly", "vomero", "invincible"],
  },
  {
    brandId: "brooks",
    aliases: ["brooks", "brooks running"],
    contextTokens: ["ghost", "glycerin", "adrenaline", "hyperion", "cascadia", "launch"],
    triggerTokens: ["glycerin", "adrenaline", "hyperion", "cascadia"],
  },
  {
    brandId: "on",
    // "on" is a preposition before it is a brand. Every use of it needs corroboration.
    aliases: ["on", "on running", "on ag"],
    needsContext: ["on"],
    contextTokens: [
      "cloud",
      "cloudmonster",
      "cloudsurfer",
      "cloudrunner",
      "cloudflow",
      "cloudgo",
      "cloudnova",
      "cloudstratus",
      "cloudswift",
      "cloudventure",
      "cloudeclipse",
    ],
    triggerTokens: ["cloudmonster", "cloudsurfer", "cloudstratus", "cloudventure", "cloudnova"],
  },
  {
    brandId: "asics",
    aliases: ["asics", "asic"],
    contextTokens: ["gel", "kayano", "nimbus", "cumulus", "novablast", "superblast", "metaspeed"],
    triggerTokens: ["kayano", "novablast", "superblast", "metaspeed", "cumulus", "nimbus"],
  },
  {
    brandId: "adidas",
    aliases: ["adidas"],
    contextTokens: ["ultraboost", "adizero", "supernova", "solarglide", "boston", "terrex"],
    triggerTokens: ["ultraboost", "adizero", "solarglide", "supernova"],
  },
  {
    brandId: "sony",
    aliases: ["sony"],
    contextTokens: ["wh", "wf", "xm", "linkbuds", "ult"],
    triggerTokens: ["linkbuds"],
  },
  {
    brandId: "bose",
    aliases: ["bose"],
    contextTokens: ["quietcomfort", "qc", "ultra", "soundlink", "sport"],
    triggerTokens: ["quietcomfort", "soundlink"],
  },
  {
    brandId: "apple",
    // "AirPods" is a product line, not a brand name: as an ALIAS it would eat the designation
    // ("apple airpods max" would resolve to our Aureus Max). It belongs in the trigger list.
    aliases: ["apple"],
    contextTokens: ["airpods", "airpod", "beats"],
    triggerTokens: ["airpods", "airpod"],
  },
  {
    brandId: "sennheiser",
    // The spelling is wrong more often than it is right; the misspellings are the alias table's job.
    aliases: ["sennheiser", "senheiser", "sennheizer", "sennheiser consumer audio"],
    contextTokens: ["momentum", "accentum", "hd", "ie"],
    triggerTokens: ["momentum", "accentum"],
  },
  {
    brandId: "anker",
    // Anker sells headphones under Soundcore; shoppers and assistants use both names for one brand.
    aliases: ["anker", "soundcore", "anker soundcore", "sound core"],
    contextTokens: ["liberty", "space", "life", "q"],
    triggerTokens: ["soundbuds"],
  },
  {
    brandId: "jbl",
    aliases: ["jbl", "jbl harman", "harman jbl"],
    contextTokens: ["tune", "live", "tour", "endurance", "reflect"],
    triggerTokens: ["endurance", "reflect"],
  },
];

export type NonCatalogBrandRow = {
  /** Display name, as it should appear in an audit. */
  name: string;
  aliases: string[];
  needsContext?: string[];
};

/**
 * Brands we do NOT track, listed so that "Saucony Endorphin Speed" is an observation about shelf
 * coverage rather than a shrug.
 *
 * This list is necessarily incomplete and always will be — which is why an unrecognised brand falls
 * to `unresolved`, not to `out-of-catalog`. Being on this list upgrades a confident non-answer into
 * a confident finding; being absent from it costs nothing but confidence.
 */
export const NON_CATALOG_BRANDS: NonCatalogBrandRow[] = [
  { name: "New Balance", aliases: ["new balance", "newbalance", "nb"], needsContext: ["nb"] },
  { name: "Saucony", aliases: ["saucony"] },
  { name: "Altra", aliases: ["altra"] },
  { name: "Mizuno", aliases: ["mizuno"] },
  { name: "Salomon", aliases: ["salomon"] },
  { name: "Skechers", aliases: ["skechers", "sketchers"] },
  { name: "Puma", aliases: ["puma"] },
  { name: "Under Armour", aliases: ["under armour", "under armor", "underarmour"] },
  { name: "Reebok", aliases: ["reebok"] },
  { name: "Topo Athletic", aliases: ["topo athletic", "topo"] },
  { name: "Merrell", aliases: ["merrell"] },
  { name: "Vivobarefoot", aliases: ["vivobarefoot", "vivo barefoot"] },
  { name: "Xero Shoes", aliases: ["xero shoes", "xero"] },
  { name: "Karhu", aliases: ["karhu"] },
  { name: "La Sportiva", aliases: ["la sportiva"] },
  { name: "Veja", aliases: ["veja"] },
  { name: "Allbirds", aliases: ["allbirds"] },
  { name: "Newton Running", aliases: ["newton running"] },
  { name: "Beats", aliases: ["beats by dre", "beats electronics"] },
  { name: "Jabra", aliases: ["jabra"] },
  { name: "Samsung", aliases: ["samsung", "galaxy buds"] },
  { name: "Bowers & Wilkins", aliases: ["bowers wilkins", "bowers and wilkins", "b w"] },
  { name: "Bang & Olufsen", aliases: ["bang olufsen", "bang and olufsen", "b o"] },
  { name: "Audio-Technica", aliases: ["audio technica", "audiotechnica"] },
  { name: "AKG", aliases: ["akg"] },
  { name: "Shure", aliases: ["shure"] },
  { name: "Marshall", aliases: ["marshall"] },
  { name: "Nothing", aliases: ["nothing ear", "nothing technology"] },
  { name: "Google", aliases: ["google pixel buds", "pixel buds"] },
  { name: "Beyerdynamic", aliases: ["beyerdynamic"] },
  { name: "Grado", aliases: ["grado"] },
  { name: "Sonos", aliases: ["sonos"] },
  { name: "Technics", aliases: ["technics"] },
  { name: "Denon", aliases: ["denon"] },
  { name: "Focal", aliases: ["focal"] },
  { name: "HiFiMan", aliases: ["hifiman"] },
  { name: "Edifier", aliases: ["edifier"] },
  { name: "Philips", aliases: ["philips"] },
  { name: "Skullcandy", aliases: ["skullcandy"] },
  { name: "1MORE", aliases: ["1more"] },
  { name: "SoundPEATS", aliases: ["soundpeats"] },
  { name: "Jaybird", aliases: ["jaybird"] },
  { name: "Ultimate Ears", aliases: ["ultimate ears"] },
  { name: "Logitech", aliases: ["logitech"] },
  { name: "Razer", aliases: ["razer"] },
  { name: "SteelSeries", aliases: ["steelseries"] },
];

/**
 * Words that carry no product identity.
 *
 * Written in the SINGULAR: the canonicaliser singularises before it filters, so "shoes",
 * "headphones" and "recommendations" are all covered by one entry each. Anything that appears in a
 * catalog product name must NOT be here — "sport", "open", "lite", "band", "flex", "studio", "pro"
 * and "bud" are designations on this shelf, not filler.
 */
export const STOPWORDS: string[] = [
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "for",
  "with",
  "in",
  "at",
  "to",
  "is",
  "are",
  "be",
  "s",
  "pair",
  "set",
  "shoe",
  "sneaker",
  "trainer",
  "runner",
  "footwear",
  "running",
  "headphone",
  "earphone",
  "earbud",
  "headset",
  "can",
  "model",
  "brand",
  "product",
  "version",
  "edition",
  "colorway",
  "color",
  "colour",
  "size",
  "men",
  "man",
  "women",
  "woman",
  "kid",
  "unisex",
  "us",
  "uk",
  "eu",
  "new",
  "latest",
  "current",
  "best",
  "top",
  "great",
  "good",
  "recommend",
  "recommendation",
  "pick",
  "choice",
  "buy",
  "review",
  "option",
  "overall",
];

/**
 * Tokens whose trailing "s" is part of the word.
 *
 * The singulariser is a blunt instrument on purpose — a full morphology engine would be a
 * dependency and a source of surprises — so the exceptions are enumerated. Brand names ending in
 * "s" are the dangerous case: "Brooks" singularised to "brook" would lose the brand on every
 * mention. Catalog tokens ending in "s" are added to this set automatically at index-build time.
 */
export const PROTECTED_PLURAL_TOKENS: string[] = [
  "adidas",
  "asics",
  "brooks",
  "bass",
  "gas",
  "glass",
  "class",
  "plus",
  "bus",
  "lens",
  "athletics",
  "acoustics",
  "electronics",
  "airpods",
  "beats",
  "wireless",
  "bows",
];

/**
 * Words that introduce a model number rather than being one: "Mark II", "gen 2", "v3", "rev B".
 * Dropped once the number beside them has been read, so "Sirocco Mark 4" and "Sirocco 4" are the
 * same designation.
 */
export const MODEL_PREFIX_TOKENS: string[] = ["mk", "mark", "gen", "generation", "ver", "rev"];

/**
 * Roman numerals treated as model numbers.
 *
 * "i", "v" and "x" are absent on purpose. "V" is a model letter on real products (Sony's "WF-1000
 * XM5" tokenises to a bare letter run), "I" is a pronoun, and "X" is a model suffix far more often
 * than it is ten. Mapping them would cost more than the handful of "Mark X" mentions it would win.
 */
export const ROMAN_NUMERALS: Record<string, string> = {
  ii: "2",
  iii: "3",
  iv: "4",
  vi: "6",
  vii: "7",
  viii: "8",
  ix: "9",
  xi: "11",
  xii: "12",
};

/**
 * Hand-added product aliases, keyed by canonical product id.
 *
 * Empty, and honestly so: every product in `lib/corpus/` is a synthetic specimen, so there are no
 * observed field nicknames to record yet. The table exists because the §8 audit will produce them —
 * when a run shows an assistant calling `bose-quietfield-900` "the QF900", the fix is one line
 * here, not a change to the matcher.
 */
export const PRODUCT_ALIAS_EXTENSIONS: Record<string, string[]> = {};
