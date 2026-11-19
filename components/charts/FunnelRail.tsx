import { pct } from "@/lib/format";
import type { FunnelStage } from "@/lib/metrics";
import { BAR_H_FIGURE, BulletAxis, BulletTrack, BulletValue, axisMax, bulletScale } from "./BulletTrack";
import { NoDataTrack } from "./HatchDefs";
import { Plot } from "./Plot";

/**
 * Named → Shortlisted → Picked → **Bought** for one brand (docs/DESIGN-SYSTEM.md §7.4, §8.2).
 *
 * THE CONTRACT, and the reason this component exists: *Bought* is `value: null`, and it renders as
 * a FULL-WIDTH HATCHED bar labelled `NOT MEASURED — WE DO NOT SEE PURCHASES`. Never as a zero,
 * never as a short bar, never omitted. A zero is a measurement — "we looked and it never
 * happened". A null is the absence of one, and every competitor in this category draws it as a
 * number. §8.2: that hatched bar is the most important object on the homepage and it is the only
 * thing in this system that is bigger than it needs to be.
 *
 * The axis runs past the longest measured bar (`axisMax`) for that reason alone: the hatch has to
 * be the longest object in the figure, not tie with *Named*.
 *
 * The figure carries the category argument on its own — a brand named in four answers out of five
 * can still win fewer than one decision in five, and nobody here can see what was bought.
 *
 * A Server Component. visx supplies the scale; the marks, the words and the accessible reading are
 * ours (§7.1).
 */

type Size = {
  /** Authored width. `<Plot>` caps the svg at 1:1, so this is the width it is drawn AT. */
  w: number;
  left: number;
  gap: number;
  label: number;
  value: number;
  hatch: number;
};

/* Half of a 1,200px page grid, and the right-hand column of the homepage's §04. */
const WIDE: Size = { w: 560, left: 92, gap: 16, label: 11.5, value: 11, hatch: 9.5 };
/* A phone column, where the wide sheet would otherwise be scaled to 0.56 and set the one figure
   that carries the argument in 6px type. §7.2's own remedy: author a second width. The pair is a
   CONTAINER query, not a viewport one — what matters is the column this figure was given, which
   on a tablet in the two-column brand layout is narrow at a wide viewport. */
const NARROW: Size = { w: 344, left: 74, gap: 12, label: 10, value: 10, hatch: 8 };

const RIGHT = 10;
const TOP = 6;
const BOTTOM = 26;

export function FunnelRail({ stages, brandName }: { stages: FunnelStage[]; brandName: string }) {
  if (stages.length === 0) {
    return (
      <Plot
        title={`${brandName}: named, shortlisted, picked`}
        width={WIDE.w}
        height={BAR_H_FIGURE + 8}
        margin={{ top: 4, right: RIGHT, bottom: 4, left: WIDE.left }}
      >
        <NoDataTrack width={WIDE.w - WIDE.left - RIGHT} height={BAR_H_FIGURE} />
      </Plot>
    );
  }

  /* Both sheets are in the DOM and exactly one is displayed. `display: none` takes the other out
     of the accessibility tree too, so the title and the read-out values are announced once. */
  return (
    <div className="@container">
      <div className="@min-[30rem]:hidden">
        <FunnelSheet stages={stages} brandName={brandName} size={NARROW} />
      </div>
      <div className="hidden @min-[30rem]:block">
        <FunnelSheet stages={stages} brandName={brandName} size={WIDE} />
      </div>
    </div>
  );
}

function FunnelSheet({
  stages,
  brandName,
  size,
}: {
  stages: FunnelStage[];
  brandName: string;
  size: Size;
}) {
  const innerWidth = size.w - size.left - RIGHT;
  const measured = stages.filter((stage) => stage.value !== null).map((stage) => stage.value!);
  const max = axisMax(Math.max(...measured, 0.0001));
  const scale = bulletScale(max, innerWidth);
  const innerHeight = stages.length * BAR_H_FIGURE + (stages.length - 1) * size.gap;

  /* The numbers, read out. Without this a screen reader is handed "graphic" and the one figure
     that carries the argument disappears (§7.1). */
  const desc = stages
    .map((stage) =>
      stage.value === null
        ? `${stage.label}: not measured. ${stage.note}.`
        : `${stage.label}: ${pct(stage.value)}. ${stage.note}.`,
    )
    .join(" ");

  return (
    <Plot
      title={`${brandName}: named in an answer, shortlisted, picked, and bought`}
      desc={desc}
      width={size.w}
      height={innerHeight + TOP + BOTTOM}
      margin={{ top: TOP, right: RIGHT, bottom: BOTTOM, left: size.left }}
    >
      {(frame) => (
        <>
          {stages.map((stage, index) => {
            const y = index * (BAR_H_FIGURE + size.gap);
            const centre = y + BAR_H_FIGURE / 2;
            const isChoice = stage.id === "chosen";
            return (
              <g key={stage.id} data-stage={stage.id}>
                <text
                  x={-10}
                  y={centre}
                  fontSize={size.label}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fill="var(--fg)"
                >
                  {stage.label}
                </text>
                <BulletTrack
                  scale={scale}
                  trackWidth={frame.innerWidth}
                  value={stage.value}
                  y={y}
                  height={BAR_H_FIGURE}
                  /* The accent marks the stage this product actually measures — the decision.
                     Named and Shortlisted are the run-up to it, not the claim. */
                  tone={isChoice ? "accent" : "neutral"}
                  label={stage.id}
                  unmeasuredLabel="NOT MEASURED — WE DO NOT SEE PURCHASES"
                  unmeasuredFontSize={size.hatch}
                />
                {stage.value !== null && (
                  <BulletValue
                    x={Math.min(scale(stage.value), frame.innerWidth)}
                    y={centre}
                    innerWidth={frame.innerWidth}
                    tone={isChoice ? "accent" : "neutral"}
                    fontSize={size.value}
                  >
                    {pct(stage.value)}
                  </BulletValue>
                )}
              </g>
            );
          })}
          <BulletAxis
            frame={frame}
            scale={scale}
            ticks={[0, max / 2, max]}
            format={(value) => pct(value, 0)}
          />
        </>
      )}
    </Plot>
  );
}
