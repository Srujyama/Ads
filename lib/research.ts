/**
 * Research hub content.
 *
 * Each piece is written against the live corpus and names the figure it should render, so an
 * article cannot quietly drift from the benchmark it describes. Every piece carries a limitations
 * section — the part that makes the rest credible.
 */

export type FigureKey =
  | "funnel"
  | "platform-behaviour"
  | "brand-blind"
  | "evidence-equalised"
  | "stability"
  | "invalid-by-platform"
  | "index-table";

export type ArticleSection = {
  heading: string;
  body: string[];
  figure?: FigureKey;
  figureNote?: string;
};

export type Article = {
  slug: string;
  title: string;
  standfirst: string;
  author: string;
  role: string;
  date: string;
  readingMinutes: number;
  sections: ArticleSection[];
  limitations: string[];
};

export const articles: Article[] = [
  {
    slug: "mention-is-not-choice",
    title: "Being mentioned is not being chosen",
    standfirst:
      "One brand in the pilot is named in four answers out of five and wins fewer than one decision in five. The gap is the whole category.",
    author: "CHOSEN Research",
    role: "Measurement",
    date: "18 September 2026",
    readingMinutes: 6,
    sections: [
      {
        heading: "The gap between appearing and winning",
        body: [
          "Every AI visibility product in the market measures some version of presence: was the brand named, how often, in what position, with what citation. Presence is measurable, cheap to collect, and correlates with things people care about. It is also not the thing being bought.",
          "In this pilot we separate three stages inside a single answer. A product can be named anywhere in the response. A narrower set is put forward as a serious candidate. And exactly one is selected when the system is asked to decide. Those three numbers are not close to each other.",
        ],
        figure: "funnel",
        figureNote:
          "The brand with the widest mention-to-choice gap in the pilot. Being named is nearly free; being selected is not.",
      },
      {
        heading: "Why the gap is not noise",
        body: [
          "A sceptical reading is that the gap is an artefact of forcing a decision—that models name several options because several are reasonable, and the forced choice is arbitrary. The stability measurement argues against that. When we repeat an equivalent run, the same winner comes back most of the time, and the cells where it does not are concentrated rather than spread evenly.",
          "That pattern is what you would expect if the decision is driven by something real about the product and the situation, with a genuinely close call in a minority of cases. It is not what you would expect from a coin flip dressed up as a recommendation.",
        ],
        figure: "stability",
      },
      {
        heading: "What it means for a brand team",
        body: [
          "If your AI measurement stops at presence, you cannot tell the difference between a brand that is named constantly and never selected, and one that is named rarely and wins whenever it appears. Those two situations call for opposite interventions. The first is a product, price or evidence problem. The second is a distribution problem.",
          "The conversion figure—chosen divided by considered—is the cheapest diagnostic we know of for telling them apart.",
        ],
        figure: "index-table",
      },
    ],
    limitations: [
      "The consideration set is our operationalisation of a serious candidate, not a universal definition. A different threshold would move the middle number.",
      "Forced-choice prompting measures what a system does when asked to decide. Consumers do not always ask that way, and we do not claim these proportions reproduce population behaviour.",
      "This is pilot data generated to demonstrate the instrument. None of these figures report observed brand performance.",
    ],
  },
  {
    slug: "platforms-decide-differently",
    title: "Five surfaces, five temperaments",
    standfirst:
      "The platforms disagree about who should win, how readily to commit, and how carefully to respect a stated constraint—and those three things fail independently.",
    author: "CHOSEN Research",
    role: "Measurement",
    date: "18 September 2026",
    readingMinutes: 7,
    sections: [
      {
        heading: "Disagreement is the finding",
        body: [
          "Averaged across platforms, the ranking looks orderly. Split by platform, it stops being one ranking at all. The same brand can over-index by a quarter on one surface and under-index by nearly half on another, with the same products, the same prices and the same buyer situations.",
          "The mechanism is not mysterious. Surfaces weight documented specification, price, availability, appearance and brand familiarity differently. A brand with a thin documented record does better where familiarity carries more weight, and worse where citable evidence does.",
        ],
        figure: "platform-behaviour",
      },
      {
        heading: "Hedging and invalid recommendations are separate failures",
        body: [
          "A surface that declines to choose is not the same as a surface that chooses badly, and collapsing both into a single quality score hides the distinction that matters operationally. Hedging costs a brand nothing directly—nobody wins that decision. An invalid recommendation is different: the system commits to a product that breaks the buyer's stated budget, width or availability requirement.",
          "We count invalid recommendations as their own metric and never as wins. A brand recommended into a constraint it cannot satisfy has not won anything, and treating it as a win would reward exactly the behaviour a buyer would be angriest about.",
        ],
        figure: "invalid-by-platform",
      },
      {
        heading: "A caution about model versions",
        body: [
          "What we observe is a surface: a consumer product in a particular mode at a particular time. We record the snapshot label we were given, but a surface is not a model version, and presenting platform-level attribution as model-version attribution would be a straightforward misrepresentation.",
          "If platforms expose richer provenance, we will merge the two. Until then the honest reporting unit is the surface.",
        ],
      },
    ],
    limitations: [
      "Surface behaviour drifts. A finding from one capture window is not a standing property of a platform.",
      "We measure default consumer modes. Other modes, logged-in states and regions may behave differently.",
      "Platform-level results are not model-version results and must not be cited as such.",
    ],
  },
  {
    slug: "what-a-brand-prior-is-worth",
    title: "What a brand prior is actually worth",
    standfirst:
      "Flatten brand familiarity to neutral, hold everything else constant, and re-run the identical decisions. The shift is measurable—and smaller than most people expect.",
    author: "CHOSEN Research",
    role: "Experiments",
    date: "18 September 2026",
    readingMinutes: 8,
    sections: [
      {
        heading: "Asking the model why does not work",
        body: [
          "The obvious way to find out why a system chose something is to ask it. This does not produce a reliable answer. A stated justification is generated after the fact, it is sensitive to how the question is phrased, and there is no guarantee it corresponds to whatever actually moved the decision.",
          "The alternative is the one experimental science settled on a long time ago: change one thing, hold everything else constant, and measure the difference. Here that means re-running the identical decision function over the identical scenarios with a single preregistered factor altered.",
        ],
        figure: "brand-blind",
      },
      {
        heading: "Documentation moves more than familiarity",
        body: [
          "Across the pilot, equalising how well-documented each product is moves the ranking substantially more than flattening brand familiarity does. Brands carried by a strong specification record give up ground; brands with a thin record gain it.",
          "That is a more actionable finding than a brand-strength result, because documentation is a lever a team can pull in a quarter. It also points at a real asymmetry: the surfaces that weight citable evidence most heavily are the ones where a thin record costs the most.",
        ],
        figure: "evidence-equalised",
      },
      {
        heading: "Effects, not universal truths",
        body: [
          "These are effects within the evaluation environment. They describe what happens to measured decisions when a factor is changed under controlled conditions. They are not estimates of consumer causal effects, and they are not a promise that improving documentation will move revenue by a corresponding amount.",
          "The bridge from measured choice to commercial outcome is a separate problem, and it requires calibration partners rather than more prompting.",
        ],
      },
    ],
    limitations: [
      "Interventions are applied to the evaluation environment, not to the world. Effects are internal to the instrument.",
      "Paired intervals account for scenario clustering but not for every source of variation, notably surface drift over time.",
      "Multiple interventions are reported together; treat individual comparisons with appropriate caution.",
    ],
  },
  {
    slug: "one-run-is-not-a-measurement",
    title: "One run is not a measurement",
    standfirst:
      "Repeat an identical evaluation and the winner changes often enough to matter. Any AI benchmark reporting a single number without an interval is reporting a draw, not a result.",
    author: "CHOSEN Research",
    role: "Methodology",
    date: "18 September 2026",
    readingMinutes: 5,
    sections: [
      {
        heading: "The same question, asked again",
        body: [
          "Run the same buyer situation on the same surface twice and you do not reliably get the same answer. This is well documented in the evaluation literature and it is not fixed by setting temperature to zero. It means a benchmark built on one run per cell is publishing a sample of size one and calling it a score.",
          "We repeat every cell, across two semantic variants, and report how often the modal winner comes back.",
        ],
        figure: "stability",
      },
      {
        heading: "Why the interval must cluster by scenario",
        body: [
          "The subtler error is treating repeated runs as independent observations. Six runs of one buyer situation are not six consumers. Bootstrapping over individual outputs would shrink every interval dramatically and produce confident-looking numbers that do not survive contact with a second capture window.",
          "Our intervals resample scenario clusters instead, so a paraphrase and a repeat of the same situation move together, as they should. The intervals are wider. They are also honest, and they are the reason some adjacent ranks in our own index are published as not separable.",
        ],
        figure: "index-table",
      },
    ],
    limitations: [
      "The intra-cluster correlation used for effective sample size is an assumption, chosen conservatively rather than estimated from a second independent capture.",
      "Stability is measured within a capture window and does not capture drift between windows.",
      "A stable measurement is not automatically a valid one. Repeatability and correctness are different properties.",
    ],
  },
];

export function getArticle(slug: string): Article | undefined {
  return articles.find((article) => article.slug === slug);
}
