import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HatchDefs } from "@/components/charts/HatchDefs";
import { Breadcrumb } from "@/components/chrome/Breadcrumb";
import { PageShell } from "@/components/chrome/PageShell";
import { Callout } from "@/components/editorial/Callout";
import { FigureRegister, type FigureRegisterEntry } from "@/components/instrument/FigureRegister";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";
import { count } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { articles, getArticle } from "@/lib/research";
import { articleFigure } from "./figures";

/**
 * `/research/[slug]` — the one route that keeps article-length prose (§14.2), set to §3.7.
 *
 * §14 cuts every other route to a readout and says so in as many words: *"`/methodology` and
 * `/research/[slug]` keep real prose: they exist to be read."* So nothing here is cut. What changes
 * is the CRAFT, which the article did not have:
 *
 * | §3.7 / §8.6 asks for | it had | it has |
 * |---|---|---|
 * | 62ch measure | a `.prose` block at 44rem, ~85ch at 17px | `prose-measure` — `--container-prose`, hanging punctuation, `text-wrap: pretty` |
 * | a sticky 232px rail carrying the rubric and the metadata | the byline inline under the lede | the rail: rubric, byline, date, reading time, `N_EFF`, and the uncertainty method |
 * | figures as numbered `<Figure>`s, full field width | `ChartFrame` panels inside a two-column split | `<Figure>`, `Fig. n` in the measurement gutter, one per row |
 * | a figure register, so the piece can be cited | nothing | `<FigureRegister>` at the foot, anchored to each figure |
 * | no bezels | `.card` grid of three more articles, `.callout` panel | hairline rows, and a hairline limits block |
 *
 * **The rail below `--rail-min` (1200px).** §8.6: the rail's children reflow inline and the
 * collapsed state gets designed as carefully as the desktop one. Here the rail is the first block
 * of the article at every width — a hairline-ruled readout list above the headline — and only
 * becomes marginal at `lg`, where it also becomes sticky. Nothing is lost at 390px; it stops being
 * marginal, which is exactly what the spec asks for.
 */

export function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) return { title: "Page not found" };
  return {
    title: article.title,
    description: article.standfirst,
    openGraph: { title: article.title, description: article.standfirst, type: "article" },
  };
}

const WRAP = "mx-auto w-full max-w-(--container-shell) px-5";

export default async function ResearchArticle({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  const { meta } = getBenchmark();
  const others = articles.filter((entry) => entry.slug !== article.slug).slice(0, 3);

  /* Each section's figure, built once: the page renders the node and cites the same triple in the
     register, because there is no safe cross-component figure registry under streaming RSC. */
  const figures = article.sections.map((section) =>
    section.figure ? articleFigure(section.figure, section.figureNote) : null,
  );
  const register: FigureRegisterEntry[] = figures
    .filter((figure) => figure !== null)
    .map((figure) => ({ id: figure.id, title: figure.title, n: figure.n }));

  return (
    <PageShell inSection="research">
      <article className="pb-20">
        {/* The paint server for every hatched region on this route, in a 0×0 svg: the funnel's
            `Bought` stage asks for `url(#hatch-unmeasured)`, and an unresolved fill paints as an
            empty track on the article titled "Being mentioned is not being chosen". */}
        <HatchDefs />

        <div className={cn(WRAP, "pt-8")}>
          <Breadcrumb trail={[{ label: "Research", href: "/research" }, { label: article.title }]} />
        </div>

        <div
          className={cn(
            WRAP,
            "mt-8 grid grid-cols-1 items-start gap-x-12 gap-y-10 lg:grid-cols-[13rem_minmax(0,1fr)]",
          )}
        >
          {/*
            THE RAIL (§8.6). The rubric is a department name from the site's own IA, it is a link,
            and it matches the nav string exactly — it is not a decorative kicker.
          */}
          <aside className="lg:sticky lg:top-[calc(var(--chrome-h)+1.5rem)]">
            <Link href="/research" className="readout text-rd-sm text-accent">
              RESEARCH
            </Link>
            <dl className="readout mt-4 divide-y divide-rule-faint border-t border-rule text-rd-sm">
              {[
                ["BY", article.author],
                ["DATE", article.date],
                ["READ", `${article.readingMinutes} MIN`],
                ["N_EFF", count(meta.effectiveN)],
                ["FIGURES", String(register.length)],
              ].map(([term, value]) => (
                <div className="flex items-baseline justify-between gap-3 py-2" key={term}>
                  <dt className="text-fg-caption">{term}</dt>
                  <dd className="text-right tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="readout mt-3 text-rd-xs text-fg-caption">
              95% INTERVAL · CLUSTER BOOTSTRAP OVER SCENARIOS
            </p>
          </aside>

          {/* THE FIELD. H1, lede at 38ch, then body at the 62ch measure. */}
          <div className="min-w-0">
            <h1 className="max-w-[20ch] text-d2 font-medium tracking-[-0.026em] text-balance text-fg">
              {article.title}
            </h1>
            <p className="mt-6 max-w-[38ch] text-lg leading-[1.45] text-fg-secondary">
              {article.standfirst}
            </p>

            {article.sections.map((section, index) => (
              <section
                className="mt-14 border-t border-rule-faint pt-8 first:border-t-0"
                key={section.heading}
              >
                <h2 className="max-w-[24ch] text-d5 font-medium text-balance text-fg">
                  {section.heading}
                </h2>
                <div className="prose-measure mt-5">
                  {section.body.map((paragraph) => (
                    <p
                      className="mt-4 text-md leading-[1.65] text-fg-secondary first:mt-0"
                      key={paragraph.slice(0, 40)}
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
                {/* A figure takes the whole field, never half of it, and no two share a row. */}
                {figures[index] && <div className="mt-10">{figures[index]!.node}</div>}
              </section>
            ))}

            {/* The limitations. The part that makes the rest of the piece credible, so it is the
                one thing on the route §14 could never cut. */}
            <Callout label="WHAT THIS DOESN'T PROVE" tone="limit" className="mt-14">
              <ul className="space-y-3">
                {article.limitations.map((limitation) => (
                  <li key={limitation.slice(0, 40)}>{limitation}</li>
                ))}
              </ul>
            </Callout>

            {/* How the piece is cited. Same CSS counter as the figures themselves. */}
            <FigureRegister figures={register} className="mt-14" />
          </div>
        </div>

        {/* More from research: titles and dates. §14.2 deletes the standfirst from a listing. */}
        <section className={cn(WRAP, "mt-20")}>
          <h2 className="readout text-rd-sm text-fg-caption">MORE FROM RESEARCH</h2>
          <ul className="mt-4 border-t border-rule">
            {others.map((entry) => (
              <li key={entry.slug}>
                <Link
                  href={`/research/${entry.slug}`}
                  underline="none"
                  className="group flex items-baseline justify-between gap-6 border-b border-rule-faint py-4"
                >
                  <span className="max-w-[48ch] text-md text-fg-secondary group-hover:text-fg">
                    {entry.title}
                  </span>
                  <span className="readout text-rd whitespace-nowrap text-fg-caption">
                    {entry.date}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </PageShell>
  );
}
