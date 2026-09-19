import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, Callout, PageShell, ProvenanceStamp } from "@/components";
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
    <PageShell current="research" context="RESEARCH">
      <article>
        <section className="band band--tight frame">
          <Breadcrumb
            trail={[{ label: "Research", href: "/research" }, { label: article.title }]}
          />
          <div style={{ marginBlockStart: "var(--space-6)", maxWidth: "52rem" }}>
            {/*
              The h1 settles rather than being set word by word: TextReveal needs its line breaks
              declared, and this headline is the article's own title, so there are no authored
              breaks to declare.
            */}
            <h1 className="display-3" style={{ marginBlock: "var(--space-5)" }}>
              {article.title}
            </h1>
            <p className="lead">{article.standfirst}</p>
            <p className="mono" style={{ marginBlockStart: "var(--space-5)", color: "var(--fg-subtle)" }}>
              {article.author} · {article.readingMinutes} min read · version {meta.version} · run{" "}
              {meta.runId}
            </p>
          </div>
        </section>

        {article.sections.map((section) => (
          <section className="band band--tight frame" key={section.heading}>
            <div className="split" style={{ "--split-a": "0.32fr", "--split-b": "0.68fr" } as React.CSSProperties}>
              <h2 className="display-4">{section.heading}</h2>
              <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
                {/* One reveal for the whole prose block. Paragraph by paragraph would turn reading
                    into waiting on a piece this long. */}
                <div className="prose" style={{ maxWidth: "44rem" }}>
                  {section.body.map((paragraph) => (
                    <p key={paragraph.slice(0, 40)}>{paragraph}</p>
                  ))}
                </div>
                {section.figure && (
                  <ArticleFigure figure={section.figure} note={section.figureNote} />
                )}
              </div>
            </div>
          </section>
        ))}

        <section className="band frame">
          <Callout label="What this doesn’t prove" tone="limit">
            <ul className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
              {article.limitations.map((limitation) => (
                <li key={limitation.slice(0, 40)}>{limitation}</li>
              ))}
            </ul>
          </Callout>
        </section>
      </article>

      <section className="band frame">
        <h2 className="display-4">More from research</h2>
        <div className="cards" style={{ "--cols": "3", marginBlockStart: "var(--space-5)" } as React.CSSProperties}>
          {others.map((entry) => (
            <div key={entry.slug} style={{ display: "grid" }}>
              <HoverLift>
                <Link className="card" href={`/research/${entry.slug}`} style={{ blockSize: "100%" }}>
                  <span className="card__title">{entry.title}</span>
                  <span className="card__body">{entry.standfirst}</span>
                  <span className="card__foot">{entry.date}</span>
                </Link>
              </HoverLift>
            </div>
          ))}
        </div>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
      </section>
    </PageShell>
  );
}
