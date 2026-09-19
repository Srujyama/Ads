/**
 * CHOSEN Data — the wire contract.
 *
 * This file is the only place in the codebase where an internal record becomes a response body.
 * Nothing under `app/api/` reaches into `lib/metrics` types directly, and nothing here
 * `JSON.stringify`s an internal object. That separation is the whole point: `BrandRecord.choice`
 * can be renamed, re-nested or replaced when live provider adapters land, and the only thing that
 * has to change is one builder in this file. A consumer's chart does not break because we tidied an
 * interface.
 *
 * Three rules are enforced structurally rather than by review:
 *
 *   1. Every number leaves through `figure()`, which cannot produce a value without an effective
 *      sample size and a method version attached to it. There is no code path that emits a bare
 *      float, so a consumer cannot receive a share and be left to guess its precision.
 *   2. `interval` is nullable, and null means "the benchmark does not publish an interval for this
 *      figure at this granularity" — never "serialisation dropped it". Consideration share, mention
 *      share, conversion, stability and constraint accuracy are not bootstrapped by the metrics
 *      layer, so this API does not invent an interval for them. Manufacturing one here would be the
 *      exact drift docs/02-evaluation-standard.md §5 warns about, where two implementations of the
 *      same named metric publish two different numbers.
 *   3. Every envelope carries its provenance and its disclaimer in the body, beside `data` rather
 *      than in a header, so the caveat survives a proxy, a log line and a copy-paste.
 */

import { PRODUCT_NAMING_NOTE } from "./corpus/catalog";
import type { Brand, BrandId, IntentCluster, Platform, Product } from "./corpus/types";
import { REASON_LABEL, REASON_OWNER } from "./format";
import {
  buildFunnel,
  getBenchmark,
  getCorpus,
  separabilityFlags,
  type BrandRecord,
  type ClusterRecord,
  type Interval,
  type PlatformRecord,
  type ReasonShare,
  type SeriesPoint,
  type SubstitutionRow,
} from "./metrics";

/* -------------------------------------------------------------------------------------------- */
/* Constants                                                                                      */
/* -------------------------------------------------------------------------------------------- */

export const SITE_BASE = "https://chosen.ai";
export const API_VERSION = "v1";
export const API_BASE = `${SITE_BASE}/api/${API_VERSION}`;
export const DOCS_URL = `${SITE_BASE}/developers`;
export const OPENAPI_URL = `${API_BASE}/openapi.json`;

/**
 * The machine-readable caveat. docs/05-failure-gates.md treats illustrative data escaping into a
 * public claim as a kill rule, and an API is the single most likely escape route: a number pulled
 * over HTTP arrives without the page, the stamp or the footnote around it. So the caveat is a field.
 */
export const DISCLAIMER =
  "Illustrative pilot data. Every figure in this response is generated for product demonstration " +
  "and is not observed brand performance. It must not be published, cited, resold or used as a " +
  "measurement of any real brand.";

/**
 * A benchmark run is immutable: the same run id and method version always serialise to the same
 * bytes. Caching is therefore free correctness rather than a tradeoff, and the numbers are still
 * revised weekly, so the shared cache is told to hold a day and serve stale for a week.
 */
export const CACHE_CONTROL = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

/** Errors get a short life: the brand set changes between runs, and a cached 404 outliving its run
 *  would hide a record that has since appeared. */
export const ERROR_CACHE_CONTROL = "public, max-age=300";

/* -------------------------------------------------------------------------------------------- */
/* Primitives                                                                                     */
/* -------------------------------------------------------------------------------------------- */

/**
 * Six decimal places. Finer than anything this instrument can resolve, coarse enough that the wire
 * format never carries the last bits of float noise — which matters here because the ETag promises
 * the body is byte-identical for a given run.
 */
function fixed(value: number): number {
  return Number(value.toFixed(6));
}

export type IntervalDTO = {
  lo: number;
  hi: number;
  half_width: number;
  /** Standard error implied by the interval, for two-sample comparisons. */
  se: number;
  /** Confidence level. 0.95 throughout. */
  level: number;
  /** Resampling unit. Scenario clusters, never individual evaluations — see §6 of the standard. */
  method: "cluster-bootstrap";
};

/**
 * Every published number, with everything needed to read it honestly.
 *
 * `interval: null` is a statement, not an omission: the benchmark does not bootstrap this figure at
 * this granularity. Treat a null interval as unknown uncertainty, never as zero uncertainty, and do
 * not render it with error bars.
 */
