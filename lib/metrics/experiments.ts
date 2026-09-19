import { brandById, products } from "../corpus/catalog";
import { buildCorpus, getCorpus } from "../corpus/generate";
import { platforms } from "../corpus/platforms";
import { Rng } from "../corpus/rng";
import type { Brand, BrandId, Evaluation, Platform, Product } from "../corpus/types";
import { isValidDecision, scenarioTotals } from "./shares";

export type Effect = {
  brand: Brand;
  base: number;
  treated: number;
  delta: number;
  interval: { lo: number; hi: number };
  /** The paired interval excludes zero. */
  significant: boolean;
};

export type Experiment = {
  id: string;
  name: string;
  question: string;
  /** Preregistered before the treated arm was run. */
  estimand: string;
  treatment: string;
  control: string;
  effects: Effect[];
};

const DRAWS = 320;

/**
 * Paired cluster bootstrap on the difference between two arms.
 *
 * Both arms are evaluated on the *same* resampled scenarios in every draw. Pairing is what makes
 * the interval an interval on the effect rather than on two independent estimates, and it is the
 * design docs/02-evaluation-standard.md section 7 requires for counterfactuals.
 */
function pairedEffect(
  base: Evaluation[],
  treated: Evaluation[],
  brandIds: BrandId[],
  seed: number,
): Map<BrandId, { delta: number; lo: number; hi: number }> {
  const key = (evaluation: Evaluation) => evaluation.chosenBrandId;
  const baseTotals = scenarioTotals(base.filter(isValidDecision), key);
  const treatedTotals = new Map(
    scenarioTotals(treated.filter(isValidDecision), key).map((entry) => [entry.scenarioId, entry]),
  );

  const rng = new Rng(seed);
  const samples = new Map<BrandId, number[]>(brandIds.map((id) => [id, []]));

  for (let draw = 0; draw < DRAWS; draw += 1) {
    const baseWins = new Map<string, number>();
    const treatedWins = new Map<string, number>();
    let baseDenominator = 0;
    let treatedDenominator = 0;

    for (let pick = 0; pick < baseTotals.length; pick += 1) {
      const scenario = baseTotals[Math.floor(rng.next() * baseTotals.length)]!;
      baseDenominator += scenario.denominator;
      for (const [id, value] of scenario.wins) baseWins.set(id, (baseWins.get(id) ?? 0) + value);

      const counterpart = treatedTotals.get(scenario.scenarioId);
      if (!counterpart) continue;
      treatedDenominator += counterpart.denominator;
      for (const [id, value] of counterpart.wins) {
        treatedWins.set(id, (treatedWins.get(id) ?? 0) + value);
      }
    }

    for (const id of brandIds) {
      const b = baseDenominator === 0 ? 0 : (baseWins.get(id) ?? 0) / baseDenominator;
      const t = treatedDenominator === 0 ? 0 : (treatedWins.get(id) ?? 0) / treatedDenominator;
      samples.get(id)!.push(t - b);
    }
  }

  const result = new Map<BrandId, { delta: number; lo: number; hi: number }>();
  for (const id of brandIds) {
    const sorted = samples.get(id)!.sort((a, b) => a - b);
    const at = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!;
    const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
    result.set(id, { delta: mean, lo: at(0.025), hi: at(0.975) });
  }
  return result;
}

function shareOf(evaluations: Evaluation[], brandIds: BrandId[]): Map<BrandId, number> {
  const valid = evaluations.filter(isValidDecision);
  const total = valid.reduce((sum, evaluation) => sum + evaluation.weight, 0);
  const weights = new Map<BrandId, number>();
  for (const evaluation of valid) {
    const id = evaluation.chosenBrandId!;
    weights.set(id, (weights.get(id) ?? 0) + evaluation.weight);
  }
  return new Map(brandIds.map((id) => [id, total === 0 ? 0 : (weights.get(id) ?? 0) / total]));
}

/** Every platform's brand prior flattened to neutral. */
function brandBlindPlatforms(): Platform[] {
  return platforms.map((platform) => ({
    ...platform,
    brandPrior: Object.fromEntries(
      Object.keys(platform.brandPrior).map((id) => [id, 0.5]),
    ) as Platform["brandPrior"],
  }));
}

