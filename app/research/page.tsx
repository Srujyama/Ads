import type { Metadata } from "next";
import Link from "next/link";
import { PageShell, ProvenanceStamp, SectionHead } from "@/components";
import { Band, Grid, Stack } from "@/components/layout";
import { HoverLift } from "@/components/motion/HoverLift";
import { count } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { articles } from "@/lib/research";

export const metadata: Metadata = {
  title: "Research",
  description:
    "What we have found so far, published with the numbers behind it, the sample size, and what it does not prove.",
};

export default function ResearchIndex() {
  const { meta } = getBenchmark();
  const [lead, ...rest] = articles;

  return (
    <PageShell current="research">
      <Band pad="tight" gap={6}>
        <Stack gap={5}>
          {/*
            The measure is set in `ch` of the display size, so the wrapper carrying it has to be
            sized like the heading — otherwise 17ch resolves against body copy and the line length
            changes.
          */}
          <div style={{ maxWidth: "17ch", fontSize: "var(--step-5)" }}>
            <h1 className="display-2">
              What we found, and
              <br />
              <em>what it doesn’t prove.</em>
            </h1>
          </div>
          <p className="lead measure">
            Every piece below takes its numbers straight from the live run, so nothing here can
            drift away from what we actually measured. Each one ends with what it doesn’t prove.
          </p>
        </Stack>
      </Band>

      {lead && (
        <Band surface="dark" width="bleed">
          <Link href={`/research/${lead.slug}`} className="split" style={{ "--split-a": "1fr", "--split-b": "0.8fr" } as React.CSSProperties}>
            <div>
              <h2 className="display-3" style={{ marginBlock: "var(--space-4)" }}>
                {lead.title}
              </h2>
              <p className="lead measure">{lead.standfirst}</p>
            </div>
            <Stack style={{ alignSelf: "end" }}>
              <span className="mono">
                {lead.author} · {lead.role} · {lead.readingMinutes} min
              </span>
              <span className="link">Read the piece →</span>
            </Stack>
          </Link>
        </Band>
      )}

      <Band>
        <SectionHead
          title={<>What we have written up</>}
          deck={`From ${count(meta.evaluationCount)} tests across ${meta.scenarioCount} questions and ${meta.platformCount} AI assistants.`}
          note={`Version ${meta.version} · run ${meta.runId}`}
        />

        <Grid as="cards" cols={3}>
          {rest.map((article) => (
            <div key={article.slug} style={{ display: "grid" }}>
              <HoverLift>
                <Link
                  className="card"
                  href={`/research/${article.slug}`}
                 
                >
                  <span className="card__title">{article.title}</span>
                  <span className="card__body">{article.standfirst}</span>
                  <span className="card__foot">
                    {article.author} · {article.date} · {article.readingMinutes} min
                  </span>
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