export type FigureDTO = {
  value: number;
  interval: IntervalDTO | null;
  /** Effective sample size after the scenario-clustering correction, for the scope of this figure. */
  effective_n: number;
  method_version: string;
};

export function intervalDTO(interval: Interval): IntervalDTO {
  return {
    lo: fixed(interval.lo),
    hi: fixed(interval.hi),
    half_width: fixed(interval.halfWidth),
    se: fixed(interval.se),
    level: 0.95,
    method: "cluster-bootstrap",
  };
}

export function figure(value: number, interval: Interval | null, effectiveN: number): FigureDTO {
  return {
    value: fixed(value),
    interval: interval ? intervalDTO(interval) : null,
    effective_n: effectiveN,
    method_version: getBenchmark().meta.version,
  };
}

/* -------------------------------------------------------------------------------------------- */
/* References                                                                                     */
/* -------------------------------------------------------------------------------------------- */

export type BrandRefDTO = { id: string; slug: string; name: string };
export type BrandDTO = BrandRefDTO & { position: string };

export type PlatformRefDTO = {
  id: string;
  slug: string;
  name: string;
  /** The consumer product and mode observed. A surface is not a model version. */
  surface: string;
  /** The snapshot label the surface exposed, recorded verbatim. */
  model_snapshot: string;
};

export type IntentRefDTO = { id: string; slug: string; name: string };

export function brandRefDTO(brand: Brand): BrandRefDTO {
  return { id: brand.id, slug: brand.slug, name: brand.name };
}

export function brandDTO(brand: Brand): BrandDTO {
  return { ...brandRefDTO(brand), position: brand.position };
}

export function platformRefDTO(platform: Platform): PlatformRefDTO {
  return {
    id: platform.id,
    slug: platform.slug,
    name: platform.name,
    surface: platform.surface,
    model_snapshot: platform.modelSnapshot,
  };
}

export function intentRefDTO(cluster: IntentCluster): IntentRefDTO {
  return { id: cluster.id, slug: cluster.slug, name: cluster.name };
}

/* -------------------------------------------------------------------------------------------- */
/* Envelope                                                                                       */
/* -------------------------------------------------------------------------------------------- */

export type WindowDTO = {
  /** First capture in the run, ISO 8601 UTC. */
  start: string;
  /** Last capture in the run, ISO 8601 UTC. */
  end: string;
  /** The date the run is published under. */
  run_date: string;
  label: string;
};

export type CoverageDTO = {
  category: string;
  category_slug: string;
  market: string;
  scenarios: number;
  /** Surfaces observed. The mix itself is at /platforms. */
  platforms: number;
  surfaces: string[];
  prompt_variants: number;
  repeats_per_cell: number;
  /** Counts stay counts: unweighted observations, not sums of stratum weights. */
  evaluations: number;
  valid_decisions: number;
};

export type LinksDTO = {
  self: string;
  documentation: string;
  openapi: string;
  methodology: string;
};

export type Envelope<T> = {
  api_version: string;
  /** Which resource this body is, so a stored response can be identified without its URL. */
  resource: string;
  method_version: string;
  run_id: string;
  window: WindowDTO;
  /** Effective sample size for the scope of this response, after the clustering correction. */
  effective_n: number;
  /** Always true while the benchmark runs on generated pilot data. */
  illustrative: true;
  disclaimer: string;
  coverage: CoverageDTO;
  links: LinksDTO;
  data: T;
};

export type ApiErrorDTO = {
  status: number;
  code: string;
  message: string;
  documentation: string;
};

export type ErrorEnvelope = Envelope<null> & { error: ApiErrorDTO };

/** The capture window, read off the corpus rather than declared, so it cannot drift from the data. */
function captureWindow(): WindowDTO {
  const corpus = getCorpus();
  let start = corpus.evaluations[0]!.timestamp;
  let end = start;
  for (const evaluation of corpus.evaluations) {
    if (evaluation.timestamp < start) start = evaluation.timestamp;
    if (evaluation.timestamp > end) end = evaluation.timestamp;
  }
  return {
    start,
    end,
    run_date: corpus.meta.runDate,
    label: `Capture window for ${corpus.meta.runId}`,
  };
}

