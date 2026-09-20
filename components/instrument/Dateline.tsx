import clsx from "clsx";
import { ordinal, pct, pts, shortDate } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";
import { ExampleDataStamp } from "./ExampleDataStamp";

/**
 * The EDITION, stated where you read it first (DESIGN-SYSTEM.md §8.1): a 28px sticky line under
 * the masthead carrying the method version, the run id, the run date, the field, and the
 * `EXAMPLE DATA` mark.
 *
 *     PILOT 0.4 · RUN-2026-09-18-A · 18 SEP 2026 · RUNNING SHOES, US · EXAMPLE DATA
 *
 * The provenance split is deliberate: the edition goes up here, the live gauges go in the
 * `<ReadoutRail>` at the bottom. `EXAMPLE DATA` is ethical copy per `lib/api.ts`, not chrome, so
 * it is the ONE segment that never drops at a narrow width — the field does instead.
 *
 * On `/dashboard/*` the field is swapped for the account: `ON · 4TH OF 6 · 12.4% ± 1.9`.
 */

/**
 * The account the private demo is scoped to. `DashboardShell` exports the same slug as
 * `DEMO_BRAND_SLUG`; it is duplicated rather than imported because chrome must not depend on a
 * dashboard component, and it is a prop so the dashboard can pass its own.
 */
const DEFAULT_ACCOUNT_SLUG = "on";

export function Dateline({
  scope = "category",
  accountSlug = DEFAULT_ACCOUNT_SLUG,
  className,
}: {
  scope?: "category" | "account";
  accountSlug?: string;
  className?: string;
}) {
  const { meta, brands } = getBenchmark();
  const account = scope === "account" ? getBrandRecord(accountSlug) : undefined;

  const field = account
    ? `${account.brand.name.toUpperCase()} · ${ordinal(account.rank).toUpperCase()} OF ${brands.length} · ${pct(account.choice.share)} ± ${pts(account.choice.interval.halfWidth)}`
    : `${meta.category}, ${meta.market}`;

  return (
    <div
      className={clsx(
        "sticky top-(--header-h) z-(--z-header) h-(--dateline-h) border-b border-rule-faint bg-page/72 backdrop-blur-[14px] saturate-[1.6]",
        className,
      )}
    >
      <p className="readout mx-auto flex h-full max-w-(--container-wide) items-center gap-2 px-5 text-rd-xs whitespace-nowrap">
        <span>{meta.version}</span>
        <Dot />
        <span className="ident">{meta.runId.toUpperCase()}</span>
        <Dot />
        <span className="tabular-nums">{shortDate(meta.runDate)}</span>
        {/* The field is the segment that gives way on a phone; the stamp never is. */}
        <span className="hidden sm:inline">
          <Dot />
        </span>
        <span className="hidden min-w-0 truncate sm:inline">{field}</span>
        <ExampleDataStamp size="xs" className="ml-auto" />
      </p>
    </div>
  );
}

/** A separator is a mark, not information, so it is `--graphic` and hidden from assistive tech. */
function Dot() {
  return (
    <span aria-hidden className="text-graphic">
      {"·"}
    </span>
  );
}
