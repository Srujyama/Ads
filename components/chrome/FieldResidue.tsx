import clsx from "clsx";
import { getCorpus } from "@/lib/corpus/generate";
import type { Evaluation, PlatformId } from "@/lib/corpus/types";
import { PLATFORM_VAR } from "@/lib/format";

/**
 * The field residue strip (DESIGN-SYSTEM.md §4.5).
 *
 * A 2px slice of the Decision Field, immediately under the dateline on every non-home route,
 * drawing THAT route's slice of the corpus in THAT route's platform colours. On `/brands/on` it is
 * On's wins; on `/platforms/claude` it is Claude's decisions, all one hue. It is 100% data, which
 * is this system's own test for whether a pixel has earned its place — and it is what makes 30
 * routes read as one instrument rather than 30 pages that share a header.
 *
 * **Server-rendered inline SVG, not a canvas.** A canvas costs a client component and a paint loop
 * on every route. This renders once on the server, hydrates nothing, prints, and ships zero
 * JavaScript. On `/` it is omitted, because the full Decision Field is 200px below it.
 *
 * ### Why runs, and not one `<rect>` per sample
 *
 * §4.5 sketches 720 free-standing rects with a 0.35 gap between them, and budgets the whole strip
 * at ~1.1 KB gz. Those two do not hold together: 720 rects, each carrying its own `x`, `width`,
 * `height` and `fill`, is ~36 KB of markup and does not gzip under the budget — measured, not
 * assumed. The byte budget is the binding half of the spec (it is why the strip is SVG at all), so
 * the geometry gives way: samples are taken in run order, consecutive samples of the same platform
 * are merged into one rect, and the rects are grouped under five `<g fill>` so a hue is named five
 * times per document instead of 720. The picture is the same barcode of the run; a 0.35-unit gap
 * inside a 2px strip was texture nobody could see.
 *
 * The corpus is generated scenario → platform → variant → repeat, so run order is also the order
 * the answers arrived in. Sampling preserves it: this is the residue of the run, not a sorted
 * share bar (`ShareBar` is the sorted one, and it is a different argument).
 *
 * One consequence worth stating rather than hiding: the whole-corpus strip comes out as a regular
 * weave, because the run itself is regular — every scenario is put to all five assistants, twice,
 * three times each, in order, so an even sample of it can only be even. The strips that carry
 * texture are the route slices, where WHICH assistant chose this brand, or answered in this
 * situation, is the thing that varies. That is the point of the strip.
 */

/** Which slice of the corpus this route is about. */
export type ResidueScope =
  | { kind: "corpus" }
  | { kind: "brand"; slug: string }
  | { kind: "platform"; slug: string }
  | { kind: "cluster"; slug: string };

/** All a caller outside this file needs to hand over: §4.5's `{ platformId }[]`. */
export type ResidueSample = { platformId: PlatformId };

/**
 * Bands across the strip. 720 at 1440px is one band per 2 CSS px — finer than the eye resolves in
 * a 2px-tall strip, and it costs bytes on every route, so the default is 360 (one band per 4 CSS
 * px) which measures well inside the §4.5 budget. Raise it for a wide hero-adjacent use.
 */
const DEFAULT_SAMPLES = 360;

/** The strip's own height, in the same units as the viewBox. It is 2 CSS px tall by class. */
const H = 2;

export function FieldResidue({
  scope = { kind: "corpus" },
  slice,
  samples = DEFAULT_SAMPLES,
  sticky = true,
  className,
}: {
  /** The route's slice, resolved from the corpus here so a page passes one word. */
  scope?: ResidueScope;
  /** Or hand the slice over directly, already filtered (§4.5's signature). */
  slice?: readonly ResidueSample[];
  samples?: number;
  /**
   * The strip sticks under the chrome by default (§4.5). A shell that stacks its chrome into one
   * sticky container sets this `false` and positions the container instead — cleaner than passing
   * a second `top-*` in `className` and hoping it wins, because two utilities from the same
   * Tailwind layer are decided by stylesheet order, not by the order they are written here.
   */
  sticky?: boolean;
  className?: string;
}) {
  const source = slice ?? resolveSlice(scope);
  const runs = sampleRuns(source, samples);
  if (runs.length === 0) return null;

  const width = runs[runs.length - 1].end;
  const byPlatform = new Map<PlatformId, Run[]>();
  for (const run of runs) {
    const bucket = byPlatform.get(run.platformId);
    if (bucket) bucket.push(run);
    else byPlatform.set(run.platformId, [run]);
  }

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${H}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className={clsx(
        "pointer-events-none block h-[2px] w-full opacity-[0.55]",
        // Sticky with the chrome, directly beneath the dateline (§4.5). `--chrome-h` is the
        // masthead plus the dateline, which is exactly what this has to clear.
        sticky && "sticky top-(--chrome-h) z-(--z-header)",
        className,
      )}
    >
      {[...byPlatform].map(([platformId, group]) => (
        <g key={platformId} fill={PLATFORM_VAR[platformId]}>
          {group.map((run) => (
            <rect key={run.start} x={run.start} y={0} width={run.end - run.start} height={H} />
          ))}
        </g>
      ))}
    </svg>
  );
}

type Run = { platformId: PlatformId; start: number; end: number };

/**
 * Sample the slice down to `samples` bands, in run order, merging consecutive bands that landed on
 * the same platform. A slice shorter than `samples` is drawn one band per decision rather than
 * stretched, so a thin slice reads as thin rather than as a smooth ribbon.
 */
function sampleRuns(slice: readonly ResidueSample[], samples: number): Run[] {
  const n = Math.min(slice.length, Math.max(1, Math.floor(samples)));
  if (slice.length === 0) return [];

  const runs: Run[] = [];
  for (let i = 0; i < n; i += 1) {
    const { platformId } = slice[Math.floor((i * slice.length) / n)];
    const last = runs[runs.length - 1];
    if (last && last.platformId === platformId) last.end = i + 1;
    else runs.push({ platformId, start: i, end: i + 1 });
  }
  return runs;
}

/**
 * The route's slice, read straight off the generated corpus.
 *
 * The base set is the decisions that were actually made — an evaluation where the assistant
 * declined to pick has no brand and no place in a picture of who was chosen — which is the same
 * denominator `meta.validDecisionCount` reports in the rail.
 */
function resolveSlice(scope: ResidueScope): ResidueSample[] {
  const corpus = getCorpus();
  const decided = (evaluation: Evaluation) => evaluation.chosenBrandId !== null;

  switch (scope.kind) {
    case "brand": {
      const brand = corpus.brands.find((candidate) => candidate.slug === scope.slug);
      if (!brand) return [];
      return corpus.evaluations.filter((e) => e.chosenBrandId === brand.id);
    }
    case "platform": {
      const platform = corpus.platforms.find((candidate) => candidate.slug === scope.slug);
      if (!platform) return [];
      return corpus.evaluations.filter((e) => e.platformId === platform.id && decided(e));
    }
    case "cluster": {
      const cluster = corpus.clusters.find((candidate) => candidate.slug === scope.slug);
      if (!cluster) return [];
      const ids = new Set(
        corpus.scenarios.filter((s) => s.cluster === cluster.id).map((s) => s.id),
      );
      return corpus.evaluations.filter((e) => ids.has(e.scenarioId) && decided(e));
    }
    default:
      return corpus.evaluations.filter(decided);
  }
}