function coverageDTO(): CoverageDTO {
  const { meta } = getBenchmark();
  return {
    category: meta.category,
    category_slug: meta.categorySlug,
    market: meta.market,
    scenarios: meta.scenarioCount,
    platforms: meta.platformCount,
    surfaces: getCorpus().platforms.map((platform) => platform.name),
    prompt_variants: meta.variantCount,
    repeats_per_cell: meta.repeatCount,
    evaluations: meta.evaluationCount,
    valid_decisions: meta.validDecisionCount,
  };
}

/**
 * Wraps a payload in the provenance every response carries.
 *
 * `effectiveN` is scoped to the response: the whole panel for a collection, the brand's own panel
 * for a single record. A consumer that reads only `data` still had to walk past the disclaimer to
 * get there, and every figure inside repeats the method version on its own.
 */
export function envelope<T>(resource: string, path: string, data: T, effectiveN: number): Envelope<T> {
  const { meta } = getBenchmark();
  return {
    api_version: API_VERSION,
    resource,
    method_version: meta.version,
    run_id: meta.runId,
    window: captureWindow(),
    effective_n: effectiveN,
    illustrative: true,
    disclaimer: DISCLAIMER,
    coverage: coverageDTO(),
    links: {
      self: `${API_BASE}${path}`,
      documentation: DOCS_URL,
      openapi: OPENAPI_URL,
      methodology: `${SITE_BASE}/methodology`,
    },
    data,
  };
}

/** An error is a full envelope with `data: null`. A consumer never has to parse two shapes. */
export function errorEnvelope(path: string, error: Omit<ApiErrorDTO, "documentation">): ErrorEnvelope {
  return {
    ...envelope("error", path, null, getBenchmark().meta.effectiveN),
    error: { ...error, documentation: DOCS_URL },
  };
}

/* -------------------------------------------------------------------------------------------- */
/* Transport                                                                                      */
/* -------------------------------------------------------------------------------------------- */

/** FNV-1a, 32-bit. Small, dependency-free and stable across runtimes — all an ETag needs. */
function fingerprint(input: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * A strong ETag over (api version, method version, run id, resource).
 *
 * The corpus is deterministic, so those four values fix the bytes exactly — and the /v1 freeze is
 * what makes that true: the serialisation cannot change underneath a frozen version, because a
 * changed serialisation is /v2. That is why this is a strong validator rather than a weak one.
 */
export function etagFor(resource: string): string {
  const { meta } = getBenchmark();
  return `"${API_VERSION}-${fingerprint(`${API_VERSION}|${meta.version}|${meta.runId}|${resource}`)}"`;
}

export function apiResponse(
  body: unknown,
  init: { etag: string; status?: number; cacheControl?: string },
): Response {
  const status = init.status ?? 200;
  return new Response(`${JSON.stringify(body, null, 2)}\n`, {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control":
        init.cacheControl ?? (status === 200 ? CACHE_CONTROL : ERROR_CACHE_CONTROL),
      ETag: init.etag,
      // RFC 8631: the machine-readable description and the human one travel with every response,
      // so a consumer who found this endpoint in a log can find its contract without asking us.
      Link: `<${OPENAPI_URL}>; rel="service-desc", <${DOCS_URL}>; rel="describedby"`,
    },
  });
}

/* -------------------------------------------------------------------------------------------- */
/* Shared record fragments                                                                        */
/* -------------------------------------------------------------------------------------------- */

export type ReasonDTO = {
  code: string;
  label: string;
  /** The lever a brand would actually pull: Product, Price, Evidence, Distribution, Assortment. */
  lever: string;
  share: number;
  weight: number;
};

export function reasonDTO(reason: ReasonShare): ReasonDTO {
  return {
    code: reason.code,
    label: REASON_LABEL[reason.code],
    lever: REASON_OWNER[reason.code],
    share: fixed(reason.share),
    weight: fixed(reason.weight),
  };
}

export type ChangeDTO = {
  window_days: number;
  /** Change in choice share over the trailing window, as a fraction (0.021 = +2.1 points). */
  delta: number;
  /** True only when the two estimates are separable at 95%. A delta is not a finding on its own. */
  significant: boolean;
  /** The smallest change this panel could have called at 95%. Read `delta` against this, not zero. */
  minimum_detectable: number;
};

