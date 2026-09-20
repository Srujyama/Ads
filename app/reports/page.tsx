import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SHEET } from "@/app/platforms/_sheet";
import { Figure } from "@/components/charts/Figure";
import { PageShell } from "@/components/chrome/PageShell";
import { BasisBadge } from "@/components/instrument/BasisBadge";
import { RankGutter } from "@/components/instrument/RankGutter";
import { Readout } from "@/components/instrument/Readout";
import { TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { count, pct, pts } from "@/lib/format";
import { DEFAULT_DRAWS } from "@/lib/metrics/bootstrap";
import { getReports, reportCadence } from "@/lib/reports";
import { EDITION_BASIS, Reading } from "./_basis";

export const metadata: Metadata = {
  title: "Reports—every edition, as published",
  description:
    "Every cycle of the CHOSEN Running Index: the leader, the movement called, the pairs too close to call, and whether the cycle was measured or rebuilt. Editions are never revised. Example data.",
  alternates: { canonical: "/reports" },
};

/**
 * `/reports` — the archive, at the §14 budget.
 *
 * It was 1,100 words: a display headline, a four-sentence lead, a five-row `dl` explaining the
 * publication rule, two paragraphs arguing that a fixed cadence is what separates an instrument
 * from a magazine, and seven cards each repeating its edition's standfirst. §14.2 deletes every one
 * of them. The cadence is four readouts. The argument about publishing on a fixed cycle whether or
 * not anything moved is made by the `CALLED 0` rows in the table, which is where it always was.
 *
 * WHAT SURVIVES THE CUT, because §14.2 exempts it: the reconstruction disclosure. It is a limit the
 * reader cannot infer from the figure — the strongest possible case for (b) — so it keeps a
 * sentence in the caption, and the hatch carries it per row for anyone who does not read captions.
 *
 * `basis: reconstructed` is drawn, not stated (`_basis.tsx`): a rebuilt edition's leader share is
 * hatched in its own cell and badged `CARRIED`. Only the live cycle prints a plain numeral.
 */
export default function ReportsArchive() {
  const reports = getReports();
  const cadence = reportCadence();
  const current = reports[0]!;
  const leader = current.standings[0]!;

  const floorLo = Math.min(...reports.map((report) => report.detectionFloor.lo));
  const floorHi = Math.max(...reports.map((report) => report.detectionFloor.hi));
  /* One scale for the gutter ticks: the leading share across the whole archive, so the ruler down
     the left of the table reads as the level of the index over time rather than per-row noise. */
  const peak = Math.max(...reports.map((report) => report.standings[0]!.share));

  return (
    <PageShell residue={{ kind: "corpus" }}>
      <div className={SHEET}>
        <h1 className="text-d1 font-[450] text-fg">Every edition</h1>

        {/* The hairline box grid (§14.3): 1px-outlined rectangles butted edge to edge, drawn by the
            gap over a `--rule` ground rather than by four borders that would double at every seam.
            `grid-cols-1` is not redundant — app/styles/base.css still owns the bare `.grid` class
            and pins `grid-template-columns` on it, and layering only settles the properties a
            utility actually sets. */}
        <div className="mt-10 grid grid-cols-1 gap-px border-y border-rule bg-rule lg:grid-cols-4">
          <Link
            href={`/reports/${current.period}`}
            className="interactive flex flex-col gap-3 bg-page p-5 hover:bg-hover lg:col-span-2"
          >
            <span className="readout text-rd-sm text-accent">{current.label}</span>
            {/* Title + date + one link (§14.2 on §07/§08). The standfirst is gone. */}
            <span className="text-d5 text-fg">{current.finding.headline}</span>
            <dl className="mt-auto pt-2">
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Leads"
                v={`${leader.brand.name} ${pct(leader.share)}`}
              />
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Cycle"
                v={current.dates}
              />
            </dl>
          </Link>

          <div className="flex flex-col gap-3 bg-page p-5">
            <span className="readout text-rd-sm">Cadence</span>
            <dl className="mt-auto pt-2">
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Every"
                v={`${cadence.days} days`}
              />
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Against"
                v={`−${cadence.comparisonWeeks} weeks`}
              />
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Editions"
                v={cadence.editions}
              />
            </dl>
          </div>

          <div className="flex flex-col gap-3 bg-page p-5">
            <span className="readout text-rd-sm">Resolution</span>
            <dl className="mt-auto pt-2">
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Floor"
                v={`±${pts(floorLo, 2)}–${pts(floorHi, 2)} pts`}
              />
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Method"
                v={cadence.methodVersions.join(" → ")}
              />
              <Readout
                className="justify-between border-t border-rule-faint pt-2"
                k="Revisions"
                v="None"
              />
            </dl>
          </div>
        </div>

        {/* --- Fig. 1 — the archive ------------------------------------------- */}
        <div className="mt-12">
          <Figure
            id="editions"
            title="Editions of the Running Index"
            caption={{
              n: current.effectiveN,
              uncertainty: `95% cluster bootstrap over scenarios (${DEFAULT_DRAWS} draws) · detection floor ±${pts(floorLo, 2)}–${pts(floorHi, 2)} pts across the archive`,
              note: "One cycle was captured. Every earlier edition is reconstructed backwards from it, hatched here, and must not be cited as a past measurement.",
            }}
          >
            <div className="relative max-lg:scroll-aware-x max-lg:overflow-x-auto">
              {/*
                `--gutter` is restated on the table: app/styles/tokens.css declares a PAGE gutter of
                the same name on `:root` and loads after the Tailwind layers, so `w-(--gutter)`
                resolves to 16px on a phone and the rank numerals collide with the edition column.
                T22 deletes that sheet and this line becomes a no-op.
              */}
              <Table
                cellWidth="5rem"
                className="text-sm"
                style={{ "--gutter": "2.75rem" } as CSSProperties}
              >
                <caption className="sr-only">
                  Every edition, newest first, with the brand it ranked first, how many changes it
                  called, how many adjacent pairs it could not separate, its effective sample size,
                  and whether the cycle was measured or carried from the live run.
                </caption>

                <THead>
                  <tr>
                    {/* The ruler's head names the column for a screen reader without spending a
                        word on the page (§14). */}
                    <TH
                      aria-label="Edition number and the leading pick rate"
                      className="w-(--gutter) min-w-(--gutter) pr-0 pl-3"
                    />
                    <TH>Edition</TH>
                    <TH>Leads</TH>
                    <TH numeric>Called</TH>
                    <TH numeric>Ties</TH>
                    <TH numeric aria-label="Effective sample size">
                      N_EFF
                    </TH>
                    <TH className="text-right">Basis</TH>
                  </tr>
                </THead>

                <tbody>
                  {reports.map((report, index) => {
                    const basis = EDITION_BASIS[report.basis];
                    const top = report.standings[0]!;

                    return (
                      <TRow key={report.period}>
                        <td className="w-(--gutter) min-w-(--gutter) pr-0 pl-3 align-middle">
                          <RankGutter
                            rank={index + 1}
                            share={top.share / peak}
                            lead={report.isCurrent}
                          />
                        </td>

                        <TCell className="text-fg">
                          <Link
                            href={`/reports/${report.period}`}
                            className="interactive rounded-sm whitespace-nowrap no-underline underline-offset-[3px] hover:underline"
                          >
                            <strong className="font-medium text-fg">{report.label}</strong>
                          </Link>
                          <span className="readout mt-0.5 block whitespace-nowrap text-rd-xs">
                            {report.dates} · {report.methodVersion}
                          </span>
                        </TCell>

                        <TCell className="whitespace-nowrap">
                          <Link
                            href={`/brands/${top.brand.slug}`}
                            className="interactive rounded-sm hover:text-fg"
                          >
                            {top.brand.name}
                          </Link>{" "}
                          {/* The reading, hatched when the cycle behind it is a reconstruction. */}
                          <Reading basis={basis}>{pct(top.share)}</Reading>
                        </TCell>

                        <TCell className="text-right">
                          <span
                            className={
                              report.called.length > 0
                                ? "num text-n5 text-fg"
                                : "num text-n5 text-fg-caption"
                            }
                          >
                            {report.called.length}
                          </span>
                        </TCell>

                        <TCell className="text-right">
                          <span className="num text-n5 text-fg-caption">{report.ties.length}</span>
                        </TCell>

                        <TCell className="text-right whitespace-nowrap">
                          <span className="num text-n5 text-fg-caption">
                            {count(report.effectiveN)}
                          </span>
                        </TCell>

                        <TCell className="text-right">
                          <BasisBadge basis={basis} />
                        </TCell>
                      </TRow>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </Figure>
        </div>
      </div>
    </PageShell>
  );
}
