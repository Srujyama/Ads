import Link from "next/link";
import { ChartFrame, DeltaFlag, ShareBar, SubstitutionMatrix } from "@/components";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/Reveal";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import { count, pct } from "@/lib/format";
import { getBenchmark, getBrandRecord, getHeadToHead, pairSlug } from "@/lib/metrics";

export default function DashboardCompetitors() {
  const { meta, brands } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const rivals = brands.filter((item) => item.brand.id !== record.brand.id);

  return (
    <DashboardShell current="competitors" title="Competitors">
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="Who takes the decisions we lose"
          meta={`${count(record.substitution.lostCount)} decisions we made the shortlist for and lost`}
        />
        <ShareBar
          labelWidth="8rem"
          rows={record.substitution.cells.map((cell, index) => {
            const other = brands.find((item) => item.brand.id === cell.winnerId)!;
            return {
              key: cell.winnerId,
              label: other.brand.name,
              href: `/dashboard/why?vs=${other.brand.slug}`,
              value: cell.share,
              mark: index === 0,
              note: `${count(cell.count)} decisions`,
            };
          })}
          digits={0}
        />
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="Who wins instead, for every brand"
          meta="row = the brand that lost · column = the brand that won"
        />
        <ChartFrame
          caption={{
            n: meta.effectiveN,
            interval:
              "no margin of error: this splits up each brand’s losses, it is not a rate we estimated",
            method: meta.version,
            extra: ["only decisions where the losing brand made the shortlist"],
          }}
        >
          <SubstitutionMatrix
            rows={brands.map((entry) => entry.substitution)}
            brands={brands.map((entry) => entry.brand)}
          />
        </ChartFrame>
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="Head to head" meta="only decisions we both made the shortlist for" />
        {/* The group wraps the table, not the tbody: a `RevealGroup` renders a div, and the only
            legal place for one around table rows is outside the table. */}
        <RevealGroup stagger={0.05}>
          <table role="table" className="dt">
            <caption className="visually-hidden">Head-to-head results against each rival</caption>
            <thead>
              <tr>
                <th scope="col">Rival</th>
                <th scope="col">Both shortlisted</th>
                <th scope="col">We win</th>
                <th scope="col">They win</th>
                <th scope="col">Someone else wins</th>
                <th scope="col">Their change</th>
              </tr>
            </thead>
            <tbody>
              {rivals.map((rival) => {
                const pair = getHeadToHead(record.brand.slug, rival.brand.slug)!;
                const weAreA = pair.a === record.brand.id;
                const ourShare = weAreA ? pair.aShare : pair.bShare;
                const theirShare = weAreA ? pair.bShare : pair.aShare;
                return (
                  <RevealItem as="tr" key={rival.brand.id}>
                    <td>
                      <Link
                        className="dt__link"
                        href={`/compare/${pairSlug(record.brand.slug, rival.brand.slug)}`}
                      >
                        <strong>{rival.brand.name}</strong>
                      </Link>
                    </td>
                    <td className="tnum">{count(pair.contestedCount)}</td>
                    <td className="tnum">{pct(ourShare, 0)}</td>
                    <td className="tnum">{pct(theirShare, 0)}</td>
                    <td className="tnum">{pct(pair.otherWins / pair.contestedCount, 0)}</td>
                    <td>
                      <DeltaFlag
                        value={rival.delta}
                        significant={rival.significant}
                        halfWidth={rival.choice.interval.halfWidth}
                      />
                    </td>
                  </RevealItem>
                );
              })}
            </tbody>
          </table>
        </RevealGroup>
      </Reveal>
    </DashboardShell>
  );
}
