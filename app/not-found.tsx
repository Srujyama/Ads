import { PageShell } from "@/components";
import { Badge } from "@/components/ui/Badge";
import { Link } from "@/components/ui/Link";
import { getBenchmark } from "@/lib/metrics";

/**
 * 404.
 *
 * One sentence of scope and then the measured brands, as badges that are also the way out. §14:
 * a list of the six things this instrument actually has pages for is worth more than a paragraph
 * apologising for the one it does not.
 */
export default function NotFound() {
  const { brands, meta } = getBenchmark();

  return (
    <PageShell residue={false}>
      <section className="mx-auto w-full max-w-(--container-shell) px-5 py-(--band-y)">
        <h1 className="max-w-[16ch] text-d3 font-[480] text-balance text-fg">
          Nothing at this address.
        </h1>
        <p className="prose-measure mt-6 text-lg text-fg-secondary">
          We only publish what we have actually measured. Right now that is{" "}
          {meta.category.toLowerCase()} in the {meta.market}, across {meta.platformCount} AI
          assistants.
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          {brands.map((record) => (
            <Link key={record.brand.id} href={`/brands/${record.brand.slug}`} underline="none">
              <Badge tone="outline" className="hover:border-edge-strong hover:text-fg">
                {record.brand.name}
              </Badge>
            </Link>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 text-md">
          <Link href="/index" underline="always">
            Open the index →
          </Link>
          <Link href="/decisions" underline="always">
            See the decisions →
          </Link>
          <Link href="/methodology" underline="always">
            How we measure →
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
