/**
 * Research hub content.
 *
 * Each piece is written against the live data and names the figure it should render, so an
 * article cannot quietly drift from the benchmark it describes. Every piece carries a limitations
 * section — the part that makes the rest credible.
 *
 * ## The words here are the words the rest of the site uses
 *
 * These pieces were written in the vocabulary of the methodology — "surface" for an assistant,
 * "invalid recommendation" for a bad pick, "hedging" for no answer, "buyer situation" for a
 * shopping scenario, "cell" for a question, "consideration set" for the shortlist. Every one of
 * those is on the left-hand column of `docs/15-plain-language.md`, which exists because a reader
 * should not have to learn two names for one thing between the table and the article explaining
 * it. The arguments below are unchanged and so is every number; the nouns are the site's own.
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
          "A sceptical reading is that the gap is a side effect of forcing a decision — that an assistant names several options because several are reasonable, and picking one is arbitrary. The consistency measurement argues against that. When we ask the same question again, the same winner comes back most of the time, and the questions where it does not are a concentrated few rather than scattered evenly.",
          "That pattern is what you would expect if the decision is driven by something real about the product and the situation, with a genuinely close call in a minority of cases. It is not what you would expect from a coin flip dressed up as a recommendation.",
        ],
        figure: "stability",
      },
      {
        heading: "What it means for a brand team",
        body: [
          "If your AI measurement stops at presence, you cannot tell the difference between a brand that is named constantly and never picked, and one that is named rarely and wins whenever it appears. Those two situations call for opposite fixes. The first is a product, price or evidence problem. The second is a distribution problem.",
          "Wins when shortlisted — picked divided by shortlisted — is the cheapest way we know of to tell them apart.",
        ],
        figure: "index-table",
      },
    ],
    limitations: [
      "Shortlisted is our definition of a serious candidate, not a universal one. A different bar would move the middle number.",
      "Asking an assistant to pick one measures what it does when asked to decide. Shoppers do not always ask that way, and we do not claim these proportions reproduce how shoppers behave.",
      "This is pilot data generated to demonstrate the instrument. None of these figures report observed brand performance.",
    ],
  },
  {
    slug: "platforms-decide-differently",
    title: "Five assistants, five temperaments",
    standfirst:
      "The five assistants disagree about who should win, how readily they commit to anything, and how carefully they respect what the shopper asked for — and those three things fail independently of each other.",
    author: "CHOSEN Research",
    role: "Measurement",
    date: "18 September 2026",
    readingMinutes: 7,
    sections: [
      {
        heading: "Disagreement is the finding",
        body: [
          "Averaged across all five assistants, the ranking looks orderly. Split by assistant, it stops being one ranking at all. The same brand can be picked a quarter more often than its own average on one assistant and nearly half less often on another, with the same products, the same prices and the same shopping scenarios.",
          "There is nothing mysterious about it. The assistants weigh the documented specs, the price, whether it is in stock, how it looks and how familiar the brand is differently from one another. A brand with a thin documented record does better where familiarity counts for more, and worse where evidence it can cite counts for more.",
        ],
        figure: "platform-behaviour",
      },
      {
        heading: "No answer and a bad pick are different failures",
        body: [
          "An assistant that will not pick one is not the same as an assistant that picks badly, and folding both into a single quality score hides the difference that a brand team would actually act on. No answer costs a brand nothing directly — nobody wins that decision. A bad pick is different: the assistant commits to a product that breaks the budget, the width or the availability the shopper asked for.",
          "We count bad picks as their own number and never as wins. A brand recommended into a requirement it cannot meet has not won anything, and counting it as a win would reward exactly the behaviour a shopper would be angriest about.",
        ],
        figure: "invalid-by-platform",
      },
      {
        heading: "A caution about model versions",
        body: [
          "What we measure is the assistant as a shopper meets it: a consumer product, in one mode, at one moment. We record whatever version label we were given, but the product a shopper uses is not the same thing as the model inside it, and reporting a result about the first as though it were a result about the second would be a plain misrepresentation.",
          "If the assistants start telling us exactly which model answered, we will report both. Until then the honest unit is the product a shopper actually opens.",
        ],
      },
    ],
    limitations: [
      "An assistant's behaviour drifts. What we found in one run is not a standing property of that assistant.",
      "We measure the default mode a shopper gets. Other modes, signed-in states and countries may behave differently.",
      "These are results for the assistant, not for the model behind it, and must not be cited as though they were.",
    ],
  },
  {
    slug: "what-a-brand-prior-is-worth",
    title: "What being a familiar brand is actually worth",
    standfirst:
      "Take away how familiar each brand is, change nothing else, and ask the same questions again. The shift is real — and smaller than most people expect.",
    author: "CHOSEN Research",
    role: "Experiments",
    date: "18 September 2026",
    readingMinutes: 8,
    sections: [
      {
        heading: "Asking the model why does not work",
        body: [
          "The obvious way to find out why a system chose something is to ask it. This does not produce a reliable answer. A stated justification is generated after the fact, it is sensitive to how the question is phrased, and there is no guarantee it corresponds to whatever actually moved the decision.",
          "The alternative is the one experimental science settled on a long time ago: change one thing, hold everything else still, and measure the difference. Here that means asking the same questions again, in the same scenarios, with exactly one thing changed — and which one was decided before we looked at any of it.",
        ],
        figure: "brand-blind",
      },
      {
        heading: "Documentation moves more than familiarity",
        body: [
          "Across the pilot, levelling out how well documented each product is moves the ranking substantially more than taking away brand familiarity does. Brands carried by a strong specification record give up ground; brands with a thin record gain it.",
          "That is a more useful finding than a brand-strength result, because documentation is something a team can actually change in a quarter. It also points at a real lopsidedness: the assistants that lean hardest on evidence they can cite are the ones where a thin record costs the most.",
        ],
        figure: "evidence-equalised",
      },
      {
        heading: "Effects, not universal truths",
        body: [
          "These are effects inside our test, not out in the world. They say what happens to the decisions we measure when one thing is changed and everything else is held still. They are not an estimate of what changes a shopper's mind, and they are not a promise that better documentation moves revenue by any particular amount.",
          "Getting from a pick we can measure to a sale you can bank is a separate problem, and it needs partners willing to check our numbers against their own sales — not more prompting.",
        ],
      },
    ],
    limitations: [
      "The changes are made inside our test, not in the world. The effects are internal to the instrument.",
      "The margins of error allow for questions from one scenario moving together, but not for every source of variation — notably an assistant's behaviour drifting over time.",
      "Several changes are reported together, so treat any single comparison with more caution than the set.",
    ],
  },
  {
    slug: "one-run-is-not-a-measurement",
    title: "One run is not a measurement",
    standfirst:
      "Ask an assistant the same question twice and the winner changes often enough to matter. Any AI benchmark that reports one number without a margin of error is reporting a draw, not a result.",
    author: "CHOSEN Research",
    role: "Methodology",
    date: "18 September 2026",
    readingMinutes: 5,
    sections: [
      {
        heading: "The same question, asked again",
        body: [
          "Run the same shopping scenario on the same assistant twice and you do not reliably get the same answer. This is well documented, and it is not fixed by turning the randomness down to zero. It means a benchmark built on one run per question is publishing a sample of one and calling it a score.",
          "We repeat every question, in two different wordings, and report how often the same winner comes back.",
        ],
        figure: "stability",
      },
      {
        heading: "Why the margin of error has to group by scenario",
        body: [
          "The subtler mistake is treating repeated runs as if each one were a separate shopper. Six runs of one shopping scenario are not six shoppers. Resampling individual answers would shrink every margin of error dramatically and produce confident-looking numbers that do not survive a second run.",
          "We resample whole scenarios instead, so a reworded question and a repeat of the same one move together, as they should. The margins of error come out wider. They are also honest, and they are the reason some neighbouring ranks in our own index are published as too close to call.",
        ],
        figure: "index-table",
      },
    ],
    limitations: [
      "How much the answers within one scenario move together is an assumption. We chose it conservatively rather than estimating it from a second, independent run.",
      "Consistency is measured inside a single run, and says nothing about drift between one run and the next.",
      "A consistent measurement is not automatically a correct one. Getting the same answer twice and getting the right answer are different properties.",
    ],
  },
];

export function getArticle(slug: string): Article | undefined {
  return articles.find((article) => article.slug === slug);
}
