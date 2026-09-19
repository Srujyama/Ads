import Link from "next/link";
import { shortDate } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { Wordmark } from "./SiteHeader";

const columns: Array<{ title: string; links: Array<[string, string]> }> = [
  {
    title: "Index",
    links: [
      ["Running shoes", "/index"],
      ["Head to head", "/compare"],
      ["Shopping scenarios", "/intents"],
      ["AI assistants", "/platforms"],
      ["Movers", "/movers"],
    ],
  },
  {
    title: "Evidence",
    links: [
      ["See the decisions", "/decisions"],
      ["How we measure", "/methodology"],
      ["What we cannot do yet", "/methodology#limitations"],
      ["When we will not publish", "/methodology#gates"],
      ["Badge rules", "/badges"],
    ],
  },
  {
    title: "Publications",
    links: [
      ["Weekly reports", "/reports"],
      ["Research hub", "/research"],
      ["Dashboard demo", "/dashboard"],
      ["Developers", "/developers"],
    ],
  },
  {
    title: "Who we are",
    links: [
      ["About CHOSEN", "/about"],
      ["Who pays us", "/about#independence"],
      ["Founding study", "/partners"],
      ["Challenge a number", "mailto:challenge@chosen.ai"],
    ],
  },
];

export function SiteFooter() {
  const { meta } = getBenchmark();

  return (
    <footer className="footer frame">
      <div className="footer__grid">
        <div className="footer__col footer__brand">
          <Wordmark />
          <p>
            We measure which products AI assistants pick when you ask them what to buy. We count
            the pick, not the mention. We publish what we cannot measure yet.
          </p>
        </div>
        {columns.map((column) => (
          <div className="footer__col" key={column.title}>
            <h3>{column.title}</h3>
            <ul>
              {column.links.map(([label, href]) => (
                <li key={label}>
                  {href.startsWith("mailto:") ? (
                    <a href={href}>{label}</a>
                  ) : (
                    <Link href={href}>{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="footer__base">
        <span>© 2026 CHOSEN</span>
        <span>
          Version {meta.version} · run {meta.runId} · {shortDate(`${meta.runDate}T00:00:00Z`)}
        </span>
        <span>
          Example data · made up to show how this works, not real brand performance
        </span>
      </div>
    </footer>
  );
}
