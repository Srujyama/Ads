import type { CSSProperties } from "react";
import type { PlatformId } from "@/lib/corpus/types";
import { PLATFORM_VAR } from "@/lib/format";
import type { PlatformShare } from "@/lib/metrics";

/**
 * `--lux-hue` — FIVE ROOMS FROM ONE INTEGER (docs/DESIGN-SYSTEM.md §4.4, §8.4).
 *
 * §8.4 asks that a brand which wins mostly on Claude sit in a faintly amber-lit room: a real fact
 * about the data, expressed as light rather than as a sentence. The integer is the OKLCH hue angle
 * of that assistant's own series colour — the same number `--color-pf-*-dk/lt` are authored at in
 * app/globals.css, so the room and the series mark can never drift apart.
 *
 * Two properties are published together and they do different work:
 *
 * · `--lux-hue` is the declared hue of the room. `app/globals.css` initialises it to `none` on
 *   `:root`, and a route overrides it with its own angle. It is the number, and it is what §8.4
 *   names.
 * · `data-platform` + `--series` is what the existing stylesheet actually *draws* from:
 *   `[data-platform] .bezel::after` mixes `--series` into the rim at a hard 26% ceiling and
 *   `[data-platform]` lifts `--focus` towards it. `--series` therefore has to be an inline value
 *   on the same element, because the unqualified `[data-platform] { --series: var(--pf-claude) }`
 *   default would otherwise make every room amber.
 *
 * The 26% ceiling is the whole discipline here: a platform hue lights a RIM and a FOCUS RING and
 * touches no fill, no ground and no ink (§2.6 rule 6). This module cannot express anything else,
 * which is the point of it being a module.
 *
 * ### Why it lives under `app/platforms/`
 *
 * `/platforms` owns the assistant vocabulary — every other route borrows it — and this is a route
 * concern, not a component: nothing renders, it returns props. The leading underscore keeps it out
 * of the router. It is a plain import for `app/brands`, `app/intents` and `app/compare`.
 */
export const LUX_HUE: Record<PlatformId, number> = {
  chatgpt: 193,
  gemini: 273,
  claude: 67,
  perplexity: 233,
  copilot: 313,
};

export type RoomProps = {
  "data-platform": PlatformId;
  style: CSSProperties;
};

/** Spread onto the route's outermost element: `<div {...room(id)} className="…">`. */
export function room(id: PlatformId): RoomProps {
  return {
    "data-platform": id,
    style: {
      "--lux-hue": LUX_HUE[id],
      "--series": PLATFORM_VAR[id],
    } as CSSProperties,
  };
}

/**
 * The assistant a brand wins on — the one that took the most of its decisions.
 *
 * Count, not over-index. "Wins mostly on Claude" is a statement about where the wins came from,
 * and an index is a statement about taste relative to a baseline; a brand can over-index on an
 * assistant that decided twenty times and still owe most of its record to one that decided two
 * hundred. Ties break on share, so the room is deterministic across builds.
 */
export function dominantPlatform(splits: PlatformShare[]): PlatformShare | undefined {
  if (splits.length === 0) return undefined;
  return splits.reduce((best, split) =>
    split.count > best.count || (split.count === best.count && split.share > best.share)
      ? split
      : best,
  );
}