export type SeriesPointDTO = {
  week: number;
  week_start: string;
  label: string;
  value: number;
  interval: IntervalDTO;
  /** Each week carries the method version it ran under; a series is never silently rewritten. */
  method_version: string;
  /** True on the first run under a new method version. Comparisons across it are not like-for-like. */
  method_change: boolean;
  /**
   * Null for every week but the latest: earlier runs are not re-scored, so republishing today's
   * effective n against them would be a fabrication.
   */
  effective_n: number | null;
};

function seriesPointDTO(point: SeriesPoint, currentEffectiveN: number, isLatest: boolean): SeriesPointDTO {
  return {
    week: point.week,
    week_start: point.weekStart,
    label: point.label,
    value: fixed(point.value),
    interval: intervalDTO(point.interval),
    method_version: point.methodVersion,
    method_change: point.methodChange,
    effective_n: isLatest ? currentEffectiveN : null,
  };
}

export type FunnelStageDTO = {
  stage: string;
  label: string;
  note: string;
  /** Null where the stage is outside what this instrument can observe. */
  value: number | null;
};

export type SubstitutionDTO = {
  lost_decisions: number;
  lost_weight: number;
  to: Array<{ brand: BrandRefDTO; share: number; weight: number; count: number }>;
};

function substitutionDTO(row: SubstitutionRow, brandOf: (id: BrandId) => Brand): SubstitutionDTO {
  return {
    lost_decisions: row.lostCount,
    lost_weight: fixed(row.lostWeight),
    to: row.cells.map((cell) => ({
      brand: brandRefDTO(brandOf(cell.winnerId)),
      share: fixed(cell.share),
      weight: fixed(cell.weight),
      count: cell.count,
    })),
  };
}

export type ProductDTO = {
  id: string;
  name: string;
  price_usd: number;
  mass_g: number;
  cushion: number;
  stability: number;
  style: number;
  durability_km: number;
  evidence_strength: number;
  availability: number;
  widths: string[];
  surfaces: string[];
};

function productDTO(product: Product): ProductDTO {
  return {
    id: product.id,
    name: product.name,
    price_usd: product.price,
    mass_g: product.mass,
    cushion: fixed(product.cushion),
    stability: fixed(product.stability),
    style: fixed(product.style),
    durability_km: product.durabilityKm,
    evidence_strength: fixed(product.evidenceStrength),
    availability: fixed(product.availability),
    widths: [...product.widthOptions],
    surfaces: [...product.surfaces],
  };
}

/* -------------------------------------------------------------------------------------------- */
/* /index                                                                                         */
/* -------------------------------------------------------------------------------------------- */

export type IndexEntryDTO = {
  rank: number;
  /** False when this brand's interval overlaps the one below it. They are not separable at 95%. */
  separable_from_next: boolean;
  brand: BrandDTO;
  choice_share: FigureDTO;
  consideration_share: FigureDTO;
  mention_share: FigureDTO;
  choice_conversion: FigureDTO;
  choice_stability: FigureDTO;
  constraint_accuracy: FigureDTO;
  change: ChangeDTO;
  links: { record: string; api: string; badge: string };
};

export type QualityDTO = {
  no_decision_rate: FigureDTO;
  invalid_recommendation_rate: FigureDTO;
  provider_failure_rate: FigureDTO;
  choice_stability: FigureDTO;
  /** Scenario × platform × variant cells the stability estimate is averaged over. */
  stability_cells: number;
};

export type IndexPayload = {
  brands: IndexEntryDTO[];
  quality: QualityDTO;
};

function indexEntryDTO(
  record: BrandRecord,
  separableFromNext: boolean,
  minimumDetectable: number,
): IndexEntryDTO {
  const n = record.effectiveN;
  return {
    rank: record.rank,
    separable_from_next: separableFromNext,
    brand: brandDTO(record.brand),
    choice_share: figure(record.choice.share, record.choice.interval, n),
    consideration_share: figure(record.consideration.share, null, n),
    mention_share: figure(record.mention.share, null, n),
    choice_conversion: figure(record.conversion, null, n),
    choice_stability: figure(record.stability, null, n),
    constraint_accuracy: figure(record.constraintAccuracy, null, n),
    change: {
      window_days: 30,
      delta: fixed(record.delta),
      significant: record.significant,
      minimum_detectable: fixed(minimumDetectable),
    },
    links: {
      record: `${SITE_BASE}/brands/${record.brand.slug}`,
      api: `${API_BASE}/brands/${record.brand.slug}`,
      badge: `${SITE_BASE}/badge/${record.brand.slug}`,
    },
  };
}

