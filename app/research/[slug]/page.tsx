import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Callout, PageShell, ProvenanceStamp } from "@/components";
import { Band, Grid, Stack } from "@/components/layout";
import { HoverLift } from "@/components/motion/HoverLift";
import { ArticleFigure } from "@/components/research/ArticleFigure";
import { getBenchmark } from "@/lib/metrics";
import { articles, getArticle } from "@/lib/research";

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

  return (
    <PageShell current="research">
      <article>
        <Band pad="tight" gap={6}>
          <Breadcrumb
            trail={[{ label: "Research", href: "/research" }, { label: article.title }]}
          />
          <Stack gap={5} style={{ maxWidth: "52rem" }}>
            <h1 className="display-3">{article.title}</h1>
            <p className="lead">{article.standfirst}</p>
            <p className="mono mono--quiet">
              {article.author} · {article.readingMinutes} min read · version {meta.version} · run{" "}
              {meta.runId}
            </p>
          </Stack>
        </Band>

        {article.sections.map((section) => (
          <Band pad="tight" key={section.heading}>
            <div className="split" style={{ "--split-a": "0.32fr", "--split-b": "0.68fr" } as React.CSSProperties}>
              <h2 className="display-4">{section.heading}</h2>
              <Stack gap={5}>
                <div className="prose" style={{ maxWidth: "44rem" }}>
                  {section.body.map((paragraph) => (
                    <p key={paragraph.slice(0, 40)}>{paragraph}</p>
                  ))}
                </div>
                {section.figure && (
                  <ArticleFigure figure={section.figure} note={section.figureNote} />
                )}
              </Stack>
            </div>
          </Band>
        ))}

        <Band>
          <Callout label="What this doesn’t prove" tone="limit">
            <ul className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
              {article.limitations.map((limitation) => (
                <li key={limitation.slice(0, 40)}>{limitation}</li>
              ))}
            </ul>
          </Callout>
        </Band>
      </article>

      <Band gap={5}>
        <h2 className="display-4">More from research</h2>
        <Grid as="cards" cols={3}>
          {others.map((entry) => (
            <div key={entry.slug} style={{ display: "grid" }}>
              <HoverLift>
                <Link className="card" href={`/research/${entry.slug}`}>
                  <span className="card__title">{entry.title}</span>
                  <span className="card__body">{entry.standfirst}</span>
                  <span className="card__foot">{entry.date}</span>
                </Link>
              </HoverLift>
            </div>
          ))}
        </Grid>
      </Band>

      <Band pad="tight">
        <ProvenanceStamp variant="block" />
      </Band>
    </PageShell>
  );
}
