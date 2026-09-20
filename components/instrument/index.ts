/**
 * `components/instrument/` — the direction-specific set (DESIGN-SYSTEM.md §6.2).
 *
 * Seventeen components that make CONFIDENCE the primary visual variable: a value never appears
 * without its interval, a quantity the instrument cannot see is hatched and labelled rather than
 * drawn as zero, and the accent hue means exactly one family of things — chosen, called,
 * separable, measured, live.
 *
 * Two of the seventeen are client components, and they are the only two: `Numeral` (the single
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
export { ProvenanceBlock } from "./ProvenanceBlock";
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
export { Dateline } from "./Dateline";
export { ReadoutRail } from "./ReadoutRail";
