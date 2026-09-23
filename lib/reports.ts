/**
 * Report editions, derived from the benchmark's own weekly history.
 *
 * The recurring artifact is the thing a journalist cites and a CMO forwards, so it has exactly one
 * job that the rest of the site does not: it has to be quotable six months after it was published.
 * That forces two rules on this module.
 *
 * 1. **Nothing here is authored.** Every figure, every headline and every limitation string is
 *    computed from `getBenchmark()` and `getExperiments()`. A hand-typed number in a document that
 *    is meant to be cited is not a shortcut, it is a fabrication with a citation attached.
 *
 * 2. **A prior edition is a reconstruction, and says so.** `lib/metrics/history.ts` generates the
 *    twelve weekly points *backwards* from the current run so the series terminates exactly on the
 *    published figure. Only the final week corresponds to a capture. Presenting the earlier weeks as
 *    independently captured past runs would be the single most damaging thing this site could do to
 *    itself, so `basis` is a first-class field on every edition and every page renders it.
 */

import type { Brand } from "./corpus/types";
import { pct, pts, signedPts } from "./format";
import {
  detectableChange,
  getBenchmark,
  getExperiments,
  isSeparable,
  overlaps,
  type Effect,
  type Experiment,
  type Interval,
  type SeriesPoint,
} from "./metrics";
import { PUBLICATION_GATES_PASSED } from "./publication";

/**
 * Weeks between an edition and the cycle it is measured against.
 *
 * Four, to match `delta30d` in lib/metrics/history.ts. The whole site reports one change window; an
 * edition that quietly used a different one would not reconcile with /movers or a brand record.
 */
export const COMPARISON_WEEKS = 4;

const DAY_MS = 86_400_000;

/** Where a published number came from. Rendered on the page, not just tracked here. */
export type ReadingBasis =
  /** Counted in this cycle's capture. */
  | "measured"
  /** Implied by this cycle's interval width rather than counted. */
  | "implied"
  /** A property of the capture that the reconstruction does not vary; the current run's value. */
  | "carried";

export type ReportStanding = {
  brand: Brand;
  rank: number;
  share: number;
  interval: Interval;
  /** False when this rank's interval overlaps the next rank's: the pair is not separable at 95%. */
  separableFromNext: boolean;
  priorRank: number;
  /** Positive means the brand moved up the table over the comparison window. */
  rankChange: number;
};

export type ReportTie = {
  upper: Brand;
  lower: Brand;
  /** Point gap between the two, which is the number a careless reader would quote. */
  gap: number;
  /** Width of the shared region of the two intervals. */
  overlap: number;
};

export type ReportMove = {
  brand: Brand;
  share: number;
  interval: Interval;
  priorShare: number;
  delta: number;
  /** The smallest change this brand's panel could have called at 95%, in share points. */
  detectable: number;
  called: boolean;
};

export type InstrumentReading = {
  key: string;
  label: string;
  value: number;
  format: "rate" | "count";
  /** Present only where lib/metrics computes one. A typed interval would be a bug. */
  interval: Interval | null;
  basis: ReadingBasis;
  note: string;
};

export type ReportFinding = {
  kind: "lead-change" | "contested-lead" | "called-move" | "no-separable-leader" | "nothing-called";
  headline: string;
  standfirst: string;
  support: string[];
};

export type ReportCounterfactual = {
  experiment: Experiment;
  /** Why this intervention is the one this edition reports, stated as a selection rule. */
  selection: string;
  /** The effect on this edition's leading brand, when the experiment measured one. */
  leaderEffect: Effect | null;
  /** Effects whose paired interval excludes zero, largest first. */
  significant: Effect[];
  /** Total absolute significant movement, the quantity the selection rule maximises. */
  movement: number;
  basis: ReadingBasis;
};

