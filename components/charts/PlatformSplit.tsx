import Link from "next/link";
import { PLATFORM_VAR, indexLabel, pct } from "@/lib/format";
import type { PlatformShare } from "@/lib/metrics";

/**
 * Small multiples: the brand's share on each platform against its cross-platform baseline.
 *
 * The baseline tick is what makes this readable at a glance — over- and under-indexing is visible
 * without reading a single number, which is how a platform split earns its place next to an
 * overall figure instead of just repeating it.
 */
export function PlatformSplit({
  splits,
  baseline,
  linkPlatforms = true,
}: {
  splits: PlatformShare[];
  /** The brand's cross-platform choice share. */
  baseline: number;
  linkPlatforms?: boolean;
}) {
  const ceiling = Math.max(...splits.map((split) => split.share), baseline) * 1.12 || 1;

  return (
    <div className="smalls">
      {splits.map((split) => {
        const name = (
          <span className="small__name" style={{ "--chip-color": PLATFORM_VAR[split.platform.id] } as React.CSSProperties}>
            {split.platform.name}
          </span>
        );
        return (
          <div className="small" key={split.platform.id}>
            {linkPlatforms ? (
              <Link href={`/platforms/${split.platform.slug}`} className="link-quiet">
                {name}
              </Link>
            ) : (
              name
            )}
            <span className="small__value">{pct(split.share)}</span>
            <div
              className="small__track"
              style={{ "--chip-color": PLATFORM_VAR[split.platform.id] } as React.CSSProperties}
            >
              <div
                className="small__fill"
                style={{ "--v": `${(split.share / ceiling) * 100}%` } as React.CSSProperties}
              />
              <div
                className="small__base"
                style={{ "--base": `${(baseline / ceiling) * 100}%` } as React.CSSProperties}
                aria-hidden="true"
              />
            </div>
            <span className="small__note">{indexLabel(split.index)}</span>
          </div>
        );
      })}
    </div>
  );
}
