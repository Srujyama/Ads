/**
 * DEMO ENVIRONMENT — the one disclosure that has to survive a screenshot.
 *
 * The site names real brands (Nike, Brooks, Hoka, On, ASICS, Adidas) against modelled numbers.
 * A footer line saying `EXAMPLE DATA` is the correct disclosure for a reader who reaches the
 * footer and no disclosure at all for the far more likely reader: someone who screenshots
 * `Nike −2.8` or `Brooks #1` and sends it on. For a company whose entire brand is measurement
 * integrity, a real-looking claim that is not a real claim is the wrong first impression, and it
 * is wrong in exactly the way that is hardest to take back.
 *
 * So it sits above the masthead, in flow rather than sticky — it is a statement about the whole
 * document, not a control that follows you, and a sticky bar would spend 32px of every viewport
 * on it forever. It scrolls away; a screenshot of the top of any page carries it.
 *
 * It is `--flag`, not `--accent`: the accent means *chosen / called / separable / measured* and
 * nothing else on this site, and this is not a measurement. It is a warning about one.
 *
 * DELETE THIS COMPONENT WHEN THE FIRST REAL STUDY SHIPS. That deletion is the launch.
 */
export function DemoBanner() {
  return (
    <div
      role="note"
      className="border-b border-flag/25 bg-flag/8 text-fg"
    >
      <div className="mx-auto flex w-full max-w-(--container-wide) flex-wrap items-baseline gap-x-2 gap-y-0.5 px-5 py-1.5">
        <span className="readout text-rd-sm text-flag">Demo environment — synthetic data</span>
        <span className="text-sm text-fg-secondary">
          These results do not represent actual brand performance.
        </span>
      </div>
    </div>
  );
}