export type Report = {
  /** Slug, e.g. "2026-w38". */
  period: string;
  /** "Week 38, 2026" */
  label: string;
  /** "12–18 September 2026" */
  dates: string;
  title: string;
  weekIndex: number;
  windowStart: string;
  cycleEnd: string;
  publishedOn: string;
  isCurrent: boolean;
  /** Captured only for the live cycle. Every earlier edition is a reconstruction. */
  basis: "captured" | "reconstructed";
  methodVersion: string;
  comparison: {
    weekIndex: number;
    cycleEnd: string;
    label: string;
    dates: string;
    methodVersion: string;
    /** True when a method change falls inside the window, so the comparison is not like-for-like. */
    spansMethodChange: boolean;
    changeOn: string | null;
    /** The comparison cycle is always a reconstructed point, including for the current edition. */
    basis: "captured" | "reconstructed";
  };
  finding: ReportFinding;
  standings: ReportStanding[];
  ties: ReportTie[];
  called: ReportMove[];
  watched: ReportMove[];
  detectionFloor: { lo: number; hi: number };
  instrument: InstrumentReading[];
  counterfactual: ReportCounterfactual;
  methodNote: string[];
  limitations: string[];
  effectiveN: number;
};

/* -------------------------------------------------------------------------- */
/* Dates                                                                       */
/* -------------------------------------------------------------------------- */

