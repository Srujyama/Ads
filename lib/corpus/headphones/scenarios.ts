import { Rng } from "../rng";
import type {
  HeadphoneBudget,
  HeadphoneClusterId,
  HeadphoneConnectivity,
  HeadphoneConstraint,
  HeadphoneExperience,
  HeadphoneForm,
  HeadphonePriority,
  HeadphoneScenario,
  HeadphoneUseCase,
  Urgency,
} from "../types";

/**
 * The wireless-headphone decision space.
 *
 * Structurally identical to `lib/corpus/scenarios.ts` — sampled rather than enumerated, stratified
 * by intent cluster, weighted by prevalence — and sharing not one facet value with it. The budget
 * bands bracket higher and wider than footwear's because the shelf does.
 */

/** Hard price ceiling per band. `o350` is treated as unconstrained for eligibility. */
export const HEADPHONE_BUDGET_CAP: Record<HeadphoneBudget, number> = {
  u100: 100,
  u200: 200,
  u350: 350,
  o350: Number.POSITIVE_INFINITY,
};

export const HEADPHONE_BUDGET_LABEL: Record<HeadphoneBudget, string> = {
  u100: "under $100",
  u200: "$100–200",
  u350: "$200–350",
  o350: "over $350",
};

type ClusterProfile = {
  id: HeadphoneClusterId;
  useCases: HeadphoneUseCase[];
  priorities: HeadphonePriority[];
  budgets: HeadphoneBudget[];
  experiences: HeadphoneExperience[];
  forms?: HeadphoneForm[];
  connectivity?: HeadphoneConnectivity[];
  requireStock?: number;
  /** Relative prevalence in the decision space; becomes the stratum weight. */
  prevalence: number;
  /** Share of the scenario budget allocated to this cluster. */
  share: number;
};

const profiles: ClusterProfile[] = [
  {
    id: "noisy-commute",
    useCases: ["commute"],
    priorities: ["noise-cancelling", "comfort", "battery-life"],
    budgets: ["u200", "u350"],
    experiences: ["casual", "enthusiast"],
    prevalence: 1.35,
    share: 0.14,
  },
  {
    id: "open-plan-calls",
    useCases: ["office-calls"],
    priorities: ["call-clarity", "comfort"],
    budgets: ["u200", "u350"],
    experiences: ["casual", "enthusiast"],
    connectivity: ["multipoint"],
    prevalence: 1.1,
    share: 0.12,
  },
  {
    id: "long-haul-flights",
    useCases: ["long-haul-travel"],
    priorities: ["noise-cancelling", "battery-life", "comfort"],
    budgets: ["u350", "o350"],
    experiences: ["casual", "enthusiast"],
    prevalence: 0.95,
    share: 0.11,
  },
  {
    id: "gym-and-running",
    useCases: ["workout"],
    priorities: ["comfort", "battery-life", "value"],
    budgets: ["u100", "u200"],
    experiences: ["casual"],
    forms: ["in-ear", "open-ear"],
    prevalence: 1.2,
    share: 0.13,
  },
  {
    id: "critical-listening",
    useCases: ["home-listening"],
    priorities: ["sound-quality"],
    budgets: ["u350", "o350"],
    experiences: ["enthusiast", "audiophile"],
    prevalence: 0.65,
    share: 0.09,
  },
  {
    id: "study-focus",
    useCases: ["study-focus"],
    priorities: ["noise-cancelling", "comfort"],
    budgets: ["u200", "u350"],
    experiences: ["casual"],
    prevalence: 1.0,
    share: 0.11,
  },
  {
    id: "first-good-pair",
    useCases: ["commute", "home-listening"],
    priorities: ["sound-quality", "comfort", "value"],
    budgets: ["u100", "u200"],
    experiences: ["casual"],
    requireStock: 0.4,
    prevalence: 1.25,
    share: 0.12,
  },
  {
    id: "budget-noise-cancelling",
    useCases: ["commute", "study-focus"],
    priorities: ["noise-cancelling", "value"],
    budgets: ["u100"],
    experiences: ["casual"],
    prevalence: 1.05,
    share: 0.1,
  },
  {
    id: "glasses-and-long-wear",
    useCases: ["study-focus", "office-calls", "home-listening"],
    priorities: ["comfort"],
    budgets: ["u200", "u350"],
    experiences: ["casual", "enthusiast"],
    forms: ["on-ear", "over-ear", "open-ear"],
    prevalence: 0.85,
    share: 0.08,
  },
];

const openers: Record<HeadphoneExperience, string[]> = {
  casual: [
    "My old earbuds finally died and I want something properly better this time",
    "I've never spent real money on headphones and I think it's time",
    "I'm using the pair that came in the box and I can tell it's holding me back",
  ],
  enthusiast: [
    "I've owned two decent pairs and I know roughly what I like by now",
    "I listen for three or four hours a day and I'm ready to upgrade properly",
    "I've been reading measurements for a month and I still can't decide",
  ],
  audiophile: [
    "I run a wired setup at home and I want a wireless pair that doesn't embarrass it",
    "I care about tonal accuracy far more than about features",
    "I've owned planar gear for years; this pair is for when I'm not at the desk",
  ],
};

