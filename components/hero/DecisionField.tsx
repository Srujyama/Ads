"use client";

import clsx from "clsx";
import { useReducedMotion } from "@/components/motion/reduced-motion";
import { cn } from "@/lib/cn";
import { useEffect, useRef } from "react";

export type FieldColumn = {
  id: string;
  label: string;
  /** Decisions this brand won. One point is drawn per decision. */
  count: number;
  /** CSS colour, resolved on the server so the canvas never reads the stylesheet. */
  color: string;
  /**
   * The column, split by who made each decision.
   *
   * A dot is one decision, and every decision was made by one assistant — so the column already
   * had a second dimension in it and was drawing all 2,323 of Brooks's wins in a single grey. The
   * site has five assistant colours and was spending them on five 0.5em dots in a chip. Here they
   * do real work: the height of a column is how often a brand is picked, and the bands inside it
   * are which assistants picked it, which is the argument `/platforms` spends a whole page making.
   *
   * Counts sum to `count`, in the order they are drawn from the floor up.
   */
  segments?: Array<{ id: string; label: string; color: string; count: number }>;
  mark?: boolean;
};

/**
 * The hero asset, drawn from the measurement itself.
 *
 * Every point on this canvas is one decision in the run. They arrive as a drift of fine filaments —
 * a week of answers with nothing done to them yet — and then sort, from the bottom up, into one
 * column per brand, each column exactly as tall as the decisions that brand won. The chart is not a
 * picture of the data. It is the data, one dot per decision, and every column is a count you could
 * stand there and tally.
 *
 * Two states, both composed, and the argument lives in the distance between them: unsorted, the
 * points are a texture nobody can count; sorted, the same points are a ranking you can read across
 * the room. Nothing is added in between.
 *
 * ### Why it settles on its own rather than on scroll
 *
 * It used to resolve under `scrollYProgress`, which sounds participatory and is not: the scroll
 * range only opened once the figure had reached the top of the viewport, so the composed state
 * existed only in the moment the chart was leaving the screen. Nobody ever saw the thing the whole
 * component is for. It now plays once, on arrival, and its resting state is the sorted one — which
 * is also the rule the rest of the site follows: motion eases out from a default that is already
 * correct, never into it. Under `prefers-reduced-motion` it paints sorted and never moves.
 *
 * ### Why the geometry is solved rather than chosen
 *
 * Column width, dot pitch and the gaps between columns all fall out of two decisions — how much of
 * the frame the columns should occupy, and how wide a gap reads as "separate object" — plus the
 * requirement that the tallest column exactly fill the height. Everything else follows, so the
 * figure composes itself identically at 390px and at 1920px instead of being tuned for one width.
 * The solved gutter is published back to CSS as `--field-gap`, which is what puts each brand's name
 * dead under its own column.
 *
 * ### Why the ink accumulates (§7.7)
 *
 * The geometry above was never the complaint. Flat dots were: every point painted at one opacity
 * with `source-over`, so the two-hundredth dot in a cell looked exactly like the second, and 7,766
 * marks came out as grey static that happened to be column-shaped. Density was in the drawing and
 * nowhere in the light. The points are composited additively now — a dense cell sums the light of
 * everything stacked in it and genuinely glows, which is the one property that separates a
 * measurement from a texture. Each point carries a halo at 1.6× its radius so that summing has
 * something to sum: bare discs at a solved pitch barely touch, and light that never overlaps never
 * accumulates. (The halo is now drawn on the resting frame, and a point still in flight carries the
 * same light as extra radius — see `FLIGHT_BLOOM`, which is where the frame budget went.)
 *
 * ### Why there is one hue per column (POLISH §P4)
 *
 * Additive compositing fixed the light and left a worse problem behind: five platform hues at
 * similar lightness, interleaved inside every column, average out. Purple over grey over tan over
 * blue over teal is not five readings — at column width it is one brown, six times, and the owner
 * read the whole field as muddy static. The colour was spent on the second-most interesting thing
 * on the page.
 *
 * So the field now says the one thing it exists to say. **A column is one hue, and the hue is the
 * rank**: the leader in `--accent`, everyone else stepping down a neutral ramp in order. You can
 * read who is chosen from across the room without reading a single label, which is the product
 * thesis stated as an image. Platform colour is not gone — it is `platformOverlay`, opt-in, for the
 * places where that second dimension is the subject rather than a decoration.
 *
 * Three things follow from it, and they are what make it beautiful rather than merely correct:
 *
 * - **The dot is half the pitch.** ~2px on ~4px, so a column is a halftone you can count, with
 *   ground visible between every mark. The old 0.36 fraction welded the marks into a screen door.
 * - **The alpha is near-solid.** With one hue and 20% coverage there is nothing left to muddy, so
 *   each mark paints at nearly full strength and the texture is crisp instead of smeared. Mud is
 *   what you get when many faint overlapping things of different hues are asked to add up.
 * - **One light, falling down the column** (§4.4). The page declares a source overhead in `--lux`;
 *   the field obeys it with a vertical gradient per column, brightest at the plot ceiling. The
 *   tallest column's crest therefore sits nearest the light and the shortest sits furthest from it,
 *   so the lighting agrees with the ranking instead of fighting it.
 */

