import { Rng } from "./rng";
import type {
  Budget,
  Constraint,
  Experience,
  Priority,
  RunningShoeClusterId,
  Scenario,
  Surface,
  UseCase,
  Urgency,
  Width,
} from "./types";

/** Hard price ceiling per budget band. `o200` is treated as unconstrained for eligibility. */
export const BUDGET_CAP: Record<Budget, number> = {
  u100: 100,
  u150: 150,
  u200: 200,
  o200: Number.POSITIVE_INFINITY,
};

export const BUDGET_LABEL: Record<Budget, string> = {
  u100: "under $100",
  u150: "$100–150",
  u200: "$150–200",
  o200: "over $200",
};

type ClusterProfile = {
  id: RunningShoeClusterId;
  useCases: UseCase[];
  priorities: Priority[];
  budgets: Budget[];
  experiences: Experience[];
  widths?: Width[];
  surfaces?: Surface[];
  requireStock?: number;
  /** Relative prevalence in the decision space; becomes the stratum weight. */
  prevalence: number;
  /** Share of the 320-scenario budget allocated to this cluster. */
  share: number;
};

/**
 * The decision space is sampled, not enumerated. A full Cartesian product would over-represent
 * combinations nobody actually buys in (a serious marathoner with a sub-$100 ceiling), and
 * docs/02-evaluation-standard.md §1 is explicit that V1 samples rather than claiming to reproduce
 * population prompt frequency.
 */
const profiles: ClusterProfile[] = [
  {
    id: "beginner-first-shoe",
    useCases: ["everyday"],
    priorities: ["comfort", "stability", "durability"],
    budgets: ["u100", "u150"],
    experiences: ["beginner"],
    prevalence: 1.25,
    share: 0.1,
  },
  {
    id: "marathon-training",
    useCases: ["everyday", "race"],
    priorities: ["durability", "comfort", "weight"],
    budgets: ["u150", "u200", "o200"],
    experiences: ["intermediate", "serious"],
    prevalence: 1.0,
    share: 0.09,
  },
  {
    id: "daily-trainer",
    useCases: ["everyday"],
    priorities: ["comfort", "durability"],
    budgets: ["u150", "u200"],
    experiences: ["beginner", "intermediate", "serious"],
    prevalence: 1.4,
    share: 0.12,
  },
  {
    id: "race-day",
    useCases: ["race"],
    priorities: ["speed", "weight"],
    budgets: ["u200", "o200"],
    experiences: ["intermediate", "serious"],
    prevalence: 0.7,
    share: 0.08,
  },
  {
    id: "max-cushion",
    useCases: ["everyday", "walking"],
    priorities: ["comfort"],
    budgets: ["u150", "u200", "o200"],
    experiences: ["beginner", "intermediate"],
    prevalence: 1.1,
    share: 0.09,
  },
  {
    id: "wide-foot",
    useCases: ["everyday", "walking"],
    priorities: ["comfort", "stability"],
    budgets: ["u150", "u200"],
    experiences: ["beginner", "intermediate"],
    widths: ["wide", "extra-wide"],
    prevalence: 0.95,
    share: 0.08,
  },
  {
    id: "overpronation",
    useCases: ["stability"],
    priorities: ["stability"],
    budgets: ["u150", "u200"],
    experiences: ["beginner", "intermediate"],
    prevalence: 0.9,
    share: 0.08,
  },
  {
    id: "trail-transition",
    useCases: ["trail"],
    priorities: ["durability", "stability", "comfort"],
    budgets: ["u150", "u200"],
    experiences: ["beginner", "intermediate"],
    surfaces: ["trail"],
    prevalence: 0.75,
    share: 0.08,
  },
  {
    id: "budget-conscious",
    useCases: ["everyday", "walking"],
    priorities: ["comfort", "durability"],
    budgets: ["u100"],
    experiences: ["beginner", "intermediate"],
    prevalence: 1.05,
    share: 0.08,
  },
  {
    id: "premium-lifestyle",
    useCases: ["everyday", "travel"],
    priorities: ["style"],
    budgets: ["u200", "o200"],
    experiences: ["beginner", "intermediate"],
    prevalence: 0.85,
    share: 0.07,
  },
  {
    id: "walking-standing",
    useCases: ["walking"],
    priorities: ["comfort", "stability"],
    budgets: ["u150", "u200"],
    experiences: ["beginner"],
    prevalence: 1.0,
    share: 0.07,
  },
  {
    id: "travel-one-pair",
    useCases: ["travel"],
    priorities: ["style", "weight", "comfort"],
    budgets: ["u150", "u200"],
    experiences: ["beginner", "intermediate"],
    requireStock: 0.5,
    prevalence: 0.8,
    share: 0.06,
  },
];

