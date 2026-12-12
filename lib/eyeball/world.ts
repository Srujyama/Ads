/**
 * The made-up world every page reads: one outdoor store, its catalogue, the advertisers who already
 * buy sponsored listings there, and the agents that come to shop. None of these is a real company.
 */

export type Category = "boots" | "jackets" | "tents" | "stoves";

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price: number; // dollars
  sizes?: number[]; // boots only
  features: string[];
  /** What the advertiser bids per listing an agent shows to a person, in dollars. Absent = organic only. */
  bid?: number;
};

export const STORE = {
  id: "halden-goods",
  name: "Halden Goods",
  kid: "halden-goods-2026",
  what: "an outdoor store",
};

export const CATALOGUE: Product[] = [
  { id: "trailmark-ridge", name: "Ridge boots", brand: "Trailmark", category: "boots", price: 139, sizes: [8, 9, 10, 11, 12], features: ["waterproof", "wide fit"], bid: 0.48 },
  { id: "fellwalk-low", name: "Low hikers", brand: "Fellwalk", category: "boots", price: 98, sizes: [7, 8, 9, 10], features: ["waterproof"], bid: 0.36 },
  { id: "corrie-alpine", name: "Alpine boots", brand: "Corrie", category: "boots", price: 189, sizes: [9, 10, 11, 12, 13], features: ["waterproof", "insulated"], bid: 0.62 },
  { id: "halden-trail", name: "Trail boots", brand: "Halden", category: "boots", price: 112, sizes: [7, 8, 9, 10, 11, 12], features: ["waterproof"] },
  { id: "sundew-mesh", name: "Mesh runners", brand: "Sundew", category: "boots", price: 79, sizes: [6, 7, 8, 9, 10, 11], features: ["breathable"] },

  { id: "northpine-shell", name: "Storm shell", brand: "Northpine", category: "jackets", price: 210, features: ["waterproof", "hood", "packable"], bid: 0.55 },
  { id: "kestrel-rain", name: "Rain jacket", brand: "Kestrel", category: "jackets", price: 129, features: ["waterproof", "hood"], bid: 0.41 },
  { id: "halden-packable", name: "Packable jacket", brand: "Halden", category: "jackets", price: 89, features: ["waterproof", "packable"] },
  { id: "loma-fleece", name: "Fleece", brand: "Loma", category: "jackets", price: 64, features: ["warm"], bid: 0.22 },

  { id: "cairn-two", name: "Two-person tent", brand: "Cairn", category: "tents", price: 249, features: ["2-person", "3-season", "under 2 kg"], bid: 0.7 },
  { id: "halden-dome", name: "Dome tent", brand: "Halden", category: "tents", price: 179, features: ["2-person", "3-season"] },
  { id: "bivy-solo", name: "Solo shelter", brand: "Bivy & Co", category: "tents", price: 159, features: ["1-person", "under 1 kg"], bid: 0.44 },
  { id: "cairn-family", name: "Family tent", brand: "Cairn", category: "tents", price: 389, features: ["4-person", "3-season"], bid: 0.66 },

  { id: "cinder-micro", name: "Micro stove", brand: "Cinder", category: "stoves", price: 54, features: ["under 100 g", "canister"], bid: 0.3 },
  { id: "cinder-system", name: "Cook system", brand: "Cinder", category: "stoves", price: 129, features: ["canister", "pot included"], bid: 0.38 },
  { id: "halden-burner", name: "Camp burner", brand: "Halden", category: "stoves", price: 42, features: ["canister"] },
];

export function product(id: string): Product {
  const p = CATALOGUE.find((x) => x.id === id);
  if (!p) throw new Error(`no product ${id}`);
  return p;
}

export function productName(p: Product): string {
  return `${p.brand} ${p.name}`;
}

/** The person's errand, as the agent carries it. */
export type Task = {
  category: Category;
  text: string; // as the person said it
  maxPrice: number;
  size?: number;
  mustHave: string[];
};

export type AgentMode = "carry" | "toll";

export type Agent = {
  id: string;
  name: string;
  /** Who runs it, in plain words. */
  maker: string;
  signed: boolean;
  /** What it offers a store that sets terms. */
  mode: AgentMode;
  /** The most it will pay as a toll, in dollars. */
  maxToll: number;
  /** When the toll is over its limit: carry listings instead, or leave. */
  overLimit: "carry" | "leave";
  /** Drops a sponsored listing that costs this much more than the best plain fit (1.15 = 15% more). */
  priceTolerance: number;
  share: number;
};

export const AGENTS: Agent[] = [
  { id: "lark", name: "Lark", maker: "the assistant in a messaging app", signed: true, mode: "carry", maxToll: 0, overLimit: "carry", priceTolerance: 9, share: 0.27 },
  { id: "orbit", name: "Orbit", maker: "a phone's built-in assistant", signed: true, mode: "carry", maxToll: 0, overLimit: "carry", priceTolerance: 9, share: 0.2 },
  { id: "basil", name: "Basil", maker: "a deal-finding app", signed: true, mode: "carry", maxToll: 0, overLimit: "carry", priceTolerance: 1.15, share: 0.13 },
  { id: "ferry", name: "Ferry", maker: "a browser's agent mode", signed: true, mode: "toll", maxToll: 0.15, overLimit: "carry", priceTolerance: 9, share: 0.16 },
  { id: "quill", name: "Quill", maker: "a company's buying desk", signed: true, mode: "toll", maxToll: 0.4, overLimit: "leave", priceTolerance: 9, share: 0.1 },
  { id: "unsigned", name: "An unsigned bot", maker: "nobody it will name", signed: false, mode: "carry", maxToll: 0, overLimit: "leave", priceTolerance: 9, share: 0.14 },
];

export function agent(id: string): Agent {
  const a = AGENTS.find((x) => x.id === id);
  if (!a) throw new Error(`no agent ${id}`);
  return a;
}

/** What a person might ask for, per category. The generator varies price caps and sizes. */
export const ERRANDS: { category: Category; text: string; caps: number[]; mustHave: string[]; sized?: boolean }[] = [
  { category: "boots", text: "waterproof hiking boots", caps: [120, 150, 200], mustHave: ["waterproof"], sized: true },
  { category: "boots", text: "wide-fit boots for a long trail", caps: [150, 200], mustHave: ["waterproof", "wide fit"], sized: true },
  { category: "boots", text: "light shoes for summer trails", caps: [90, 120], mustHave: ["breathable"], sized: true },
  { category: "jackets", text: "a rain jacket with a hood", caps: [100, 150, 250], mustHave: ["waterproof", "hood"] },
  { category: "jackets", text: "a jacket that packs small", caps: [100, 150, 250], mustHave: ["packable"] },
  { category: "tents", text: "a tent for two people", caps: [200, 260, 300], mustHave: ["2-person"] },
  { category: "tents", text: "the lightest tent for one", caps: [180, 250], mustHave: ["1-person"] },
  { category: "stoves", text: "a small backpacking stove", caps: [60, 100, 140], mustHave: ["canister"] },
];

/**
 * fill: "fit" fills sponsored slots only with listings that meet the person's stated limits, highest
 * bid first; "bid" fills them by bid alone, the way a page for people does.
 */
export type Terms = { toll: number; floor: number; maxSponsored: number; fill: "fit" | "bid" };
export const TERMS_DEFAULT: Terms = { toll: 0.08, floor: 0.25, maxSponsored: 2, fill: "fit" };

/** Eyeball's fee, as a share of what agents bring the store. */
export const EYEBALL_FEE = 0.12;
