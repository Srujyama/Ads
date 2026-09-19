import Link from "next/link";
import { PageShell } from "@/components";
import { getBenchmark } from "@/lib/metrics";

export default function NotFound() {
  const { brands, meta } = getBenchmark();

  return (
    <PageShell context="PAGE NOT FOUND">
      <section className="band frame">
        <p className="kicker kicker--mark">404</p>
        <h1 className="display-2" style={{ marginBlock: "var(--space-5)", maxWidth: "16ch" }}>
          Nothing at this address.
        </h1>
        <p className="lead measure">
          We only publish what we have actually measured. Right now that is{" "}
          {meta.category.toLowerCase()} in the {meta.market}, across {meta.platformCount} AI
          assistants.
        </p>

        <div className="chip-group" style={{ marginBlockStart: "var(--space-6)" }}>
          {brands.map((record) => (
            <Link key={record.brand.id} href={`/brands/${record.brand.slug}`} className="flag">
              {record.brand.name}
            </Link>
          ))}
        </div>

        <div className="row row--wrap" style={{ marginBlockStart: "var(--space-7)" }}>
          <Link className="link" href="/index">
            Open the index →
          </Link>
          <Link className="link" href="/decisions">
            See the decisions →
          </Link>
          <Link className="link" href="/methodology">
            How we measure →
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
