import Link from "next/link";
import { MobileNav } from "./MobileNav";
import { pct } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link className="wordmark" href={href} aria-label="CHOSEN home">
      CHOSEN
      <span className="wordmark__mark" aria-hidden="true" />
    </Link>
  );
}

/**
 * Restrained primary navigation with CSS-only mega-menus.
 *
 * Profound's header works because it is short — five items with depth behind them, not twenty
 * across. The panels open on hover and focus without any JavaScript, so the header costs nothing
 * against the route's JS budget.
 */
/**
 * `current` names the route the user is actually on. `inSection` names the section a route belongs
 * to without claiming to be it.
 *
 * They were one prop, so six routes — movers, compare, the compare record, intents, the intent
 * record and the brand record — passed `current="index"` and made the Index link announce
 * `aria-current="page"` while the user was somewhere else. The underline is a section cue; the
 * ARIA state is a claim about identity, and only one of them may be approximate.
 */
export function SiteHeader({
  current,
  inSection,
}: {
  current?: string;
  inSection?: string;
}) {
  const { brands, platforms, meta } = getBenchmark();

  const state = (id: string) => ({
    "aria-current": current === id ? ("page" as const) : undefined,
    "data-section": inSection === id || current === id ? "true" : undefined,
  });

  return (
    <header className="masthead">
      <div className="masthead__inner frame">
        <Wordmark />

        <nav className="nav" aria-label="Primary">
          <div className="nav__item">
            <Link className="nav__link" href="/index" {...state("index")}>
              Index <span aria-hidden="true">↓</span>
            </Link>
            <div className="nav__panel">
              <p className="nav__panel-label">{meta.category} · {meta.market}</p>
              <ul>
                {brands.map((record) => (
                  <li key={record.brand.id}>
                    <Link href={`/brands/${record.brand.slug}`}>
                      {record.brand.name}
                      <span>{pct(record.choice.share)}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/index">
                    <strong>Full index</strong>
                    <span>{meta.scenarioCount} questions</span>
                  </Link>
                </li>
                <li>
                  <Link href="/movers">
                    Movers this week<span>weekly</span>
                  </Link>
                </li>
                <li>
                  <Link href="/intents">
                    Shopping scenarios<span>12 of them</span>
                  </Link>
                </li>
                <li>
                  <Link href="/reports">
                    Weekly reports<span>archive</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="nav__item">
            <Link
              className="nav__link"
              href="/platforms"
              {...state("platforms")}
            >
              AI assistants <span aria-hidden="true">↓</span>
            </Link>
            <div className="nav__panel">
              <p className="nav__panel-label">How each assistant decides</p>
              <ul>
                {platforms.map((record) => (
                  <li key={record.platform.id}>
                    <Link href={`/platforms/${record.platform.slug}`}>
                      {record.platform.name}
                      <span>{pct(record.noDecisionRate)} no answer</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <Link className="nav__link" href="/decisions" {...state("decisions")}>
            Decisions
          </Link>
          <Link
            className="nav__link"
            href="/methodology"
            {...state("methodology")}
          >
            Method
          </Link>
          <Link
            className="nav__link"
            href="/research"
            {...state("research")}
          >
            Research
          </Link>
        </nav>

        <div className="masthead__actions">
          <Link className="masthead__terminal" href="/dashboard">
            Dashboard
          </Link>
          <Link className="masthead__cta" href="/partners">
            Founding study <span aria-hidden="true">→</span>
          </Link>
          <MobileNav
            groups={[
              {
                title: "This week",
                links: [
                  { label: "The table", href: "/index" },
                  { label: "What moved", href: "/movers" },
                  { label: "Weekly reports", href: "/reports" },
                ],
              },
              {
                title: "Brands",
                links: brands.map((record) => ({
                  label: record.brand.name,
                  href: `/brands/${record.brand.slug}`,
                  note: pct(record.choice.share),
                })),
              },
              {
                title: "AI assistants",
                links: platforms.map((record) => ({
                  label: record.platform.name,
                  href: `/platforms/${record.platform.slug}`,
                })),
              },
              {
                title: "Evidence",
                links: [
                  { label: "Decisions", href: "/decisions" },
                  { label: "Shopping scenarios", href: "/intents" },
                  { label: "Method", href: "/methodology" },
                  { label: "Research", href: "/research" },
                ],
              },
              {
                title: "More",
                links: [
                  { label: "Dashboard", href: "/dashboard" },
                  { label: "About", href: "/about" },
                  { label: "Founding study", href: "/partners" },
                ],
              },
            ]}
          />
        </div>
      </div>
    </header>
  );
}
