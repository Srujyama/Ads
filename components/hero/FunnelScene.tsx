export type Stage = {
  id: string;
  label: string;
  note: string;
  /** 0–1. Null where the stage is real but unmeasured. */
  value: number | null;
};

/**
 * Being named in an answer, making the shortlist and actually getting picked are three different
 * things, and the distance between them is the entire reason this product exists.
 *
 * ### Why this is no longer a scene
 *
 * It used to be three and a bit viewports of pinned scroll, with each bar growing into place as the
 * reader pushed past it. Four rows of data do not earn three hundred and forty vertical percent of
 * a screen, and the page already spends its one authored moment on the hero field. Two set-pieces
 * competing on one page is the "scattered effects" failure the craft floor names, and a page that
 * takes the scrollbar away from you to reveal four numbers is the other one.
 *
 * What was doing the work was never the pin. It was the shape: four bars on one scale, at a size
 * where the collapse from "mentioned" to "picked" is visible before you have read a single label.
 * That shape survives here at full width, present on arrival, readable in a glance, and it now
 * states the drop between consecutive stages outright rather than asking the reader to estimate it
 * from two bar lengths. It costs the page about three viewports and no information.
 */
export function FunnelScene({
  stages,
  caption,
}: {
  stages: Stage[];
  /* Accepted so call sites need not change. The figure does not print the brand above itself —
     that line was an eyebrow, and the stages name the brand in their own copy. */
  brandName?: string;
  caption: string;
}) {
  return (
    <figure className="scene">
      <div className="scene__stack">
        {stages.map((stage, index) => {
          const previous = index > 0 ? stages[index - 1]! : null;
          const drop =
            previous && previous.value !== null && stage.value !== null
              ? previous.value - stage.value
              : null;

          return (
            <div key={stage.id} className="scene__group">
              {drop !== null && (
                <p className="scene__drop" aria-label={`Down ${(drop * 100).toFixed(1)} points`}>
                  <span aria-hidden="true">−{(drop * 100).toFixed(1)} points</span>
                </p>
              )}
              <div
                className="scene__row"
                data-mark={stage.id === "chosen" || undefined}
                data-unmeasured={stage.value === null ? "true" : undefined}
              >
                {/* The unmeasured stage draws nothing. It used to draw a hatched bar at full
                    width, which sat directly under a 17.3% one and read as the largest reading in
                    the figure — the exact opposite of "we have no reading here". An empty track
                    under a row that says so is the honest picture. */}
                {stage.value !== null && (
                  <div
                    className="scene__bar"
                    style={{ "--v": `${stage.value * 100}%` } as React.CSSProperties}
                    aria-hidden="true"
                  />
                )}
                <div className="scene__label">
                  <span className="scene__name">{stage.label}</span>
                  <span className="scene__note">{stage.note}</span>
                </div>
                <div className="scene__value">
                  {stage.value === null ? "Not measured" : `${(stage.value * 100).toFixed(1)}%`}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <figcaption className="chart__caption">
        <b>{caption}</b>
      </figcaption>
    </figure>
  );
}
