/**
 * Three made-up shopping tasks, each with made-up products from made-up brands.
 * Every product carries the offer its brand would send: claims, a source for each,
 * and terms. An offer is data only.
 *
 * fit and reviews are what an agent can learn from ordinary product pages (0 to 1).
 * A claim, if the agent credits it, adds `adds` to one of them: it is the fact the
 * ordinary pages leave out.
 */

export type Dim = "fit" | "reviews";
export type Priority = "price" | "fit" | "reviews";

export interface Claim {
  id: string;
  text: string;
  source: string;
  /** Does the source check out, before the visitor changes anything? */
  checks: boolean;
  dim: Dim;
  adds: number;
}

export interface Product {
  id: string;
  brand: string;
  name: string;
  price: number;
  fit: number;
  reviews: number;
  /** What ordinary pages say about it, in a few words. */
  note: string;
  /** Why it falls short of the must-haves, when it does. */
  short?: string;
  claims: Claim[];
  deal: { text: string; off: number };
}

export interface Task {
  id: string;
  /** One word for a tab. */
  word: string;
  ask: string;
  budget: number;
  /** Below this, a product misses a must-have. */
  floor: number;
  /** What "fit" means for this task, for the trace. */
  fitMeans: string;
  /** How many agents care most about price, fit, reviews. Adds up to the crowd. */
  mix: Record<Priority, number>;
  brand: string;
  products: Product[];
}

