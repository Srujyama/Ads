/**
 * ONE SWITCH FOR "IS THIS A PUBLISHED BENCHMARK, OR A DEMONSTRATION?"
 *
 * The site ranks Brooks above Nike above Hoka while every release gate reads HOLD, and
 * `/independence` promises we will never print a ranking before the gates. Both of those were
 * true at once, which is the kind of contradiction a reader is right to generalise from — and the
 * reason this flag is one constant rather than a judgement made separately on each surface.
 *
 * While it is `false`:
 *   · ordinal ranks (01, 02, 03) are not drawn — the table shows shares and intervals, which are
 *     estimates with stated uncertainty, rather than an order we have not earned the right to state
 *   · a generated headline does not NAME the brand that moved; it states that a move cleared the
 *     threshold
 *   · the modelled commerce stages read CALIBRATION FORTHCOMING rather than a session count
 *   · the standings carry their own demonstration notice, because the top banner scrolls away and
 *     a screenshot of the table would not
 *
 * Flipping it to `true` is the launch. That is deliberate: the moment should be an institutional
 * event with a methodology version attached, not the quiet deletion of a disclaimer.
 */
export const PUBLICATION_GATES_PASSED = false;

/** What the rankings are, in the reader's words, while the gates hold. */
export const DEMO_STANDINGS_NOTICE =
  "Demonstration data — not a published CHOSEN index. The rankings below are synthetic and do not represent actual brand performance.";