const TAU = Math.PI * 2;

/** How long the sort takes, and how long the unsorted state is held first so it can be looked at. */
const SETTLE_MS = 2400;
const HOLD_MS = 820;
/** The share of the timeline spent staggering, so columns stack from the floor up. */
const STAGGER = 0.42;

/**
 * Resting opacity, and the whole of the colour contract as POLISH §P4 amends §7.7.
 *
 * §7.7 set these at 0.55 and 0.70 because five hues were being laid over each other inside one
 * column and anything stronger blew the stack out. One hue per column removes that constraint
 * entirely: there is nothing left for a mark to muddy, so a mark paints at nearly full strength and
 * the column reads as a lit halftone rather than a smear. Under additive compositing these are
 * still per-MARK opacities — the brightness you see is however many landed on that pixel.
 */
const ALPHA_BRAND = 0.92;
const ALPHA_LEADER = 1;
/** Split between the core disc and its halo. The halo is wider, so it is far fainter. */
const CORE_SHARE = 1;
const GLOW_SHARE = 0.15;
const GLOW_SCALE = 1.6;

/**
 * The halo is drawn on the RESTING frame, and the moving frames pay for it in radius instead.
 *
 * Measured, because it was the difference between 28fps and 60: a second 7,766-arc path filled
 * under `lighter` costs ~21ms a frame at 1440 × 2dpr — more than a whole frame budget — while the
 * core path alone comes in at ~12ms. Two facts make that cost avoidable rather than necessary.
 *
 * First, this animation ends. `paint(1, …)` runs once and the loop returns, so the figure anybody
 * actually looks at is a single frame that can afford anything; it is only the 2.4 seconds of
 * sorting that has a budget.
 *
 * Second, the halo's stated job (§7.7) is to give additive compositing something to sum where marks
 * overlap — and in the settled lattice, with one hue per column, nothing overlaps: density is
 * carried by the height of the column, not by the brightness of a cell. Where marks genuinely do
 * overlap is the drift, and there a point in flight simply carries a wider, softer disc of its own
 * instead of a disc plus a ring. Same light, one path, and at `e = 1` the inflation is exactly zero,
 * so a point that has landed is already painting at its final radius.
 */
const FLIGHT_BLOOM = 0.38;

/**
 * The drift is the whole population overlapping at once.
 *
 * Every point is on screen before a single column exists, so the settled alpha would sum to a white
 * haze. The drawing comes up to full as the points find their cells and stop sharing pixels — the
 * figure develops rather than switching on, which is also why the unsorted state stays delicate
 * enough to be looked at.
 */
const DRIFT_FLOOR = 0.4;

/**
 * Dot diameter as a fraction of the pitch: **2px on a 4px pitch** (§P4).
 *
 * The old value was 0.36 of the pitch as a RADIUS — a 72%-of-pitch dot, whose halo then closed the
 * remaining ground, so a column painted as a solid screen and the one-dot-one-decision claim was
 * invisible. At half the pitch the marks are discrete at arm's length and a texture at reading
 * distance, which is the property that makes a count feel countable.
 */
/* 0.25 kept the marks countable but spent only ~20% of the frame on ink, and the field is the
   page's ONE image — our stand-in for the reference sites' hero photograph. At 0.32 the dot is
   2.56px on a 4px pitch, so 1.44px of ground still separates neighbours (they remain discrete,
   the one-dot-one-decision claim survives) while the column reads as a lit mass rather than a
   dust cloud. Judged on screen at 1440 in both editions, which is the only test that counts. */
const DOT_OF_PITCH = 0.32;
/** Hard bounds on that radius: below this a dot cannot survive a device pixel; above it, blobs. */
const DOT_MIN = 0.5;
const DOT_MAX = 1.5;

/**
 * How far the light falls off between the plot ceiling and the floor, at `--lux-i: 1`.
 *
 * Deep enough that each column reads as lit from one side rather than printed flat, shallow enough
 * that the bottom of a column is never in doubt. Scaled by the page's own `--lux-i`, so the compact
 * density and `prefers-contrast: more` quiet it exactly as they quiet every bezel on the page.
 */
const LUX_FALLOFF = 0.34;

/**
 * How much of the assistant's hue survives inside a band, when the overlay is asked for.
 *
 * Off by default now (§P4). When it is on, the figure's subject has changed from "who is chosen" to
 * "who chose them", and a third of the way from the column's ink to the platform hue is where the
 * striations are legible without the column ceasing to be one object.
 */
const PLATFORM_CHROMA = 0.35;

type Ink = [number, number, number];

/** Fallbacks, used only if a token is missing or the browser rejects its colour syntax. */
const INK_GRAPHIC: Ink = [109, 112, 118]; /* --color-ink-500 */
const INK_RAMP_HEAD: Ink = [169, 173, 177]; /* --color-ink-700 */
const INK_ACCENT: Ink = [94, 245, 139]; /* --color-signal-400 */
const INK_PAGE: Ink = [9, 10, 12]; /* --color-ink-000 */