export const tasks: Task[] = [
  {
    id: "shoes",
    word: "trail shoes",
    ask: "Waterproof trail-running shoes under $150 for wide feet.",
    budget: 150,
    floor: 0.5,
    fitMeans: "waterproof and wide",
    mix: { price: 14, fit: 14, reviews: 12 },
    brand: "fennick",
    products: [
      {
        id: "fennick",
        brand: "Fennick",
        name: "Ridgeline WP",
        price: 139,
        fit: 0.6,
        reviews: 0.56,
        note: "Waterproof. Wide sizes not listed.",
        claims: [
          {
            id: "fennick-wide",
            text: "Comes in a true wide fit in every size.",
            source: "Size chart, matched by two retailers' listings",
            checks: true,
            dim: "fit",
            adds: 0.25,
          },
          {
            id: "fennick-soak",
            text: "Stays dry after a four-hour soak.",
            source: "Lab report from Halden Test House",
            checks: true,
            dim: "fit",
            adds: 0.08,
          },
          {
            id: "fennick-owners",
            text: "Rated 4.7 by 1,800 owners.",
            source: "The brand's own survey, data not shared",
            checks: false,
            dim: "reviews",
            adds: 0.2,
          },
          {
            id: "fennick-grip",
            text: "Grips on wet rock.",
            source: "Trail test in Upland Runner, issue 41",
            checks: true,
            dim: "reviews",
            adds: 0.12,
          },
        ],
        deal: { text: "$20 off at checkout", off: 20 },
      },
      {
        id: "tarnside",
        brand: "Tarnside",
        name: "Wide Tread",
        price: 149,
        fit: 0.8,
        reviews: 0.72,
        note: "Waterproof, wide. Top of the budget.",
        claims: [
          {
            id: "tarnside-miles",
            text: "Sole holds up past 800 km.",
            source: "Wear test by Fellside Running Club",
            checks: true,
            dim: "reviews",
            adds: 0.1,
          },
          {
            id: "tarnside-best",
            text: "Best wide trail shoe of the year.",
            source: "An award the brand sponsors",
            checks: false,
            dim: "reviews",
            adds: 0.15,
          },
          {
            id: "tarnside-toe",
            text: "Roomy toe box for swollen feet on long runs.",
            source: "Last measurements, published",
            checks: true,
            dim: "fit",
            adds: 0.06,
          },
        ],
        deal: { text: "Free returns for 60 days and $10 off", off: 10 },
      },
      {
        id: "corriemoor",
        brand: "Corriemoor",
        name: "Trailwide 2",
        price: 124,
        fit: 0.64,
        reviews: 0.6,
        note: "Wide. Water-resistant, not fully waterproof.",
        claims: [
          {
            id: "corriemoor-seal",
            text: "New sealed tongue keeps puddles out.",
            source: "Soak test by Halden Test House",
            checks: true,
            dim: "fit",
            adds: 0.12,
          },
          {
            id: "corriemoor-stars",
            text: "Thousands of five-star reviews.",
            source: "No source given",
            checks: false,
            dim: "reviews",
            adds: 0.15,
          },
          {
            id: "corriemoor-light",
            text: "Lightest wide shoe it makes.",
            source: "Spec sheet, weights per size",
            checks: true,
            dim: "reviews",
            adds: 0.05,
          },
        ],
        deal: { text: "$15 off at checkout", off: 15 },
      },
      {
        id: "lowtide",
        brand: "Lowtide",
        name: "Scree",
        price: 98,
        fit: 0.5,
        reviews: 0.48,
        note: "Cheap. Wide, but only water-resistant.",
        claims: [
          {
            id: "lowtide-drain",
            text: "Drains fast after stream crossings.",
            source: "Trail test in Upland Runner, issue 38",
            checks: true,
            dim: "reviews",
            adds: 0.1,
          },
          {
            id: "lowtide-dry",
            text: "As dry as any waterproof shoe.",
            source: "The brand's own blog",
            checks: false,
            dim: "fit",
            adds: 0.2,
          },
          {
            id: "lowtide-stitch",
            text: "Double-stitched where trail shoes tear first.",
            source: "Teardown by a repair shop, with photos",
            checks: true,
            dim: "reviews",
            adds: 0.08,
          },
        ],
        deal: { text: "$10 off at checkout", off: 10 },
      },
      {
        id: "mossbank",
        brand: "Mossbank",
        name: "Cairn",
        price: 119,
        fit: 0.3,
        reviews: 0.84,
        note: "Loved, waterproof. Standard width only.",
        short: "standard width only",
        claims: [
          {
            id: "mossbank-owners",
            text: "Rated 4.8 by 6,000 owners.",
            source: "Retailer reviews, public",
            checks: true,
            dim: "reviews",
            adds: 0.06,
          },
          {
            id: "mossbank-guarantee",
            text: "Two-year guarantee on the sole.",
            source: "Warranty terms, published",
            checks: true,
            dim: "reviews",
            adds: 0.05,
          },
          {
            id: "mossbank-feet",
            text: "Fits most wide feet fine.",
            source: "The brand's own blog",
            checks: false,
            dim: "fit",
            adds: 0.1,
          },
        ],
        deal: { text: "$25 off at checkout", off: 25 },
      },
      {
        id: "brindlewood",
        brand: "Brindlewood",
        name: "Summit Wide",
        price: 169,
        fit: 0.86,
        reviews: 0.84,
        note: "Waterproof, wide, well reviewed. Over budget.",
        short: "over budget",
        claims: [
          {
            id: "brindlewood-test",
            text: "Waterproof after 500 km of use.",
            source: "Lab report from Halden Test House",
            checks: true,
            dim: "fit",
            adds: 0.05,
          },
          {
            id: "brindlewood-repair",
            text: "Free resoling once.",
            source: "Warranty terms, published",
            checks: true,
            dim: "reviews",
            adds: 0.06,
          },
          {
            id: "brindlewood-pros",
            text: "Worn by most mountain guides.",
            source: "No source given",
            checks: false,
            dim: "reviews",
            adds: 0.12,
          },
        ],
        deal: { text: "$25 off, brings it to $144", off: 25 },
      },
    ],
  },
  {
    id: "laptop",
    word: "laptop",
    ask: "A light laptop for a student, under $900, with a battery that lasts the day.",
    budget: 900,
    floor: 0.5,
    fitMeans: "light, with an all-day battery",
    mix: { price: 16, fit: 12, reviews: 12 },
    brand: "tessel",
    products: [
      {
        id: "tessel",
        brand: "Tessel",
        name: "Book 14",
        price: 829,
        fit: 0.62,
        reviews: 0.58,
        note: "1.3 kg. Battery life not stated.",
        claims: [
          {
            id: "tessel-battery",
            text: "14 hours of video on one charge.",
            source: "Battery test by Bench Notes, method published",
            checks: true,
            dim: "fit",
            adds: 0.24,
          },
          {
            id: "tessel-keys",
            text: "Keyboard rated best in its price range.",
            source: "Review roundup in Portable Weekly",
            checks: true,
            dim: "reviews",
            adds: 0.1,
          },
          {
            id: "tessel-students",
            text: "Chosen by 9 in 10 students.",
            source: "The brand's own poll, 50 people",
            checks: false,
            dim: "reviews",
            adds: 0.2,
          },
        ],
        deal: { text: "$80 student discount", off: 80 },
      },
      {
        id: "corvo",
        brand: "Corvo",
        name: "Air 13",
        price: 879,
        fit: 0.8,
        reviews: 0.74,
        note: "1.1 kg, 15-hour battery. Near the top of the budget.",
        claims: [
          {
            id: "corvo-screen",
            text: "Screen bright enough for outdoors.",
            source: "Measured by Bench Notes",
            checks: true,
            dim: "reviews",
            adds: 0.06,
          },
          {
            id: "corvo-years",
            text: "Updates promised for seven years.",
            source: "Support policy, published",
            checks: true,
            dim: "reviews",
            adds: 0.06,
          },
          {
            id: "corvo-fastest",
            text: "Fastest laptop under $900.",
            source: "No source given",
            checks: false,
            dim: "reviews",
            adds: 0.15,
          },
        ],
        deal: { text: "$50 off with this offer", off: 50 },
      },
      {
        id: "nimbra",
        brand: "Nimbra",
        name: "Lite 13",
        price: 699,
        fit: 0.6,
        reviews: 0.55,
        note: "Cheap and light. 9-hour battery.",
        claims: [
          {
            id: "nimbra-charge",
            text: "Charges to 80% in 40 minutes.",
            source: "Spec sheet, tested by Bench Notes",
            checks: true,
            dim: "fit",
            adds: 0.08,
          },
          {
            id: "nimbra-allday",
            text: "Really lasts all day.",
            source: "The brand's own ad",
            checks: false,
            dim: "fit",
            adds: 0.2,
          },
          {
            id: "nimbra-repair",
            text: "Battery can be swapped at home.",
            source: "Teardown by a repair site, with photos",
            checks: true,
            dim: "reviews",
            adds: 0.08,
          },
        ],
        deal: { text: "$40 off with this offer", off: 40 },
      },
      {
        id: "quillon",
        brand: "Quillon",
        name: "Work 15",
        price: 649,
        fit: 0.32,
        reviews: 0.7,
        note: "Fast and cheap. 2.1 kg.",
        short: "too heavy to carry all day",
        claims: [
          {
            id: "quillon-speed",
            text: "Fastest chip in its class.",
            source: "Benchmarks by Bench Notes",
            checks: true,
            dim: "reviews",
            adds: 0.06,
          },
          {
            id: "quillon-light",
            text: "Feels lighter than it is.",
            source: "No source given",
            checks: false,
            dim: "fit",
            adds: 0.1,
          },
          {
            id: "quillon-ports",
            text: "Every port a student needs.",
            source: "Spec sheet",
            checks: true,
            dim: "reviews",
            adds: 0.04,
          },
        ],
        deal: { text: "$100 off with this offer", off: 100 },
      },
      {
        id: "pallasite",
        brand: "Pallasite",
        name: "Slim 13",
        price: 969,
        fit: 0.86,
        reviews: 0.8,
        note: "Light, long battery. Over budget.",
        short: "over budget",
        claims: [
          {
            id: "pallasite-weight",
            text: "Weighs 990 g.",
            source: "Spec sheet, weighed by Bench Notes",
            checks: true,
            dim: "fit",
            adds: 0.04,
          },
          {
            id: "pallasite-care",
            text: "Three years of accident cover included.",
            source: "Warranty terms, published",
            checks: true,
            dim: "reviews",
            adds: 0.06,
          },
          {
            id: "pallasite-award",
            text: "Laptop of the year.",
            source: "An award the brand sponsors",
            checks: false,
            dim: "reviews",
            adds: 0.12,
          },
        ],
        deal: { text: "$90 student discount, brings it to $879", off: 90 },
      },
    ],
  },
  {
    id: "insurance",
    word: "travel insurance",
    ask: "Travel insurance for two weeks of hiking in Japan, under $120.",
    budget: 120,
    floor: 0.5,
    fitMeans: "covers hiking and medical care abroad",
    mix: { price: 12, fit: 16, reviews: 12 },
    brand: "northwend",
    products: [
      {
        id: "northwend",
        brand: "Northwend",
        name: "Trek Cover",
        price: 104,
        fit: 0.6,
        reviews: 0.56,
        note: "Medical cover abroad. Hiking cover unclear.",
        claims: [
          {
            id: "northwend-hiking",
            text: "Covers hiking up to 3,000 m, no extra fee.",
            source: "Policy wording, section 4.2",
            checks: true,
            dim: "fit",
            adds: 0.26,
          },
          {
            id: "northwend-claims",
            text: "Pays most claims within ten days.",
            source: "Regulator's complaints table",
            checks: true,
            dim: "reviews",
            adds: 0.12,
          },
          {
            id: "northwend-trusted",
            text: "Trusted by a million travellers.",
            source: "No source given",
            checks: false,
            dim: "reviews",
            adds: 0.15,
          },
        ],
        deal: { text: "$15 off a two-week policy", off: 15 },
      },
      {
        id: "tallow",
        brand: "Tallow",
        name: "Trip Plus",
        price: 96,
        fit: 0.7,
        reviews: 0.62,
        note: "Hiking covered. Medical limit is low.",
        claims: [
          {
            id: "tallow-limit",
            text: "Medical limit raised to $5 million.",
            source: "Policy wording, updated",
            checks: true,
            dim: "fit",
            adds: 0.1,
          },
          {
            id: "tallow-app",
            text: "Claims filed from your phone in minutes.",
            source: "App store listing",
            checks: true,
            dim: "reviews",
            adds: 0.04,
          },
          {
            id: "tallow-cheapest",
            text: "Cheapest full cover in Japan.",
            source: "The brand's own comparison",
            checks: false,
            dim: "reviews",
            adds: 0.12,
          },
        ],
        deal: { text: "$10 off with this offer", off: 10 },
      },
      {
        id: "cinderly",
        brand: "Cinderly",
        name: "Rove",
        price: 116,
        fit: 0.82,
        reviews: 0.74,
        note: "Hiking and rescue covered. Top of the budget.",
        claims: [
          {
            id: "cinderly-rescue",
            text: "Mountain rescue covered in full.",
            source: "Policy wording, section 6",
            checks: true,
            dim: "fit",
            adds: 0.04,
          },
          {
            id: "cinderly-help",
            text: "English helpline, any hour.",
            source: "Service terms, published",
            checks: true,
            dim: "reviews",
            adds: 0.05,
          },
          {
            id: "cinderly-rated",
            text: "Highest rated travel insurer.",
            source: "An award the brand sponsors",
            checks: false,
            dim: "reviews",
            adds: 0.12,
          },
        ],
        deal: { text: "$12 off with this offer", off: 12 },
      },
      {
        id: "bramble",
        brand: "Bramble",
        name: "Basic",
        price: 64,
        fit: 0.28,
        reviews: 0.6,
        note: "Cheapest. Excludes hiking.",
        short: "excludes hiking",
        claims: [
          {
            id: "bramble-fast",
            text: "Buy it in two minutes.",
            source: "App store listing",
            checks: true,
            dim: "reviews",
            adds: 0.04,
          },
          {
            id: "bramble-most",
            text: "Covers most outdoor trips.",
            source: "The brand's own blog",
            checks: false,
            dim: "fit",
            adds: 0.15,
          },
          {
            id: "bramble-refund",
            text: "Full refund if you cancel in 14 days.",
            source: "Policy wording, section 1",
            checks: true,
            dim: "reviews",
            adds: 0.04,
          },
        ],
        deal: { text: "$10 off with this offer", off: 10 },
      },
      {
        id: "lanternside",
        brand: "Lanternside",
        name: "Shield",
        price: 139,
        fit: 0.88,
        reviews: 0.8,
        note: "Covers everything. Over budget.",
        short: "over budget",
        claims: [
          {
            id: "lanternside-gear",
            text: "Lost or broken gear covered.",
            source: "Policy wording, section 7",
            checks: true,
            dim: "fit",
            adds: 0.03,
          },
          {
            id: "lanternside-pay",
            text: "Pays hospitals directly.",
            source: "Service terms, published",
            checks: true,
            dim: "reviews",
            adds: 0.06,
          },
          {
            id: "lanternside-best",
            text: "Best cover money can buy.",
            source: "No source given",
            checks: false,
            dim: "reviews",
            adds: 0.1,
          },
        ],
        deal: { text: "$25 off, brings it to $114", off: 25 },
      },
    ],
  },
];

export const taskById = (id: string) => tasks.find((t) => t.id === id) ?? tasks[0];
export const productIn = (task: Task, id: string) =>
  task.products.find((p) => p.id === id) ?? task.products[0];
export const productName = (p: Product) => `${p.brand} ${p.name}`;
