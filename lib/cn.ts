import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * `cn()` — the one class-name joiner. docs/DESIGN-SYSTEM.md §6: "every primitive is `cva` + `cn()`".
 *
 * `clsx` resolves conditionals; `tailwind-merge` resolves conflicts so a caller's `className`
 * always wins over a variant's default instead of depending on which string came first.
 *
 * ── WHY THE CONFIG EXTENSION IS NOT OPTIONAL ─────────────────────────────────
 * tailwind-merge's default theme declares `text: [isTshirtSize]` and `color: [isAny]`. Our type
 * ramps (§3) are named, not t-shirt sized, so out of the box `text-rd` fails the font-size
 * validator, falls through to the *text-colour* group, and `cn("text-rd", "text-fg")` silently
 * drops the size — the readout ramp would evaporate at exactly the call sites that pass a colour
 * too. Declaring the ramps under `theme.text` puts them back in the font-size group.
 *
 * Same defect class for the other named scales this system invents, so all of them are declared:
 *   font-weight `book` (450)        — else `font-book` reads as a font-FAMILY
 *   ease `snap|enter|sheet|draw`    — else two easings both survive a merge
 *   animate `tick|settle|fill`      — same
 *   container `prose|shell|wide`    — else `max-w-shell max-w-full` keeps both
 *
 * The semantic colours (`fg-caption`, `rule-faint`, `accent-tint`, …) need no declaration:
 * `color: [isAny]` already catches every one of them.
 */
const TEXT_RAMPS = [
  // display (§3, --text-d*)
  "d1",
  "d2",
  "d3",
  "d4",
  "d5",
  "d6",
  "d7",
  // body (--text-lg … --text-xs) — already t-shirt sized, listed so the set is readable
  "lg",
  "md",
  "sm",
  "xs",
  // readout, the machine's voice (--text-rd*)
  "rd-lg",
  "rd",
  "rd-sm",
  "rd-xs",
  // numerals (--text-n*)
  "n1",
  "n2",
  "n3",
  "n4",
  "n5",
];

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: TEXT_RAMPS,
      "font-weight": ["book"],
      ease: ["snap", "enter", "sheet", "draw"],
      animate: ["tick", "settle", "fill"],
      container: ["prose", "shell", "wide"],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export type { ClassValue };
