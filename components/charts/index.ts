/* The chart system (docs/DESIGN-SYSTEM.md §7). `Figure` + `Plot` + `HatchDefs` are the foundation;
   the twelve charts below are being migrated onto them chart by chart (§7.4).

   NOTE ON THIS BARREL, measured: `Figure`/`Plot`/`HatchDefs` add ZERO client JS, but importing
   them THROUGH this file drags the whole module graph onto the page, and `RankedBars` imports
   `next/link` — a client component worth ~39 KB of chunks on a route that renders none of it.
   A route that only needs the foundation should deep-import:

     import { Figure } from "@/components/charts/Figure";
     import { Plot, ValueAxis, Reference } from "@/components/charts/Plot";

   (baseline route 4,443,010 B of dev chunks; via deep imports 4,443,010 B; via this barrel
   4,482,302 B.) */
export { Figure, FigureNumberingStyle, type Caption } from "./Figure";
export {
  Plot,
  plotFrame,
  ValueAxis,
  Reference,
  TickLabel,
  DataDot,
  CIBand,
  ChartLayerStyle,
  type PlotFrame,
  type PlotMargin,
  type PlotProps,
} from "./Plot";
export {
  HatchDefs,
  Unmeasured,
  NoDataTrack,
  hatch,
  HATCH_UNMEASURED,
  HATCH_INVALID,
  type HatchKind,
} from "./HatchDefs";

export { ChartFrame, type ChartCaption } from "./ChartFrame";
/* `ShareBar` is `RankedBars` under its old name, kept as an alias while the twenty-three
   call sites are migrated route by route. Delete the alias, not the export, when they are. */
export { RankedBars, RankedBars as ShareBar, type ShareRow } from "./RankedBars";
export { Sparkline } from "./Sparkline";
export { IntervalSeries, type SeriesDatum } from "./IntervalSeries";
export { FunnelRail } from "./FunnelRail";
export { PlatformSplit } from "./PlatformSplit";
export { SubstitutionMatrix } from "./SubstitutionMatrix";
export { IntentGrid } from "./IntentGrid";
export { ReasonProfile } from "./ReasonProfile";
export { StabilityDist, type StabilityBucket } from "./StabilityDist";
