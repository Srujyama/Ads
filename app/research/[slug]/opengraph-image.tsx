import { ImageResponse } from "next/og";
import { getBenchmark } from "@/lib/metrics";
import { articles, getArticle } from "@/lib/research";
import { MUTED, OgFallback, OgFooter, OgFrame, OgHeader, truncate } from "@/lib/og";

export const alt = "CHOSEN research—a write-up from our tests of what AI assistants pick";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}

/**
 * Per-article share image.
 *
 * In Next.js 16 the image function receives `params` as a Promise, in line with the async request
 * APIs change. This is the one family of images with no measured quantity on it, so nothing is
 * marked in blue beyond the wordmark: the mark belongs to a figure, and an article headline is not
 * one. The byline and date ship with the image because a claim travelling without its author is
 * exactly the detachment the ILLUSTRATIVE stamp exists to prevent.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);

  if (!article) {
    return new ImageResponse(<OgFallback />, size);
  }

  const { meta } = getBenchmark();

  return new ImageResponse(
    (
      <OgFrame>
        <OgHeader note={`Research · ${meta.version}`} />

        <div style={{ display: "flex", flexDirection: "column", marginTop: 54 }}>
          <span style={{ fontSize: 21, color: MUTED, letterSpacing: "0.08em" }}>
            {article.role.toUpperCase()} · {article.date.toUpperCase()}
          </span>
          <span
            style={{
              fontSize: 68,
              fontWeight: 700,
              letterSpacing: "-0.055em",
              lineHeight: 1.05,
              marginTop: 16,
              maxWidth: 1000,
            }}
          >
            {article.title}
          </span>
          <span style={{ fontSize: 28, color: MUTED, lineHeight: 1.35, marginTop: 26, maxWidth: 940 }}>
            {truncate(article.standfirst, 190)}
          </span>
        </div>

        <OgFooter
          note={`${article.author} · ${article.readingMinutes} min read · version ${meta.version}`}
        />
      </OgFrame>
    ),
    size,
  );
}
