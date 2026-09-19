"use client";

import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import { useRef } from "react";

export type Stage = {
  id: string;
  label: string;
  note: string;
  /** 0–1. Null where the stage is real but unmeasured. */
  value: number | null;
};

/**
 * The argument, told as a scene you scroll through.
 *
 * Being named in an answer, making the shortlist and actually getting picked are three different
 * things, and the distance between them is the entire reason this product exists. Written as three
 * bullet points that is a claim. Pinned, with the bar physically shrinking under the reader's own
 * scroll, it is something they watch happen.
 *
 * The section is three viewports tall and the content is pinned inside it, so scroll progress maps
 * onto stage progress. Under `prefers-reduced-motion` the pin is dropped and all three stages are
 * simply listed — the same information, no hijacked scroll.
 */
export function FunnelScene({
  stages,
  brandName,
  caption,
}: {
  stages: Stage[];
  brandName: string;
  caption: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });

  if (reduced) {
    return (
      <div className="funnel">
        {stages.map((stage) => (
          <div className="funnel__step" key={stage.id} data-mark={stage.id === "chosen" || undefined}>
            <div
              className="funnel__bar"
              style={{ "--v": `${(stage.value ?? 1) * 100}%` } as React.CSSProperties}
              aria-hidden="true"
            />
            <div className="funnel__text">
              <span className="funnel__label">{stage.label}</span>
              <span className="funnel__note">{stage.note}</span>
            </div>
            <div className="funnel__value">
              {stage.value === null ? "Not measured" : `${(stage.value * 100).toFixed(1)}%`}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="scene" ref={ref} style={{ blockSize: `${stages.length * 85}svh` }}>
      <div className="scene__pin">
        <p className="kicker kicker--mark">{brandName}, stage by stage</p>
        <div className="scene__stack">
          {stages.map((stage, index) => (
            <SceneStage
              key={stage.id}
              stage={stage}
              index={index}
              total={stages.length}
              progress={scrollYProgress}
            />
          ))}
        </div>
        <p className="chart__caption">
          <b>{caption}</b>
        </p>
      </div>
    </div>
  );
}

function SceneStage({
  stage,
  index,
  total,
  progress,
}: {
  stage: Stage;
  index: number;
  total: number;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
}) {
  // Each stage owns a slice of the scroll and resolves inside it, so they arrive in reading order
  // rather than all at once.
  const start = index / total;
  const end = Math.min(1, (index + 0.85) / total);

  const width = useTransform(progress, [start, end], ["0%", `${(stage.value ?? 1) * 100}%`]);
  const opacity = useTransform(progress, [start, start + 0.04], [0.25, 1]);
  const y = useTransform(progress, [start, end], [26, 0]);

  const measured = stage.value !== null;

  /* The final bar width, as a custom property rather than an inline width, so the noscript rule
     can apply it without fighting the inline width motion writes each frame. Motion's own style
     type does not model custom properties, hence the cast at the boundary. */
  const settled = { "--v": `${(stage.value ?? 1) * 100}%` } as React.CSSProperties;

  return (
    <motion.div
      className="scene__row m-anim"
      style={{ opacity, y, ...settled }}
      data-mark={stage.id === "chosen" || undefined}
      data-unmeasured={measured ? undefined : "true"}
    >
      <motion.div className="scene__bar" style={{ width }} aria-hidden="true" />
      <div className="scene__label">
        <span className="scene__name">{stage.label}</span>
        <span className="scene__note">{stage.note}</span>
      </div>
      <div className="scene__value">
        {measured ? `${(stage.value! * 100).toFixed(1)}%` : "Not measured"}
      </div>
    </motion.div>
  );
}
