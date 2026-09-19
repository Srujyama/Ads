import Link from "next/link";
import type { ReactNode } from "react";
import { count, pct, shortDate } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";
import { RailNav, type RailGroup } from "./RailNav";

/**
 * The account this demonstration is scoped to.
 *
 * A dashboard demo built around the category leader is uninteresting — nothing is wrong, so there is
 * nothing to diagnose. The value of the private product is visible only on an account with a real
 * problem, so the demo runs on the brand that is losing.
 */
export const DEMO_BRAND_SLUG = "on";

const groups: RailGroup[] = [
  {
    title: "Position",
    items: [
      { id: "overview", label: "Overview", href: "/dashboard" },
      { id: "why", label: "Why we lose", href: "/dashboard/why" },
      { id: "alerts", label: "Alerts", href: "/dashboard/alerts" },
    ],
  },
  {
    title: "Explore",
    items: [
      { id: "intents", label: "Shopping scenarios", href: "/dashboard/intents" },
      { id: "competitors", label: "Competitors", href: "/dashboard/competitors" },
      { id: "models", label: "AI assistants", href: "/dashboard/models" },
      { id: "decisions", label: "Decisions", href: "/dashboard/decisions" },
    ],
  },
  {
    title: "Act",
    items: [
      { id: "lab", label: "What if we changed something", href: "/dashboard/lab" },
      { id: "calibration", label: "Do picks turn into sales", href: "/dashboard/calibration" },
    ],
  },
];

export function DashboardShell({
  current,
  title,
  children,
}: {
  current: string;
  title: string;
  children: ReactNode;
}) {
  const { meta } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  return (
    <div className="term">
      <aside className="term__rail">
        <div className="term__account">
          <b>{record.brand.name}</b>
          <span>
            {meta.category} · {meta.market}
          </span>
          <span>
            rank {record.rank} · {pct(record.choice.share)} pick rate
          </span>
        </div>

        <RailNav groups={groups} current={current} />

        <div className="rail-group" style={{ marginBlockStart: "auto" }}>
          <p className="rail-group__label">Public site</p>
          <Link className="rail-link" href={`/brands/${record.brand.slug}`}>
            Public page <em>↗</em>
          </Link>
          <Link className="rail-link" href="/decisions">
            See the decisions <em>↗</em>
          </Link>
          <Link className="rail-link" href="/">
            Leave the dashboard <em>↗</em>
          </Link>
        </div>
      </aside>

      <div className="term__main">
        <div className="term__bar">
          {/* The page title is the page's h1. It was a bold span, which left all nine dashboard
              routes with no h1 and a heading outline that opened at level 3. */}
          <h1 className="panel__title">{title}</h1>
          <span>
            run <b>{meta.runId}</b> · version <b>{meta.version}</b> ·{" "}
            {count(meta.validDecisionCount)} decisions counted · sample size{" "}
            {count(meta.effectiveN)} · {shortDate(`${meta.runDate}T00:00:00Z`)}
          </span>
          <span className="flag flag--mark">Demo · example data</span>
        </div>

        <div className="term__body">{children}</div>
      </div>
    </div>
  );
}