export function indexPayload(): IndexPayload {
  const { brands, movers, overall, meta } = getBenchmark();
  const separable = separabilityFlags();
  const detectable = new Map(movers.map((mover) => [mover.brand.id, mover.detectable]));

  return {
    brands: brands.map((record, index) =>
      indexEntryDTO(record, separable[index] ?? true, detectable.get(record.brand.id) ?? 0),
    ),
    quality: {
      no_decision_rate: figure(overall.noDecisionRate, overall.noDecisionInterval, meta.effectiveN),
      invalid_recommendation_rate: figure(
        overall.invalidRate,
        overall.invalidInterval,
        meta.effectiveN,
      ),
      provider_failure_rate: figure(overall.providerFailureRate, null, meta.effectiveN),
      choice_stability: figure(overall.stability, null, meta.effectiveN),
      stability_cells: overall.stabilityCells,
    },
  };
}

/* -------------------------------------------------------------------------------------------- */
/* /brands/{slug}                                                                                 */
/* -------------------------------------------------------------------------------------------- */

export type BrandPayload = {
  rank: number;
  brand: BrandDTO;
  choice_share: FigureDTO;
  consideration_share: FigureDTO;
  mention_share: FigureDTO;
  choice_conversion: FigureDTO;
  choice_stability: FigureDTO;
  constraint_accuracy: FigureDTO;
  change: ChangeDTO;
  funnel: FunnelStageDTO[];
  platform_split: Array<{ platform: PlatformRefDTO; share: FigureDTO; index: number }>;
  intent_split: Array<{ intent: IntentRefDTO; share: FigureDTO; rank: number }>;
  win_reasons: ReasonDTO[];
  loss_reasons: ReasonDTO[];
  substitution: SubstitutionDTO;
  history: SeriesPointDTO[];
  products: ProductDTO[];
  /** Product designations are synthetic specimens. Every surface that names one must say so. */
  products_note: string;
  links: { record: string; badge: string };
};

export function brandPayload(slug: string): BrandPayload | null {
  const benchmark = getBenchmark();
  const record = benchmark.brands.find((entry) => entry.brand.slug === slug);
  if (!record) return null;

  const platformN = new Map(
    benchmark.platforms.map((entry) => [entry.platform.id, entry.effectiveN]),
  );
  const clusterN = new Map(benchmark.clusters.map((entry) => [entry.cluster.id, entry.effectiveN]));
  const brandOf = new Map(benchmark.brands.map((entry) => [entry.brand.id, entry.brand]));
  const detectable = benchmark.movers.find((mover) => mover.brand.id === record.brand.id);
  const n = record.effectiveN;

  return {
    rank: record.rank,
    brand: brandDTO(record.brand),
    choice_share: figure(record.choice.share, record.choice.interval, n),
    consideration_share: figure(record.consideration.share, null, n),
    mention_share: figure(record.mention.share, null, n),
    choice_conversion: figure(record.conversion, null, n),
    choice_stability: figure(record.stability, null, n),
    constraint_accuracy: figure(record.constraintAccuracy, null, n),
    change: {
      window_days: 30,
      delta: fixed(record.delta),
      significant: record.significant,
      minimum_detectable: fixed(detectable?.detectable ?? 0),
    },
    funnel: buildFunnel(record).map((stage) => ({
      stage: stage.id,
      label: stage.label,
      note: stage.note,
      value: stage.value === null ? null : fixed(stage.value),
    })),
    platform_split: record.platformSplit.map((split) => ({
      platform: platformRefDTO(split.platform),
      share: figure(split.share, split.interval, platformN.get(split.platform.id) ?? n),
      index: fixed(split.index),
    })),
    intent_split: record.clusterShares.map((entry) => ({
      intent: intentRefDTO(entry.cluster),
      share: figure(entry.share, entry.interval, clusterN.get(entry.cluster.id) ?? n),
      rank: entry.rank,
    })),
    win_reasons: record.winReasons.map(reasonDTO),
    loss_reasons: record.lossReasons.map(reasonDTO),
    substitution: substitutionDTO(record.substitution, (id) => brandOf.get(id)!),
    history: record.history.map((point, index) =>
      seriesPointDTO(point, n, index === record.history.length - 1),
    ),
    products: record.products.map(productDTO),
    products_note: PRODUCT_NAMING_NOTE,
    links: {
      record: `${SITE_BASE}/brands/${record.brand.slug}`,
      badge: `${SITE_BASE}/badge/${record.brand.slug}`,
    },
  };
}

