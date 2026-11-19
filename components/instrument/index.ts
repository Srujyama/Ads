/**
 * `components/instrument/` — the direction-specific set (docs/DESIGN-SYSTEM.md §6.2).
 *
 * The set that makes CONFIDENCE the primary visual variable: a value never appears
 * without its interval, a quantity the instrument cannot see is hatched and labelled rather than
 * drawn as zero, and the accent hue means exactly one family of things — chosen, called,
 * separable, measured, live.
 *
 * Two of them are client components, and they are the only two: `Numeral` (the single
 * `@number-flow/react` call site) and `DensityToggle` (which writes one attribute). Everything
 * that renders a digit at rest is a Server Component.
 */
export { Readout, type ReadoutTone } from "./Readout";
export { Measure, type MeasureProps, type MeasureTone } from "./Measure";
export { MeasureRow } from "./MeasureRow";
export { TieBracket } from "./TieBracket";
export { FloorGauge } from "./FloorGauge";
export { GateList, type Gate } from "./GateList";
export { RankGutter } from "./RankGutter";
export {
  ExampleDataStamp,
  EXAMPLE_DATA_LINE,
  EXAMPLE_DATA_MARK,
  EXAMPLE_DATA_SENTENCE,
} from "./ExampleDataStamp";
export { Numeral, type NumeralFormat } from "./Numeral";
export { PlatformDot } from "./PlatformDot";
export { PlatformLegend } from "./PlatformLegend";
export { BasisBadge, type Basis } from "./BasisBadge";
export { FigureRegister, type FigureRegisterEntry } from "./FigureRegister";
export { DensityToggle } from "./DensityToggle";

/*
 * TWO COMPONENTS WERE EXPORTED HERE AND ARE DELETED (POLISH §P1.1, §P1.4).
 *
 * The 28px edition strip under the masthead — `PILOT 0.4 · RUN-2026-09-18-A · SEP 18, 2026 ·
 * RUNNING SHOES, UNITED STATES · EXAMPLE DATA` — and the 26px status line fixed to the bottom of
 * every public route — `N_EFF 821 · STABILITY 72.8% · GATES: HOLD · AS OF SEP 18, 2026`. Both
 * printed LABELS ABOUT the run rather than the run's own figures, which is the whole distinction
 * §P1 draws: the four gauges are already set in display type in the hero readout on `/`, and the
 * method version, the run id and the run date are on `/methodology`, in the footer colophon and in
 * the API envelope. The owner asked three times for the first one to go.
 *
 * Files deleted, not hidden. If a route needs the edition on screen again, it states it once, as a
 * figure — it does not get a strip back.
 */
