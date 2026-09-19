import { REASON_LABEL, REASON_OWNER, pct } from "@/lib/format";
import type { ReasonShare } from "@/lib/metrics";
import type { ReasonCode } from "@/lib/corpus/types";

/**
 * Diverging profile: the reasons cited when this brand wins, against the reasons cited for whoever
 * beat it.
 *
 * Each row is tagged with the function that owns the lever — Product, Price, Evidence, Assortment,
 * Distribution, Representation. That tagging is deliberate: docs/01-strategy.md is explicit that if
 * every finding resolves to "publish more content", the category has been lost.
 */
export function ReasonProfile({
  wins,
  losses,
  limit = 7,
}: {
  wins: ReasonShare[];
  losses: ReasonShare[];
  limit?: number;
}) {
  const codes = new Set<ReasonCode>();
  for (const entry of [...wins.slice(0, limit), ...losses.slice(0, limit)]) codes.add(entry.code);

  const winMap = new Map(wins.map((entry) => [entry.code, entry.share]));
  const lossMap = new Map(losses.map((entry) => [entry.code, entry.share]));

  const rows = [...codes]
    .map((code) => ({
      code,
      win: winMap.get(code) ?? 0,
      loss: lossMap.get(code) ?? 0,
    }))
    .sort((a, b) => b.win + b.loss - (a.win + a.loss))
    .slice(0, limit);

  const peak = Math.max(0.0001, ...rows.map((row) => Math.max(row.win, row.loss)));

  return (
    <div className="diverge">
      <div className="diverge__head" aria-hidden="true">
        <span>Why we get picked</span>
        <span>Reason</span>
        <span>Why they get picked</span>
      </div>
      {rows.map((row) => (
        <div className="diverge__row" key={row.code}>
          <div className="diverge__side diverge__side--win">
            <span style={{ "--v": `${(row.win / peak) * 100}%` } as React.CSSProperties} />
          </div>
          <div className="diverge__label">
            {REASON_LABEL[row.code]}
            <small>{REASON_OWNER[row.code]}</small>
          </div>
          <div className="diverge__side diverge__side--loss">
            <span style={{ "--v": `${(row.loss / peak) * 100}%` } as React.CSSProperties} />
          </div>
        </div>
      ))}
      {/* `.visually-hidden` clips with `width: 1px`, which does not constrain a <table>: a
          table's used width is at least its min-content width, so this laid out at 543px and
          scrolled the whole document 168px sideways on a phone. A div takes the clip; the
          table sits inside it. */}
      <div className="visually-hidden">
        <table>
        <caption>How often each reason is given when this brand wins and when it loses</caption>
        <thead>
          <tr>
            <th scope="col">Reason</th>
            <th scope="col">When this brand wins</th>
            <th scope="col">When it loses</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.code}>
              <th scope="row">{REASON_LABEL[row.code]}</th>
              <td>{pct(row.win)}</td>
              <td>{pct(row.loss)}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  );
}