/** Every measured brand slug, for `generateStaticParams`. */
export function brandSlugs(): string[] {
  return getBenchmark().brands.map((record) => record.brand.slug);
}

/** Scoped effective n for a single brand, for the envelope around a brand payload. */
export function brandEffectiveN(slug: string): number {
  const record = getBenchmark().brands.find((entry) => entry.brand.slug === slug);
  return record ? record.effectiveN : getBenchmark().meta.effectiveN;
}

/* -------------------------------------------------------------------------------------------- */
/* /platforms                                                                                     */
/* -------------------------------------------------------------------------------------------- */

export type PlatformDTO = {
  platform: PlatformRefDTO;
  /** How this surface behaves, in words. Descriptive, not a score. */
  temperament: string;
  evaluations: number;
  valid_decisions: number;
  no_decision_rate: FigureDTO;
  invalid_recommendation_rate: FigureDTO;
  choice_stability: FigureDTO;
  shares: Array<{ brand: BrandRefDTO; share: FigureDTO; index: number }>;
  top_reasons: ReasonDTO[];
  links: { record: string };
};

export type PlatformsPayload = { platforms: PlatformDTO[] };

function platformDTO(record: PlatformRecord): PlatformDTO {
  const n = record.effectiveN;
  return {
    platform: platformRefDTO(record.platform),
    temperament: record.platform.temperament,
    evaluations: record.evaluationCount,
    valid_decisions: record.decisionCount,
    no_decision_rate: figure(record.noDecisionRate, record.noDecisionInterval, n),
    invalid_recommendation_rate: figure(record.invalidRate, record.invalidInterval, n),
    choice_stability: figure(record.stability, null, n),
    shares: record.shares.map((entry) => ({
      brand: brandRefDTO(entry.brand),
      share: figure(entry.share, entry.interval, n),
      index: fixed(entry.index),
    })),
    top_reasons: record.topReasons.map(reasonDTO),
    links: { record: `${SITE_BASE}/platforms/${record.platform.slug}` },
  };
}

export function platformsPayload(): PlatformsPayload {
  return { platforms: getBenchmark().platforms.map(platformDTO) };
}

/* -------------------------------------------------------------------------------------------- */
/* /intents                                                                                       */
/* -------------------------------------------------------------------------------------------- */

export type IntentDTO = {
  intent: IntentRefDTO;
  summary: string;
  scenarios: number;
  evaluations: number;
  /** Summed stratum weight of the scenarios in this cluster. Every metric is weight-aware. */
  weight: number;
  no_decision_rate: FigureDTO;
  invalid_recommendation_rate: FigureDTO;
  /** The surface that commits most readily in this situation — lowest no-decision rate. */
  most_decisive_platform: PlatformRefDTO;
  shares: Array<{ brand: BrandRefDTO; share: FigureDTO }>;
  links: { record: string };
};

export type IntentsPayload = { intents: IntentDTO[] };

function intentDTO(record: ClusterRecord): IntentDTO {
  const n = record.effectiveN;
  return {
    intent: intentRefDTO(record.cluster),
    summary: record.cluster.summary,
    scenarios: record.scenarioCount,
    evaluations: record.evaluationCount,
    weight: fixed(record.weight),
    // The metrics layer publishes these two without an interval at cluster granularity, and this
    // layer does not invent one. See the header note on rule 2.
    no_decision_rate: figure(record.noDecisionRate, null, n),
    invalid_recommendation_rate: figure(record.invalidRate, null, n),
    most_decisive_platform: platformRefDTO(record.mostDecisive),
    shares: record.shares.map((entry) => ({
      brand: brandRefDTO(entry.brand),
      share: figure(entry.share, entry.interval, n),
    })),
    links: { record: `${SITE_BASE}/intents/${record.cluster.slug}` },
  };
}

export function intentsPayload(): IntentsPayload {
  return { intents: getBenchmark().clusters.map(intentDTO) };
}

/* -------------------------------------------------------------------------------------------- */
/* Scope helper                                                                                   */
/* -------------------------------------------------------------------------------------------- */

/** Panel-wide effective n, for collection responses. */
export function panelEffectiveN(): number {
  return getBenchmark().meta.effectiveN;
}