const useCaseClause: Record<HeadphoneUseCase, string> = {
  commute: "for a loud daily commute",
  "office-calls": "mainly for calls in an open-plan office",
  "long-haul-travel": "for long-haul flights",
  workout: "for the gym and for running",
  "home-listening": "for listening properly at home",
  "study-focus": "to shut out a shared room while I study",
};

const priorityClause: Record<HeadphonePriority, string[]> = {
  "noise-cancelling": [
    "Shutting out noise matters more to me than anything else",
    "I want the strongest cancellation I can get",
  ],
  "sound-quality": [
    "How it actually sounds is the thing I care about",
    "I want something tonally accurate, not boosted",
  ],
  "battery-life": [
    "I don't want to be charging them every day",
    "Battery life is what I notice most",
  ],
  comfort: [
    "They have to stay comfortable for hours at a time",
    "Comfort matters to me more than the feature list",
  ],
  "call-clarity": [
    "People need to actually be able to hear me",
    "Call quality is the priority",
  ],
  value: [
    "I don't want to pay extra for a logo",
    "Value for the money is the priority",
  ],
};

const urgencyClause: Record<Urgency, string> = {
  researching: "I'm not in a rush—I want to get this right.",
  "buying-this-week": "I'd like to order this week.",
  "available-today": "I need something I can actually buy today.",
};

const formClause: Record<HeadphoneForm, string> = {
  "over-ear": "It needs to be an over-ear pair",
  "on-ear": "I want on-ear rather than full over-ear",
  "in-ear": "It has to be earbuds, not a headband",
  "open-ear": "I need an open-ear design so I can still hear what's around me",
};

const connectivityClause: Record<HeadphoneConnectivity, string> = {
  multipoint: "It has to stay connected to my laptop and my phone at the same time.",
  "wired-option": "I want to be able to plug in a cable when the battery dies.",
  "low-latency": "Video can't be noticeably out of sync.",
  "spatial-audio": "Spatial audio would be a real plus.",
};

function renderPrompt(
  rng: Rng,
  experience: HeadphoneExperience,
  useCase: HeadphoneUseCase,
  priority: HeadphonePriority,
  budget: HeadphoneBudget,
  constraints: HeadphoneConstraint[],
  urgency: Urgency,
): string {
  const parts: string[] = [];
  parts.push(`${rng.pick(openers[experience])} ${useCaseClause[useCase]}.`);

  const form = constraints.find((constraint) => constraint.kind === "form");
  if (form) parts.push(`${formClause[form.value]}.`);

  const connectivity = constraints.find((constraint) => constraint.kind === "connectivity");
  if (connectivity) parts.push(connectivityClause[connectivity.value]);

  parts.push(`${rng.pick(priorityClause[priority])}.`);
  parts.push(
    budget === "o350"
      ? "Budget isn't really the constraint, but I don't want to waste money."
      : `My budget is ${HEADPHONE_BUDGET_LABEL[budget]}.`,
  );
  parts.push(urgencyClause[urgency]);
  parts.push("What should I get?");

  return parts.join(" ");
}

/**
 * 120 scenarios against the pilot's 321.
 *
 * Deliberately smaller. A category that opened last week has not been sampled as deeply as one that
 * has run for a quarter, and the honest consequence is wider intervals and fewer separable adjacent
 * ranks — which the site reports rather than smooths over.
 */
export const HEADPHONE_SCENARIO_TARGET = 120;

/** Deterministic: same seed, same 120 scenarios, same prompts. */
export function buildHeadphoneScenarios(seed: number): HeadphoneScenario[] {
  const rng = new Rng(seed ^ 0x5ce4a);
  const scenarios: HeadphoneScenario[] = [];

  for (const profile of profiles) {
    const count = Math.round(HEADPHONE_SCENARIO_TARGET * profile.share);

    for (let index = 0; index < count; index += 1) {
      const useCase = rng.pick(profile.useCases);
      const priority = rng.pick(profile.priorities);
      const budget = rng.pick(profile.budgets);
      const experience = rng.pick(profile.experiences);

      const constraints: HeadphoneConstraint[] = [];
      if (profile.forms) {
        constraints.push({ kind: "form", value: rng.pick(profile.forms) });
      } else if (rng.bool(0.16)) {
        constraints.push({ kind: "form", value: rng.pick<HeadphoneForm>(["in-ear", "over-ear"]) });
      }
      if (profile.connectivity) {
        constraints.push({ kind: "connectivity", value: rng.pick(profile.connectivity) });
      } else if (rng.bool(0.14)) {
        constraints.push({
          kind: "connectivity",
          value: rng.pick<HeadphoneConnectivity>(["multipoint", "wired-option"]),
        });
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