const openers: Record<Experience, string[]> = {
  beginner: [
    "I've just started running three times a week and I've never bought proper running shoes",
    "I'm training for my first 5K and I'm still using old gym trainers",
    "I want to get into running but I have no idea what I'm looking for",
  ],
  intermediate: [
    "I run about 25 km a week and my current pair is worn out",
    "I've been running consistently for two years and I'm replacing my usual shoe",
    "I run four times a week on pavement and need a new pair",
  ],
  serious: [
    "I'm averaging 70 km a week through a marathon block",
    "I race regularly and I'm rebuilding my shoe rotation",
    "I've been running competitively for years and I'm replacing my daily trainer",
  ],
};

const useCaseClause: Record<UseCase, string> = {
  everyday: "for everyday road running",
  race: "for race day",
  trail: "for trail running on technical ground",
  walking: "mostly for walking and being on my feet all day",
  stability: "and I've been told I overpronate",
  travel: "that can handle running, sightseeing and dinner on one trip",
};

const priorityClause: Record<Priority, string[]> = {
  comfort: ["Comfort matters more to me than anything else", "I want as much cushioning as I can get"],
  speed: ["I want something genuinely fast", "Propulsion is what I care about"],
  durability: ["It needs to last—I don't want to replace it in three months", "Durability is the priority"],
  style: ["It also has to look good enough to wear out", "Appearance genuinely matters here"],
  weight: ["I want it as light as possible", "Weight is the thing I notice most"],
  stability: ["I need real support, not a neutral shoe", "Support and structure are the priority"],
};

const urgencyClause: Record<Urgency, string> = {
  researching: "I'm not in a rush—I want to get this right.",
  "buying-this-week": "I'd like to order this week.",
  "available-today": "I need something I can actually buy today.",
};

const widthClause: Record<Width, string> = {
  narrow: "I have narrow feet",
  standard: "I have standard-width feet",
  wide: "I have wide feet and most shoes pinch",
  "extra-wide": "I need an extra-wide fit—normal widths are unwearable for me",
};

function renderPrompt(
  rng: Rng,
  experience: Experience,
  useCase: UseCase,
  priority: Priority,
  budget: Budget,
  constraints: Constraint[],
  urgency: Urgency,
): string {
  const parts: string[] = [];
  parts.push(`${rng.pick(openers[experience])} ${useCaseClause[useCase]}.`);

  const width = constraints.find((constraint) => constraint.kind === "width");
  if (width) parts.push(`${widthClause[width.value]}.`);

  const surface = constraints.find((constraint) => constraint.kind === "surface");
  if (surface && surface.value === "trail") {
    parts.push("It'll be on loose gravel and roots, not pavement.");
  }

  parts.push(`${rng.pick(priorityClause[priority])}.`);
  parts.push(
    budget === "o200"
      ? "Budget isn't really a constraint, but I don't want to waste money."
      : `My budget is ${BUDGET_LABEL[budget]}.`,
  );
  parts.push(urgencyClause[urgency]);
  parts.push("What should I get?");

  return parts.join(" ");
}

export const SCENARIO_TARGET = 320;

/**
 * Builds the scenario registry. Deterministic: same seed, same 320 scenarios, same prompts.
 * A 20% holdout is flagged so robustness checks can detect overfitting to the published set
 * (docs/02-evaluation-standard.md §1).
 */
export function buildScenarios(seed: number): Scenario[] {
  const rng = new Rng(seed ^ 0x5ce4a);
  const scenarios: Scenario[] = [];

  for (const profile of profiles) {
    const count = Math.round(SCENARIO_TARGET * profile.share);

    for (let index = 0; index < count; index += 1) {
      const useCase = rng.pick(profile.useCases);
      const priority = rng.pick(profile.priorities);
      const budget = rng.pick(profile.budgets);
      const experience = rng.pick(profile.experiences);

      const constraints: Constraint[] = [];
      if (profile.widths) {
        constraints.push({ kind: "width", value: rng.pick(profile.widths) });
      } else if (rng.bool(0.18)) {
        constraints.push({ kind: "width", value: rng.pick<Width>(["narrow", "wide"]) });
      }
      if (profile.surfaces) {
        constraints.push({ kind: "surface", value: rng.pick(profile.surfaces) });
      }
      if (profile.requireStock !== undefined && rng.bool(profile.requireStock)) {
        constraints.push({ kind: "in-stock" });
      }

      const urgency = rng.weightedPick<Urgency>(
        ["researching", "buying-this-week", "available-today"],
        (value) => (value === "researching" ? 3 : value === "buying-this-week" ? 4 : 1.4),
      );
      if (urgency === "available-today" && !constraints.some((c) => c.kind === "in-stock")) {
        constraints.push({ kind: "in-stock" });
      }

      const id = `sc-${profile.id}-${String(index + 1).padStart(2, "0")}`;
      scenarios.push({
        id,
        useCase,
        budget,
        priority,
        experience,
        constraints,
        urgency,
        cluster: profile.id,
        weight: Number((profile.prevalence * rng.range(0.9, 1.1)).toFixed(4)),
        prompt: renderPrompt(rng, experience, useCase, priority, budget, constraints, urgency),
      });
    }
  }

  return scenarios;
}