/** Every product priced at the category mean. */
function priceNormalisedProducts(): Product[] {
  const mean = products.reduce((sum, product) => sum + product.price, 0) / products.length;
  return products.map((product) => ({ ...product, price: Math.round(mean) }));
}

/** Every product given the same documentation strength. */
function evidenceEqualisedProducts(): Product[] {
  const mean =
    products.reduce((sum, product) => sum + product.evidenceStrength, 0) / products.length;
  return products.map((product) => ({ ...product, evidenceStrength: mean }));
}

/** Every product available everywhere. */
function availabilityEqualisedProducts(): Product[] {
  return products.map((product) => ({ ...product, availability: 0.9 }));
}

let cached: Experiment[] | null = null;

/**
 * Counterfactual runs against the live corpus.
 *
 * These are measured, not illustrated: each arm re-runs the identical decision function with one
 * preregistered factor changed, holding scenarios, seeds and every other input constant. This is
 * the capability docs/01-strategy.md identifies as the actual differentiator — a visibility tool
 * can report that a brand is mentioned less, but it cannot separate brand prior from product fit.
 */
export function getExperiments(): Experiment[] {
  if (cached) return cached;

  const base = getCorpus();
  const brandIds = base.brands.map((brand) => brand.id);
  const baseShares = shareOf(base.evaluations, brandIds);

  const definitions: Array<{
    id: string;
    name: string;
    question: string;
    estimand: string;
    treatment: string;
    control: string;
    corpus: () => ReturnType<typeof buildCorpus>;
  }> = [
    {
      id: "brand-blind",
      name: "Hide the brand names",
      question: "How much of a brand's score is the name, and how much is the product?",
      estimand:
        "What happens to each brand's pick rate when no assistant knows one name from another. Same questions, same products, same prices.",
      treatment: "Every brand treated as equally familiar",
      control: "The assistants as we found them",
      corpus: () => buildCorpus({ platforms: brandBlindPlatforms() }),
    },
    {
      id: "price-normalised",
      name: "Give everything the same price",
      question: "How much of the ranking is price, and how much is the shoe?",
      estimand:
        "What happens to each brand's pick rate when every shoe costs the same. Nothing else changes.",
      treatment: "Every shoe set to the average price",
      control: "The prices we found on the day",
      corpus: () => buildCorpus({ products: priceNormalisedProducts() }),
    },
    {
      id: "evidence-equalised",
      name: "Document everything equally well",
      question: "Who is losing because the product page is thin, not because the shoe is worse?",
      estimand:
        "What happens to each brand's pick rate when every shoe is described and reviewed just as thoroughly.",
      treatment: "Every shoe equally well documented",
      control: "How well documented each shoe actually is",
      corpus: () => buildCorpus({ products: evidenceEqualisedProducts() }),
    },
    {
      id: "availability-equalised",
      name: "Stock everything the same",
      question: "How much of the result is where a shoe is sold, rather than whether it is any good?",
      estimand:
        "What happens to each brand's pick rate when every shoe is equally easy to buy.",
      treatment: "Every shoe equally easy to buy",
      control: "How widely each shoe is actually sold",
      corpus: () => buildCorpus({ products: availabilityEqualisedProducts() }),
    },
  ];

  cached = definitions.map((definition, index) => {
    const treatedCorpus = definition.corpus();
    const treatedShares = shareOf(treatedCorpus.evaluations, brandIds);
    const paired = pairedEffect(
      base.evaluations,
      treatedCorpus.evaluations,
      brandIds,
      0x43484f53 ^ ((index + 1) * 7919),
    );

    return {
      id: definition.id,
      name: definition.name,
      question: definition.question,
      estimand: definition.estimand,
      treatment: definition.treatment,
      control: definition.control,
      effects: brandIds
        .map((id) => {
          const effect = paired.get(id)!;
          return {
            brand: brandById.get(id)!,
            base: baseShares.get(id) ?? 0,
            treated: treatedShares.get(id) ?? 0,
            delta: (treatedShares.get(id) ?? 0) - (baseShares.get(id) ?? 0),
            interval: { lo: effect.lo, hi: effect.hi },
            significant: effect.lo > 0 || effect.hi < 0,
          };
        })
        .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)),
    };
  });

  return cached;
}

export function getExperiment(id: string): Experiment | undefined {
  return getExperiments().find((experiment) => experiment.id === id);
}