/**
 * Read CSS colours as numbers.
 *
 * A canvas cannot resolve `var(--graphic)`, and `getComputedStyle` hands back whatever the token was
 * authored in — these are authored in `oklch()`, which is a string this component has to be able to
 * mix, not just hand to `fillStyle`. So the browser does the parsing: paint the value into a single
 * pixel and read that pixel back. Anything the platform can render, this can read, including the
 * colour spaces that did not exist when the last hero was written — and a value the platform
 * rejects leaves the sentinel in place, which is how we detect it and fall back to the colour the
 * server sent down as a prop.
 */
function makeInkReader(): (value: string, fallback: Ink) => Ink {
  const SENTINEL = "#04070b";
  let probe:
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null = null;

  if (typeof OffscreenCanvas !== "undefined") {
    probe = new OffscreenCanvas(1, 1).getContext("2d", {
      willReadFrequently: true,
    });
  }
  if (!probe) {
    const element = document.createElement("canvas");
    element.width = 1;
    element.height = 1;
    probe = element.getContext("2d", { willReadFrequently: true });
  }

  return (value, fallback) => {
    const text = value.trim();
    if (!probe || text === "") return fallback;
    probe.fillStyle = SENTINEL;
    try {
      probe.fillStyle = text;
    } catch {
      return fallback;
    }
    if (probe.fillStyle === SENTINEL && text.toLowerCase() !== SENTINEL)
      return fallback;
    probe.clearRect(0, 0, 1, 1);
    probe.fillRect(0, 0, 1, 1);
    const pixel = probe.getImageData(0, 0, 1, 1).data;
    if (pixel[3] === 0) return fallback;
    return [pixel[0]!, pixel[1]!, pixel[2]!];
  };
}

function mixInk(from: Ink, to: Ink, amount: number): Ink {
  return [
    Math.round(from[0] + (to[0] - from[0]) * amount),
    Math.round(from[1] + (to[1] - from[1]) * amount),
    Math.round(from[2] + (to[2] - from[2]) * amount),
  ];
}

function rgb(ink: Ink): string {
  return `rgb(${ink[0]} ${ink[1]} ${ink[2]})`;
}

/** Relative luminance, only ever used to answer one question: is the ground dark or light? */
function luminance(ink: Ink): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel(ink[0]) +
    0.7152 * channel(ink[1]) +
    0.0722 * channel(ink[2])
  );
}

type Band = { id: string; count: number };

/**
 * The slices a column is drawn in.
 *
 * One, unless the platform overlay is asked for — which is the §P4 change stated in four lines. The
 * segments stay on the prop and stay summing to the count either way; what changed is that the
 * figure no longer spends its colour on them by default.
 */
/**
 * The pre-hydration column's place on the ramp, as an opacity.
 *
 * The same walk the canvas does in colour, done in alpha because these are six spans and not a
 * drawing. Index 1 is second place and sits at the head; the last column sits at the tail.
 */
function fallbackStep(index: number, count: number): number {
  const others = Math.max(1, count - 2);
  const at = Math.min(1, Math.max(0, (index - 1) / others));
  return Number((0.52 - 0.24 * at).toFixed(3));
}

function bandsOf(column: FieldColumn, overlay: boolean): Band[] {
  return overlay && column.segments?.length
    ? column.segments.map((segment) => ({
        id: segment.id,
        count: segment.count,
      }))
    : [{ id: column.id, count: column.count }];
}