function parse(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function shift(iso: string, days: number): string {
  return new Date(parse(iso).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

function longDate(iso: string): string {
  return parse(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "12–18 September 2026", collapsing the repeated month and year. */
function dateRange(startIso: string, endIso: string): string {
  const start = parse(startIso);
  const end = parse(endIso);
  const sameMonth =
    start.getUTCMonth() === end.getUTCMonth() && start.getUTCFullYear() === end.getUTCFullYear();
  if (sameMonth) return `${start.getUTCDate()}–${longDate(endIso)}`;
  const head = start.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return `${head} – ${longDate(endIso)}`;
}

/** ISO-8601 week, so an edition has a publication identifier rather than a date string. */
function isoWeek(iso: string): { year: number; week: number } {
  const date = parse(iso);
  const offset = (date.getUTCDay() + 6) % 7;
  const thursday = new Date(date.getTime() + (3 - offset) * DAY_MS);
  const january4 = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
  const firstOffset = (january4.getUTCDay() + 6) % 7;
  const firstThursday = new Date(january4.getTime() + (3 - firstOffset) * DAY_MS);
  return {
    year: thursday.getUTCFullYear(),
    week: 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * DAY_MS)),
  };
}

/* -------------------------------------------------------------------------- */
/* Derivation helpers                                                          */
/* -------------------------------------------------------------------------- */

type WeekRow = { brand: Brand; point: SeriesPoint };

/** Every brand's point for one week, ordered by share. The ranking at that moment. */
function rowsAt(week: number): WeekRow[] {
  return getBenchmark()
    .brands.map((record) => ({ brand: record.brand, point: record.history[week]! }))
    .sort((a, b) => b.point.value - a.point.value);
}

/**
 * How much wider this cycle's intervals are than the current cycle's.
 *
 * The history series widens earlier intervals because earlier runs carried smaller samples. That
 * widening is the only per-cycle quantity the reconstruction actually varies, so inverting it is the
 * only honest way to state a prior cycle's sample size — and it is stated as *implied*, never as a
 * count. Averaged across brands so one degenerate interval cannot set the figure.
 */
function intervalWidening(week: number): number {
  const ratios: number[] = [];
  for (const record of getBenchmark().brands) {
    const now = record.history[record.history.length - 1]!.interval.halfWidth;
    const then = record.history[week]!.interval.halfWidth;
    if (now > 0) ratios.push(then / now);
  }
  if (ratios.length === 0) return 1;
  return ratios.reduce((sum, value) => sum + value, 0) / ratios.length;
}

function instrumentAt(week: number, isCurrent: boolean, effectiveN: number): InstrumentReading[] {
  const { meta, overall } = getBenchmark();
  const captureBasis: ReadingBasis = isCurrent ? "measured" : "carried";
  /*
   * Only the reconstructed cycles need a note about where the reading came from. On the measured
   * cycle it said "counted over N evaluations in run X" on every row — the run id five times under
   * one table, on a page whose masthead and footer each carry it once already.
   */
  const captureNote = isCurrent
    ? ""
    : "A property of a capture. The reconstruction does not vary it by cycle, so this row carries the measured cycle's reading rather than re-deriving it.";
  const withCapture = (base: string) => (captureNote ? `${base} ${captureNote}` : base);

  return [
    {
      key: "no-decision",
      label: "Gave no answer",
      value: overall.noDecisionRate,
      format: "rate",
      interval: overall.noDecisionInterval,
      basis: captureBasis,
      note: withCapture("Share of the tests we ran where the assistant would not pick one product."),
    },
    {
      key: "invalid",
      label: "Bad picks",
      value: overall.invalidRate,
      format: "rate",
      interval: overall.invalidInterval,
      basis: captureBasis,
      note: withCapture(
        "Share of clear picks that broke a budget, width, running-surface or availability requirement the shopper stated. Counted against the instrument, never as a win.",
      ),
    },
    {
      key: "stability",
      label: "Consistency",
      value: overall.stability,
      format: "rate",
      interval: null,
      basis: captureBasis,
      note: `How often the modal winner repeats across ${overall.stabilityCells.toLocaleString("en-US")} repeated cells.`,
    },
    {
      key: "provider-failure",
      label: "Failed run rate",
      value: overall.providerFailureRate,
      format: "rate",
      interval: null,
      basis: captureBasis,
      note: `Tests lost to the assistant itself rather than to a decision it made. Left out of every total and reported on their own, so a bad capture night cannot be mistaken for an assistant refusing to answer.`,
    },
    {
      key: "effective-n",
      label: "Sample size",
      value: effectiveN,
      format: "count",
      interval: null,
      basis: isCurrent ? "measured" : "implied",
      note: isCurrent
        ? `Independent information behind the headline once repeated runs of one shopping scenario are accounted for. Far below the raw ${meta.evaluationCount.toLocaleString("en-US")} evaluations, and deliberately so.`
        : `Implied by this cycle's interval width under the standard 1/√n relation, not counted. It is the sample this cycle's intervals imply, not a tally of evaluations.`,
    },
  ];
}

/**
 * The counterfactual this edition reports.
 *
 * Selected by rule rather than by preference: the intervention with the largest significant effect
 * on the brand that led *this* edition. Because the leading brand changes between cycles, so does
 * the finding — without anyone choosing which result to feature, which is the failure mode that
 * would make the section marketing.
 */
function deriveCounterfactual(leader: Brand, isCurrent: boolean): ReportCounterfactual {
  const experiments = getExperiments();

  const scored = experiments.map((experiment) => {
    const significant = experiment.effects.filter((effect) => effect.significant);
    const leaderEffect = experiment.effects.find((effect) => effect.brand.id === leader.id) ?? null;
    return {
      experiment,
      significant,
      leaderEffect,
      movement: significant.reduce((sum, effect) => sum + Math.abs(effect.delta), 0),
      leaderMagnitude:
        leaderEffect && leaderEffect.significant ? Math.abs(leaderEffect.delta) : 0,
    };
  });

  const byLeader = scored
    .filter((entry) => entry.leaderMagnitude > 0)
    .sort((a, b) => b.leaderMagnitude - a.leaderMagnitude)[0];
  const byMovement = scored.slice().sort((a, b) => b.movement - a.movement)[0]!;
  const chosen = byLeader ?? byMovement;

  const selection = byLeader
    ? `Selected by rule: of the ${experiments.length} changes we decided on before looking, this is the one with the largest real effect on ${leader.name}, the brand leading this edition.`
    : `Selected by rule: no intervention moved ${leader.name} significantly this cycle, so this edition reports the intervention that moved the table most overall.`;

  return {
    experiment: chosen.experiment,
    selection,
    leaderEffect: chosen.leaderEffect,
    significant: chosen.significant,
    movement: chosen.movement,
    basis: isCurrent ? "measured" : "carried",
  };
}

function deriveFinding(
  standings: ReportStanding[],
  ties: ReportTie[],
  moves: ReportMove[],
  called: ReportMove[],
  watched: ReportMove[],
  floor: { lo: number; hi: number },
): ReportFinding {
  const leader = standings[0]!;
  const runnerUp = standings[1];
  const displaced = standings.find((standing) => standing.priorRank === 1);
  const leaderMove = moves.find((move) => move.brand.id === leader.brand.id)!;
  const leadChange = leader.priorRank !== 1 && displaced !== undefined;

  const tieLine =
    ties.length === 0
      ? `No two brands in this edition's table are too close to call.`
      : `${ties.length} adjacent ${ties.length === 1 ? "pair" : "pairs"} in the table ${ties.length === 1 ? "is" : "are"} too close to call, and ${ties.length === 1 ? "is" : "are"} published that way.`;

  const leaderLine = `${leader.brand.name} ends the week on ${pct(leader.share)}, ±${pts(leaderMove.interval ? (leaderMove.interval.hi - leaderMove.interval.lo) / 2 : 0)} points. It moved ${signedPts(leaderMove.delta)} points over four weeks, and we would need ±${pts(leaderMove.detectable, 2)} to call that a real change.`;

  if (leadChange && leader.separableFromNext && displaced) {
    return {
      kind: "lead-change",
      headline: `${leader.brand.name} takes the top of the index from ${displaced.brand.name}`,
      standfirst: `${leader.brand.name} leads ${runnerUp ? runnerUp.brand.name : "the field"} by ${pts(leader.share - (runnerUp?.share ?? 0))} points, and the two do not overlap, so the order at the top is a real gap. ${displaced.brand.name} held rank 1 four weeks ago and now sits at rank ${displaced.rank}.`,
      support: [
        leaderLine,
        `${displaced.brand.name} moves ${signedPts(moves.find((move) => move.brand.id === displaced.brand.id)!.delta)} points over the same window and ${moves.find((move) => move.brand.id === displaced.brand.id)!.called ? "clears" : "does not clear"} its own floor of ±${pts(moves.find((move) => move.brand.id === displaced.brand.id)!.detectable, 2)}.`,
        tieLine,
      ],
    };
  }

  if (leadChange && displaced) {
    return {
      kind: "contested-lead",
      headline: `${leader.brand.name} and ${displaced.brand.name} swap at the top of a table that cannot separate them`,
      standfirst: `${leader.brand.name} ranks first at ${pct(leader.share)} and ${displaced.brand.name} at ${pct(displaced.share)}, but the two intervals overlap. The swap is there in the numbers but the two overlap, so this edition reports it and declines to call it.`,
      support: [
        leaderLine,
        `The gap at the top is ${pts(leader.share - (runnerUp?.share ?? 0))} points against intervals of ±${pts(leader.interval.halfWidth, 1)} and ±${pts(runnerUp?.interval.halfWidth ?? 0, 1)}.`,
        tieLine,
      ],
    };
  }

  if (called.length > 0) {
    const largest = called[0]!;
    return {
      kind: "called-move",
      headline:
        called.length === 1
          ? PUBLICATION_GATES_PASSED
            ? `${largest.brand.name} is the only movement this cycle we are willing to call`
            : /* Naming a brand in a headline is a published finding about that company. The
                 corpus is synthetic, so the finding is about the instrument, not about Nike. The
                 move itself is real arithmetic on this run and still worth stating. */
              `One movement clears the detection threshold this cycle`
          : `${called.length} brands moved beyond what this cycle could detect`,
      standfirst: `${largest.brand.name} changes ${signedPts(largest.delta)} points over four weeks against the ±${pts(largest.detectable, 2)} points we would need to call it. ${watched.length} ${watched.length === 1 ? "brand is" : "brands are"} listed as watched, having moved less than we could tell apart from noise. The order at the top of the table is unchanged.`,
      support: [
        leaderLine,
        `Called moves this cycle: ${called.map((move) => `${move.brand.name} ${signedPts(move.delta)}`).join(", ")}.`,
        tieLine,
      ],
    };
  }

  if (!leader.separableFromNext && runnerUp) {
    return {
      kind: "no-separable-leader",
      headline: `This cycle's index has no separable leader`,
      standfirst: `${leader.brand.name} at ${pct(leader.share)} and ${runnerUp.brand.name} at ${pct(runnerUp.share)} are ${pts(leader.share - runnerUp.share)} points apart with overlapping 95% intervals. Rank 1 is a presentational ordering this cycle, not a measured result.`,
      support: [
        leaderLine,
        `The two intervals share ${pts(Math.min(leader.interval.hi, runnerUp.interval.hi) - Math.max(leader.interval.lo, runnerUp.interval.lo))} points of overlap.`,
        `No brand moved further than we could tell apart from noise, which for these brands is ±${pts(floor.lo, 2)} to ±${pts(floor.hi, 2)} points.`,
      ],
    };
  }

  return {
    kind: "nothing-called",
    headline: `Nothing moved beyond what this cycle could detect`,
    standfirst: `All ${moves.length} brands moved less than we could tell apart from noise, which for these brands is ±${pts(floor.lo, 2)} to ±${pts(floor.hi, 2)} points. That is a result and it is published as one, rather than lowering the threshold until something appears.`,
    support: [
      leaderLine,
      `Largest observed change: ${moves[0]!.brand.name} ${signedPts(moves[0]!.delta)} points against a floor of ±${pts(moves[0]!.detectable, 2)}.`,
      tieLine,
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Edition assembly                                                            */
/* -------------------------------------------------------------------------- */

function buildReport(week: number, weeks: number): Report {
  const { meta } = getBenchmark();
  const priorWeek = week - COMPARISON_WEEKS;
  const isCurrent = week === weeks - 1;

  const rows = rowsAt(week);
  const priorRows = rowsAt(priorWeek);
  const priorRank = new Map(priorRows.map((row, index) => [row.brand.id, index + 1]));
  const priorPoint = new Map(priorRows.map((row) => [row.brand.id, row.point]));

  const cycleEnd = rows[0]!.point.weekStart;
  const windowStart = shift(cycleEnd, -6);
  const priorEnd = priorRows[0]!.point.weekStart;
  const { year, week: weekNumber } = isoWeek(cycleEnd);
  const priorIso = isoWeek(priorEnd);

  const standings: ReportStanding[] = rows.map((row, index) => {
    const next = rows[index + 1];
    const before = priorRank.get(row.brand.id) ?? index + 1;
    return {
      brand: row.brand,
      rank: index + 1,
      share: row.point.value,
      interval: row.point.interval,
      separableFromNext: next ? !overlaps(row.point.interval, next.point.interval) : true,
      priorRank: before,
      rankChange: before - (index + 1),
    };
  });

  const ties: ReportTie[] = [];
  for (let index = 0; index < standings.length - 1; index += 1) {
    const upper = standings[index]!;
    const lower = standings[index + 1]!;
    if (upper.separableFromNext) continue;
    ties.push({
      upper: upper.brand,
      lower: lower.brand,
      gap: upper.share - lower.share,
      overlap:
        Math.min(upper.interval.hi, lower.interval.hi) -
        Math.max(upper.interval.lo, lower.interval.lo),
    });
  }

  const moves: ReportMove[] = rows
    .map((row) => {
      const before = priorPoint.get(row.brand.id)!;
      const delta = row.point.value - before.value;
      return {
        brand: row.brand,
        share: row.point.value,
        interval: row.point.interval,
        priorShare: before.value,
        delta,
        detectable: detectableChange(row.point.interval.se, before.interval.se),
        called: isSeparable(delta, row.point.interval.se, before.interval.se),
      };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const called = moves.filter((move) => move.called);
  const watched = moves.filter((move) => !move.called);
  const detectionFloor = {
    lo: Math.min(...moves.map((move) => move.detectable)),
    hi: Math.max(...moves.map((move) => move.detectable)),
  };

  // A method change at the opening week means both ends already sit under the new version, so only
  // a change strictly inside the window makes the comparison unlike-for-like.
  const windowPoints = getBenchmark().brands[0]!.history.slice(priorWeek, week + 1);
  const changeIndex = windowPoints.findIndex((point, index) => index > 0 && point.methodChange);
  const spansMethodChange = changeIndex > 0;
  const changeOn = spansMethodChange ? windowPoints[changeIndex]!.weekStart : null;

  const methodVersion = rows[0]!.point.methodVersion;
  const priorVersion = priorRows[0]!.point.methodVersion;
  const seriesVersions = [
    ...new Set(getBenchmark().brands[0]!.history.map((point) => point.methodVersion)),
  ];

  const widening = intervalWidening(week);
  const effectiveN = Math.max(1, Math.round(meta.effectiveN / (widening * widening)));

  const finding = deriveFinding(standings, ties, moves, called, watched, detectionFloor);
  const counterfactual = deriveCounterfactual(standings[0]!.brand, isCurrent);

  const label = `Week ${weekNumber}, ${year}`;
  const dates = dateRange(windowStart, cycleEnd);

  const methodNote: string[] = [
    `This edition is published under ${methodVersion}. Quote any figure from it with that label: the same question measured under a different version is a different number.`,
    spansMethodChange && changeOn
      ? `A method change falls inside the comparison window: ${priorVersion} was in force when the window opened and ${methodVersion} took effect on ${longDate(changeOn)}. Part of any movement reported in this edition is the method moving rather than the measurement. Nothing in the called list should be read as a market change on its own.`
      : `No method change falls inside this edition's comparison window—${methodVersion} was in force at both ends — so the four-week change reported here is like-for-like.`,
    `A material method change starts a new series rather than rewriting the old one. Figures published under ${seriesVersions[0]} are left as published and are not restated under ${seriesVersions[seriesVersions.length - 1]}, which is why the series carries a visible marker rather than a smoothed line.`,
    `Across the ${weeks} weeks this edition draws on, the series carries ${seriesVersions.join(" and ")}.`,
  ];

  const limitations: string[] = [
    isCurrent
      ? `The standings in this edition are the live run: the final point of every series is the published figure itself. The cycle it is measured against is not. ${priorIso.year} week ${priorIso.week} is reconstructed backwards from this run rather than independently captured, so the four-week change reported here is a change against a modelled baseline, not against a second capture.`
      : `This edition is a reconstruction. All ${weeks} weekly points on every brand are generated backwards from a single current run so that the series terminates exactly on the published figure; only the final week of the series corresponds to a capture. Nothing on this page was captured on ${longDate(cycleEnd)}, and it must not be cited as a historical measurement.`,
    ties.length === 0
      ? `No two brands in this edition's table are too close to call. That is true of this week's margins, not of the index in general, and it will not hold every week.`
      : `${ties.length} of ${standings.length - 1} pairs in the table are too close to call. Where the margins overlap, the order between them is just presentation. A rank quoted without its margin of error is a number we did not measure.`,
    `The smallest change this panel could have called ranges ±${pts(detectionFloor.lo, 2)} to ±${pts(detectionFloor.hi, 2)} points across brands. A brand reported as watched moved by less than its own floor — that is a statement about the resolution of the instrument, not evidence that the brand did not move.`,
    `A change in the pick rate is consistent with a catalogue change, a price change, a documentation change, one assistant drifting, or a change in what these shopping scenarios ask for. This edition does not distinguish between them; the tests separate causes inside our own measurement, not out in the market.`,
    `The pick rate is a share of our own ${meta.scenarioCount} standardised questions across ${meta.platformCount} AI assistants. It is not market share, not a sales figure, and not an estimate of what real shoppers did.`,
    isCurrent
      ? `The test in this edition is an effect inside our own measurement. It says what happens to the decisions we measure when one thing — decided on before we looked — is changed and everything else is held still. It is not what would happen to a shopper, and it is not a revenue forecast.`
      : `The test in this edition was run against the current data and not re-run for this cycle. It is also an effect inside our own measurement rather than something that moves a shopper.`,
    isCurrent
      ? `Sample size is reported after allowing for repeated runs of one shopping scenario. How much those runs move together is a conservative assumption, not a quantity estimated from a second independent capture.`
      : `No-answer, bad-pick, consistency and failed-run rates are properties of a single capture, and the reconstruction does not vary them cycle by cycle; those rows carry the current run's measurement and are marked as carried. Sample size for this cycle is implied by the width of its margin of error, not counted.`,
    `Two comparable cycles are required before a trend is published at all. A single edition's direction is not a trend, and this document does not present one.`,
    `Every number in this edition is example data, made up to show how the measurement works. None of it reports what a brand actually did.`,
  ];

  return {
    period: `${year}-w${String(weekNumber).padStart(2, "0")}`,
    label,
    dates,
    title: `The CHOSEN ${meta.category} Index — ${label}`,
    weekIndex: week,
    windowStart,
    cycleEnd,
    publishedOn: cycleEnd,
    isCurrent,
    basis: isCurrent ? "captured" : "reconstructed",
    methodVersion,
    comparison: {
      weekIndex: priorWeek,
      cycleEnd: priorEnd,
      label: `Week ${priorIso.week}, ${priorIso.year}`,
      dates: dateRange(shift(priorEnd, -6), priorEnd),
      methodVersion: priorVersion,
      spansMethodChange,
      changeOn,
      basis: "reconstructed",
    },
    finding,
    standings,
    ties,
    called,
    watched,
    detectionFloor,
    instrument: instrumentAt(week, isCurrent, effectiveN),
    counterfactual,
    methodNote,
    limitations,
    effectiveN,
  };
}

let cached: Report[] | null = null;

/**
 * Every edition the history series can support, newest first.
 *
 * An edition needs a cycle to be measured against, so the series' first `COMPARISON_WEEKS` weeks
 * produce no edition. That is the same restraint /movers applies: no comparison, no published
 * change.
 */
export function getReports(): Report[] {
  if (cached) return cached;
  const weeks = getBenchmark().brands[0]!.history.length;
  const editions: Report[] = [];
  for (let week = weeks - 1; week >= COMPARISON_WEEKS; week -= 1) {
    editions.push(buildReport(week, weeks));
  }
  cached = editions;
  return cached;
}

export function getReport(period: string): Report | undefined {
  return getReports().find((report) => report.period === period);
}

export function getCurrentReport(): Report {
  return getReports()[0]!;
}

export function reportPeriods(): string[] {
  return getReports().map((report) => report.period);
}

export type ReportCadence = {
  /** Days between consecutive editions, derived from the series rather than asserted. */
  days: number;
  editions: number;
  seriesWeeks: number;
  comparisonWeeks: number;
  methodVersions: string[];
  /** The first week that can carry an edition, because earlier weeks have nothing to compare to. */
  firstPublishableWeek: number;
};

/** The publication rule, derived so the stated cadence cannot drift from the editions themselves. */
export function reportCadence(): ReportCadence {
  const reports = getReports();
  const weeks = getBenchmark().brands[0]!.history.length;
  const newest = reports[0]!;
  const next = reports[1];
  const days = next
    ? Math.round((parse(newest.cycleEnd).getTime() - parse(next.cycleEnd).getTime()) / DAY_MS)
    : 7;

  return {
    days,
    editions: reports.length,
    seriesWeeks: weeks,
    comparisonWeeks: COMPARISON_WEEKS,
    methodVersions: [
      ...new Set(getBenchmark().brands[0]!.history.map((point) => point.methodVersion)),
    ],
    firstPublishableWeek: COMPARISON_WEEKS + 1,
  };
}
