import clsx from "clsx";
import { platformById, platforms } from "@/lib/corpus/platforms";
import type { Platform, PlatformId } from "@/lib/corpus/types";
import { PlatformDot } from "./PlatformDot";

/**
 * The five assistants as 6px dots with mono labels (docs/DESIGN-SYSTEM.md §6.2), sitting on the same
 * line as a figure's caption — `ONE DOT = ONE DECISION … COLOUR = THE ASSISTANT THAT PICKED`.
 *
 * It is a list, because it is a list: five items with a swatch and a name. The swatch is the only
 * place a platform hue appears, and the name is always present, so the legend never asks anyone
 * to distinguish two hues to read the figure.
 */
export function PlatformLegend({
  ids,
  size = 6,
  className,
}: {
  /** Defaults to the whole panel, in corpus order, so a figure and its legend cannot disagree. */
  ids?: PlatformId[];
  size?: number;
  className?: string;
}) {
  const shown: Platform[] = ids
    ? ids.flatMap((id) => {
        const platform = platformById.get(id);
        return platform ? [platform] : [];
      })
    : platforms;

  return (
    <ul className={clsx("readout flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      {shown.map((platform) => (
        <li key={platform.id} className="flex items-center gap-1.5 text-rd-xs">
          <PlatformDot id={platform.id} size={size} />
          {platform.name}
        </li>
      ))}
    </ul>
  );
}