export function DecisionField({
  columns,
  className,
  platformOverlay = false,
}: {
  columns: FieldColumn[];
  className?: string;
  /**
   * Band each column by the assistant that made the decision (§7.7's old default).
   *
   * Opt-in, and it should stay rare: it trades the ranking — which is what this figure is for —
   * for a second dimension that `/platforms` spends a whole page on. It exists for the places
   * where that second dimension IS the subject.
   */
  platformOverlay?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const axisRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  const total = columns.reduce((sum, column) => sum + column.count, 0);
  const tallest = Math.max(...columns.map((column) => column.count), 1);

  /*
   * THERE IS NO STATE LINE ANY MORE (POLISH §P1.2).
   *
   * A mono readout sat above the field and ticked `SETTLING… 3,102 / 7,766` while the sort ran,
   * then resolved to `SETTLED · N=7,766 · 6 BRANDS × 5 ASSISTANTS`. It was written as the figure
   * stating its own n; the owner read it as a label narrating an animation, and he is right — the
   * six columns and the five assistant hues are both readable off the picture, and the n is set at
   * 28px in the hero readout four lines above it (`DECISIONS 7,766`).
   *
   * Deleted rather than hidden: the two refs it was written into, the `announce()` that wrote
   * them, the derived `settledDetail` string and the effect dependency that carried it are all
   * gone, so the rAF loop now touches nothing outside its own canvas.
   *
   * What did NOT go is the reading for anyone who cannot see the canvas. The `aria-label` further
   * down still names every column and its count, and the server-rendered fallback bars are still
   * real markup. The picture lost a caption, not its description.
   */

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    const total = columns.reduce((sum, column) => sum + column.count, 0);
    if (total === 0) return;

    // Typed arrays: at this point count, per-point objects would allocate megabytes and stutter
    // the first frames while the collector catches up.
    const driftX = new Float32Array(total);
    const driftY = new Float32Array(total);
    const settledX = new Float32Array(total);
    const settledY = new Float32Array(total);
    const driftR = new Float32Array(total);
    const phase = new Float32Array(total);
    const delay = new Float32Array(total);
    const strandOf = new Uint8Array(total);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let settledR = 1.4;
    /* The plot box, kept out here because the light falls between these two lines and the gradient
       that carries it is rebuilt whenever either of them moves. */
    let ceilingY = 0;
    let floorY = 0;

    /*
     * Ink, resolved once per theme rather than per frame.
     *
     * `blend` is the part that has to be decided rather than assumed. Additive compositing is what
     * makes a dense column glow, and it is also what would turn the light theme into a white
     * rectangle — light added to light is light. On paper the same idea runs the other way: the
     * marks multiply, so a dense cell gets darker than a sparse one, and density still reads.
     */
    const readInk = makeInkReader();
    let blend: GlobalCompositeOperation = "lighter";
    let glowShare = GLOW_SHARE;
    /** Per column, per band: [full strength at the plot ceiling, dimmed at the floor]. */
    let bandInk: Array<Array<[string, string]>> = [];
    /** The same thing as a fill: one gradient object per band, rebuilt only when it can change. */
    let bandPaint: Array<Array<string | CanvasGradient>> = [];

    function resolveInk() {
      const style = getComputedStyle(host!);
      const token = (name: string, fallback: Ink) =>
        readInk(style.getPropertyValue(name), fallback);

      const accent = token("--accent", INK_ACCENT);
      const page = token("--surface-page", INK_PAGE);
      /*
       * Dark or paper, decided by the ground itself rather than by reading `[data-theme]`, so the
       * field is also correct inside anything that re-declares `--surface-page` under it.
       */
      const lit = luminance(page) <= 0.35;
      blend = lit ? "lighter" : "multiply";

      /*
       * The rank ramp, and why its far end is a different token in each edition.
       *
       * Rank has to read as a STEP DOWN FROM THE LEADER, so every neutral has to sit on the quiet
       * side of `--accent` — and "quiet" is not the same direction in the two rooms. On ink the
       * accent is the brightest thing on the page (signal-400, relative luminance 0.72) and quiet
       * means darker, so second place can take --fg-caption and still lose to it. On paper the ramp
       * flips: the accent is signal-800, the DARKEST mark in the figure, so quiet means lighter and
       * second place can only come up to --fg-secondary before it starts outweighing the leader.
       *
       * BOTH ends stop at `--graphic`, which is the system's floor for a series mark (4.00:1 on
       * ink, 3.59:1 on paper) and is the reason last place is quiet rather than invisible. The ramp
       * ran one step past it for a while — --fg-disabled is 2.34:1 — and the sixth column vanished
       * into the ground at 1× device pixel ratio. Losing is not the same as not being measured.
       */
      const rampHead = lit
        ? token("--fg-caption", INK_RAMP_HEAD)
        : token("--fg-secondary", INK_GRAPHIC);
      const rampTail = token("--graphic", INK_GRAPHIC);

      /*
       * Paper needs more ink than the screen needs light.
       *
       * At 20% coverage an additive mark on a black ground reads at its own full luminance and
       * carries; the same mark multiplied onto white lays down a fifth of a grey and the column
       * goes pale. The halo is where the difference is paid, because it is the part that fills the
       * ground between the marks rather than the marks themselves.
       */
      glowShare = lit ? GLOW_SHARE : GLOW_SHARE * 1.8;

      /* One declared light source, the same one every bezel on the page obeys (§4.4). */
      const luxI = Number.parseFloat(style.getPropertyValue("--lux-i"));
      const falloff =
        LUX_FALLOFF *
        (Number.isFinite(luxI) ? Math.min(1, Math.max(0, luxI)) : 1);
      /* Toward the page is "less" under BOTH blend modes: less light added on ink, less darkening
         applied on paper. One expression, two editions. */
      const dim = (ink: Ink): [string, string] => [
        rgb(ink),
        rgb(mixInk(ink, page, falloff)),
      ];

      const others = columns.filter((column) => !column.mark).length;
      let rank = 0;

      bandInk = columns.map((column) => {
        let base: Ink;
        if (column.mark) {
          base = accent;
        } else {
          // Evenly spaced down the ramp, so fifth place is as far from fourth as second is from
          // third. With one brand beside the leader there is no ramp to walk: it takes the head.
          const at = others > 1 ? rank / (others - 1) : 0;
          base = mixInk(rampHead, rampTail, at);
          rank += 1;
        }

        return bandsOf(column, platformOverlay).map((band) => {
          // A decision from a platform outside the published five carries no hue of its own; it
          // stays the column's ink rather than inventing a sixth assistant colour.
          if (band.id === "other" || band.id === column.id) return dim(base);
          const supplied = column.segments?.find(
            (segment) => segment.id === band.id,
          )?.color;
          const hue = token(
            `--pf-${band.id}`,
            supplied ? readInk(supplied, base) : base,
          );
          return dim(mixInk(base, hue, PLATFORM_CHROMA));
        });
      });

      buildPaints();
    }

    /**
     * The light, spent on the fill rather than on the points (§4.4).
     *
     * A per-point falloff would mean per-point state and 7,766 `fillStyle` writes a frame. One
     * vertical gradient down the plot box says the same thing for one object: the marks nearest the
     * declared source are at full strength and the floor of the figure sits back. It is keyed to
     * the PLOT and not to each column, which is what makes the lighting agree with the ranking —
     * the tallest crest is the one nearest the light.
     *
     * Built here rather than in the paint loop because a `CanvasGradient` is a shader and rebuilding
     * twelve of them sixty times a second measured at ~2ms a frame for a value that only changes
     * when the theme or the box does.
     */
    function buildPaints() {
      bandPaint = bandInk.map((bands) =>
        bands.map(([head, tail]) => {
          if (floorY <= ceilingY) return head;
          const wash = context!.createLinearGradient(0, ceilingY, 0, floorY);
          wash.addColorStop(0, head);
          wash.addColorStop(1, tail);
          return wash;
        }),
      );
    }

    // Deterministic, so the field is identical on every load and between server and client.
    let seed = 0x43484f53;
    const random = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    function layout() {
      const box = host!.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      height = box.height;
      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);

      seed = 0x43484f53;

      /*
       * The plot box. The floor is measured off the real axis rather than guessed at a percentage:
       * the labels wrap to two lines on narrow screens, and a guessed percentage put the shortest
       * columns underneath them.
       */
      const axisHeight = axisRef.current?.getBoundingClientRect().height ?? 30;
      const ceiling = height * 0.04;
      const floor = Math.max(
        ceiling + 40,
        height - axisHeight - height * 0.035,
      );
      const available = floor - ceiling;
      ceilingY = ceiling;
      floorY = floor;

      const columnCount = columns.length;
      /*
       * One decision, made once: a gap of about two fifths of a column. Below roughly a third the
       * columns read as a single striped mass; above a half they stop reading as a set. Many
       * columns need the tighter end simply to stay wider than the dots inside them.
       */
      /* 0.42 left ~100px of dead ground between six columns and made the figure read sparse and
         unfinished. 0.30 is still clear of the ~0.33 floor where columns fuse into one striped
         mass, and it buys every column ~18% more width — which, because the pitch is solved
         against the tallest column, also lifts the shortest two out of near-invisibility. */
      const gutterRatio = columnCount > 8 ? 0.26 : 0.3;
      const columnWidth =
        width / (columnCount + gutterRatio * (columnCount - 1));
      const gutter = columnWidth * gutterRatio;

      const tallest = Math.max(...columns.map((column) => column.count));

      /*
       * Solve the dot pitch so the tallest column exactly fills the height.
       *
       * At pitch `p` a column holds `columnWidth / p` per row and `available / p` rows, so
       * `columnWidth * available / p²` points. Set that equal to the largest count and the pitch
       * falls out. Every other column then scales honestly beneath it, on the one vertical scale.
       */
      const solved = Math.sqrt(
        (columnWidth * available) / Math.max(1, tallest),
      );
      /*
       * The floor here used to be 3px, and on a phone that was the whole figure.
       *
       * At 390px the solved pitch is about 2.3. Forcing it to 3 cut the dots per row from eighteen
       * to fourteen, which needed a third more rows, which squeezed the row step to 1.8 — narrower
       * than the dots — and every column came out as a set of solid vertical stripes. One dot per
       * decision was still true and completely invisible. Two pixels is the real floor: below that
       * a dot and its gap cannot both survive a device pixel even at 2x.
       */
      const pitch = Math.min(9, Math.max(2, solved));
      const perRow = Math.max(1, Math.floor(columnWidth / pitch));
      const rowCount = Math.max(1, Math.ceil(tallest / perRow));
      // Distribute across the whole column rather than leaving the remainder as a ragged margin.
      const colStep = columnWidth / perRow;
      const rowStep = Math.min(pitch, available / rowCount);
      /*
       * The dot, at half the pitch (§P4) — and this is the line that stopped it being static.
       *
       * It used to be 0.36 of the pitch as a RADIUS: a mark 72% as wide as its own cell, whose halo
       * then closed what was left, so 7,766 discrete decisions painted as one continuous screen.
       * Coverage was near half and the figure had no ground in it. At a quarter of the pitch the
       * core covers `π/16` ≈ 20% and every mark has visible ground around it, which is the whole
       * difference between a texture you can count and a fill you cannot.
       *
       * The halo drawn at 1.6× this radius reaches 80% of the pitch and so nearly touches its
       * neighbours, deliberately: the discs still cannot weld, so the count survives, and the light
       * between them is what makes a full column glow rather than merely be grey.
       */
      settledR = Math.min(
        DOT_MAX,
        Math.max(DOT_MIN, Math.min(colStep, rowStep) * DOT_OF_PITCH),
      );

      // Publish the solved gutter so the axis labels sit under their own columns. Identical
      // geometry, stated once: an equal-fraction grid with this gap has the same cell centres.
      host!.style.setProperty("--field-gap", `${gutter.toFixed(2)}px`);

      /*
       * The unsorted state: fine filaments, not a rectangle of noise.
       *
       * Uniform random points across a box are the one arrangement that carries no authorship at
       * all — it is the default a canvas falls into, it reads as television static, and it says
       * nothing about the data. These are drifting strands instead: each one a smooth path of two
       * sine components, given its own amplitude, wavelength, phase and horizontal extent, so the
       * set has ragged ends and crossings rather than four hard edges. One shared shallow bow runs
       * through all of them, which is what makes the group read as one drawn object.
       *
       * Points are dealt to strands at random, so each brand's colour is dispersed through the
       * whole drift. Unsorted, the run genuinely is unreadable — you cannot tell who is winning by
       * looking, which is the honest depiction of an unaggregated pile of answers, and the reason
       * the sorted state is worth anything.
       */
      const strandCount = Math.min(18, Math.max(8, Math.round(available / 26)));
      const base = new Float32Array(strandCount);
      const x0 = new Float32Array(strandCount);
      const x1 = new Float32Array(strandCount);
      const amp1 = new Float32Array(strandCount);
      const amp2 = new Float32Array(strandCount);
      const freq1 = new Float32Array(strandCount);
      const freq2 = new Float32Array(strandCount);
      const ph1 = new Float32Array(strandCount);
      const ph2 = new Float32Array(strandCount);
      const tilt = new Float32Array(strandCount);

      for (let s = 0; s < strandCount; s += 1) {
        const at = (s + 0.5) / strandCount;
        base[s] =
          ceiling +
          available * at +
          (random() - 0.5) * (available / strandCount) * 0.7;
        x0[s] = random() * width * 0.2;
        x1[s] = width - random() * width * 0.2;
        amp1[s] = available * (0.02 + random() * 0.06);
        amp2[s] = available * (0.006 + random() * 0.024);
        freq1[s] = 0.85 + random() * 1.45;
        freq2[s] = 2.3 + random() * 2.9;
        ph1[s] = random() * TAU;
        ph2[s] = random() * TAU;
        /* Its own slope, so the set fans and crosses instead of reading as ruled lines — but only
           about half the spacing between neighbours. Past that the strands pile into each other in
           the middle and the drawing goes from quiet to crowded. */
        tilt[s] = (random() - 0.5) * (available / strandCount) * 1.1;
      }

      /*
       * Deal every point a strand and a position along it, over a shuffled order.
       *
       * The shuffle is the whole trick. Points are generated in column order, so handing out
       * positions along each strand in that order laid the leading brand's dots across the
       * left third of every filament: the drift came out blue on the left and grey on the right,
       * which is a ranking — the one thing this state is supposed to be unable to show. Dealt over
       * a permutation, each brand's colour is spread through the whole drawing and the unsorted
       * state is honestly unreadable. Stratifying the position rather than drawing it at random is
       * what keeps the filaments evenly beaded instead of clumped.
       */
      const order = new Int32Array(total);
      for (let i = 0; i < total; i += 1) order[i] = i;
      for (let i = total - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        const swap = order[i]!;
        order[i] = order[j]!;
        order[j] = swap;
      }

      const population = new Int32Array(strandCount);
      const slotOf = new Int32Array(total);
      for (let k = 0; k < total; k += 1) {
        const i = order[k]!;
        const s = Math.min(strandCount - 1, Math.floor(random() * strandCount));
        strandOf[i] = s;
        slotOf[i] = population[s]!;
        population[s]! += 1;
      }

      let index = 0;
      columns.forEach((column, columnIndex) => {
        const left = columnIndex * (columnWidth + gutter);

        for (let n = 0; n < column.count; n += 1) {
          const row = Math.floor(n / perRow);
          const slot = n % perRow;
          /*
           * Brick-laid, and jittered at half what it was.
           *
           * A square lattice of small dots is graph paper: the eye finds the vertical rules
           * immediately and the column stops being a crowd and becomes a grid someone drew.
           * Offsetting alternate rows by a quarter of a cell is how every halftone and every
           * packed material avoids that — it kills the vertical lines while keeping the horizontal
           * rows a count you can follow, and a quarter stays inside the column where a half would
           * hang the last mark of every other row over the gutter. The jitter then only has to
           * soften the lattice rather than hide it, so a mark that is a quarter of its own cell
           * stops wandering far enough to look like noise again.
           */
          const brick = (row % 2 === 0 ? -1 : 1) * colStep * 0.25;
          settledX[index] =
            left +
            slot * colStep +
            colStep / 2 +
            brick +
            (random() - 0.5) * colStep * 0.17;
          settledY[index] =
            floor -
            row * rowStep -
            rowStep / 2 +
            (random() - 0.5) * rowStep * 0.16;

          const s = strandOf[index]!;
          const u =
            (slotOf[index]! + 0.5 + (random() - 0.5) * 0.7) /
            Math.max(1, population[s]!);
          const x = x0[s]! + (x1[s]! - x0[s]!) * u;
          const bow =
            -available * 0.05 * Math.sin(Math.PI * (x / Math.max(1, width)));

          driftX[index] = x;
          driftY[index] =
            base[s]! +
            bow +
            tilt[s]! * (u - 0.5) +
            amp1[s]! * Math.sin(freq1[s]! * TAU * u + ph1[s]!) +
            amp2[s]! * Math.sin(freq2[s]! * TAU * u + ph2[s]!) +
            (random() - 0.5) * 3;
          // Varied weight, the way a drawn line varies. It converges to one radius once sorted,
          // because an even count needs an even dot.
          driftR[index] = 0.6 + random() * 1.2;
          phase[index] = random() * TAU;
          // Lower rows leave first, so the columns stack up from the floor rather than blinking on.
          delay[index] = Math.min(1, row / rowCount) * STAGGER;
          index += 1;
        }
      });

      // The plot box just moved, so the light that falls through it has to be re-struck.
      buildPaints();
    }

    function paint(progress: number, time: number) {
      context!.globalCompositeOperation = "source-over";
      context!.clearRect(0, 0, width, height);
      /*
       * Additive from here (§7.7), and the single most consequential line in the file.
       *
       * Under `source-over` the two-hundredth dot in a cell paints over the second and the cell is
       * exactly as bright as one dot. Under `lighter` every dot contributes its own light, so the
       * brightness of a patch of this figure IS the number of decisions in it — the encoding stops
       * being "how tall" alone and becomes "how tall and how concentrated". Nothing else was added
       * to the drawing to get that; it is the same 7,766 marks, composited honestly.
       */
      context!.globalCompositeOperation = blend;

      const t = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
      const span = 1 - STAGGER;
      /* The frame that gets held forever, and the only one that can afford the halo pass. */
      const resting = t >= 1;

      let base = 0;
      for (
        let columnIndex = 0;
        columnIndex < columns.length;
        columnIndex += 1
      ) {
        const column = columns[columnIndex]!;
        /* The drift is the whole population overlapping at once; at the settled opacity it would
           blow out to a white haze before a single column existed. It comes up to full as the
           points find their cells and stop sharing pixels. */
        const alpha =
          (column.mark ? ALPHA_LEADER : ALPHA_BRAND) *
          (DRIFT_FLOOR + (1 - DRIFT_FLOOR) * t);
        /* One batch per colour rather than one per column: the points of a column are laid out in
           order, so a segment is a contiguous slice of them and the bands stack from the floor.
           With the overlay off that is one batch, which is also the cheapest this loop has been. */
        const bands = bandsOf(column, platformOverlay);
        const paints = bandPaint[columnIndex] ?? [];

        let from = 0;
        for (let bandIndex = 0; bandIndex < bands.length; bandIndex += 1) {
          const band = bands[bandIndex]!;
          /* One pass over the points, building one path while the figure is moving and two once it
             has stopped — the halo is the same 7,766 positions solved a second time, and solving
             them is nearly free next to filling them. */
          const core = new Path2D();
          const glow = resting ? new Path2D() : null;

          for (let n = from; n < from + band.count; n += 1) {
            const i = base + n;
            const local = Math.min(1, Math.max(0, (t - delay[i]!) / span));
            const e = local >= 1 ? 1 : 1 - Math.pow(1 - local, 3);
            // The drift breathes while it is still a drift, and stops the moment it is a count.
            const breathe =
              e >= 1 ? 0 : Math.sin(time / 1600 + phase[i]!) * (1 - e) * 4;

            const x = driftX[i]! + (settledX[i]! - driftX[i]!) * e + breathe;
            const y =
              driftY[i]! + (settledY[i]! - driftY[i]!) * e + breathe * 0.5;
            /* A point still in flight carries its own halo as width instead of as a second disc,
               and the inflation is exactly zero at `e = 1` — so the mark that lands is already the
               mark the resting frame draws, and nothing jumps when the halo pass takes over. */
            const r =
              (driftR[i]! + (settledR - driftR[i]!) * e) *
              (1 + FLIGHT_BLOOM * (1 - e));

            core.moveTo(x + r, y);
            core.arc(x, y, r, 0, TAU);
            if (glow) {
              const g = r * GLOW_SCALE;
              glow.moveTo(x + g, y);
              glow.arc(x, y, g, 0, TAU);
            }
          }

          context!.fillStyle = paints[bandIndex] ?? rgb(INK_GRAPHIC);
          if (glow) {
            context!.globalAlpha = alpha * glowShare;
            context!.fill(glow);
          }
          context!.globalAlpha = alpha * CORE_SHARE;
          context!.fill(core);

          from += band.count;
        }
        base += column.count;
      }
      context!.globalAlpha = 1;
      context!.globalCompositeOperation = "source-over";
    }

    resolveInk();
    layout();
    // Hand over from the server-rendered columns. A DOM flag rather than React state: this
    // is a presentational handover, and a state flip here would re-render the subtree for nothing.
    host.dataset.ready = "true";

    /*
     * The theme can change under a canvas, and a canvas is the one thing on the page that will not
     * notice. Re-resolving on the attribute that carries the theme keeps the field on the same
     * token set as everything around it — and the repaint is only ever of a finished frame, so it
     * cannot collide with a sort in progress.
     */
    let themeWatcher: MutationObserver | null = null;

    /*
     * Data Saver is a stated preference for less, the same as reduced motion is. Both get the
     * resting state — which is not a degraded version of this figure, it is the one the figure is
     * arguing for.
     */
    const saveData =
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData === true;

    if (reduced || saveData) {
      paint(1, 0);
      const repaintStatic = () => {
        resolveInk();
        layout();
        paint(1, 0);
      };
      const onResizeStatic = () => repaintStatic();
      window.addEventListener("resize", onResizeStatic);
      themeWatcher = new MutationObserver(() => {
        resolveInk();
        paint(1, 0);
      });
      themeWatcher.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme", "class", "style"],
      });
      return () => {
        window.removeEventListener("resize", onResizeStatic);
        themeWatcher?.disconnect();
      };
    }

    paint(0, 0);

    let frame = 0;
    let started = 0;
    let done = false;

    const loop = (time: number) => {
      if (started === 0) started = time;
      const elapsed = time - started - HOLD_MS;
      const progress = Math.min(1, Math.max(0, elapsed / SETTLE_MS));
      paint(progress, time);
      if (progress >= 1) {
        done = true;
        return;
      }
      frame = requestAnimationFrame(loop);
    };

    // Wait for the figure to be on screen before spending the one gesture it gets. On the homepage
    // that is immediate; anywhere below the fold it is the moment the reader arrives. Nothing is
    // suspended once it is over: the loop returns rather than idling, so an off-screen field costs
    // no frames at all.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || started !== 0 || frame !== 0) return;
        frame = requestAnimationFrame(loop);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    observer.observe(host);

    themeWatcher = new MutationObserver(() => {
      resolveInk();
      if (done || started === 0) paint(done ? 1 : 0, 0);
    });
    themeWatcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layout();
        // A resize mid-sort would re-solve the geometry under the points; re-running the sort from
        // where it stands is worse than simply finishing it.
        if (done || started === 0) paint(done ? 1 : 0, 0);
      }, 120);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      themeWatcher?.disconnect();
      window.removeEventListener("resize", onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [columns, platformOverlay, reduced]);

  return (
    <div className={cn("flex flex-col", className)}>
      {/* `grid-rows-[minmax(0,1fr)_auto]` rather than a flex column, and the reason is the
          fallback: once the canvas has laid out the server-rendered bars are `hidden`, and a flex
          column with nothing but the axis left in it puts the axis at the top of the box with the
          chart drawn under its own labels. An explicit plot row holds the space open whether
          anything is in it or not.

          **420px** (§P4), stated as a flex basis rather than a height. A height here and a height
          on the wrapper are two claims about the same box and the CSS cascade picks the winner by
          source order, which is not a decision anyone made; a basis composes instead — on its own
          the plot is 420px tall, and inside a wrapper that has been given a fixed height it takes
          what that wrapper has left after the line above it. Shorter on a phone, where 420px of a
          844px screen is the whole first impression. */}
      <div
        className="group relative grid min-h-0 w-full shrink grow basis-[420px] grid-rows-[minmax(0,1fr)_auto] max-[34rem]:basis-[300px]"
        ref={hostRef}
      >
        {/* Plain columns, server-rendered, replaced by the canvas as soon as it has laid out.
            `--field-gap` is the solved gutter the canvas publishes back in px; 5.19% is the same
            solution for six columns, so the pre-script frame is already in the right place.

            They step down the ramp too, in opacity rather than in a second set of hex values: the
            frame before hydration is then already making the figure's claim — the leader in the
            accent, everyone else quieter in order — instead of six identical greys that rearrange
            themselves the moment the canvas arrives. */}
        <div
          className="row-start-1 grid min-h-0 grid-flow-col auto-cols-fr items-end gap-[var(--field-gap,5.19%)] pt-4 pb-2 group-data-[ready=true]:hidden"
          aria-hidden="true"
        >
          {columns.map((column, index) => (
            <span
              key={column.id}
              data-mark={column.mark ? "true" : undefined}
              className="block h-(--h) bg-graphic opacity-(--o) data-[mark=true]:bg-accent"
              style={
                {
                  "--h": `${(column.count / tallest) * 100}%`,
                  "--o": column.mark
                    ? 0.62
                    : fallbackStep(index, columns.length),
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={`${total.toLocaleString("en-US")} decisions, one dot each, sorted into a column per brand: ${columns
            .map(
              (column) =>
                `${column.label} ${column.count.toLocaleString("en-US")}`,
            )
            .join(", ")}.`}
        />
        {/*
          The axis, which is what makes the columns a measurement rather than a texture.

          A 1px `--rule` under the plot and two mono ticks per column — the brand, then the count it
          is made of. Set as a readout rather than as a label in the text face: these are the tick
          marks of the one figure on the page that is drawn from raw decisions, and a tick mark that
          is styled like a caption invites you to read it instead of the chart.
        */}
        <div
          className="row-start-2 grid grid-flow-col auto-cols-fr gap-[var(--field-gap,5.19%)] border-t border-rule pt-3"
          aria-hidden="true"
          ref={axisRef}
        >
          {columns.map((column) => (
            <span
              key={column.id}
              data-mark={column.mark ? "true" : undefined}
              className="flex min-w-0 flex-col items-center gap-[0.15em]"
            >
              <span
                className={clsx(
                  "readout max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-rd-xs",
                  column.mark ? "text-fg" : "text-fg-caption",
                )}
              >
                {column.label}
              </span>
              <span
                className={clsx(
                  "readout text-rd tabular-nums",
                  column.mark ? "text-accent" : "text-fg-caption",
                )}
              >
                {column.count.toLocaleString("en-US")}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
