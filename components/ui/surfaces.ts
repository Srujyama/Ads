/**
 * The two strings every overlay surface shares. DESIGN-SYSTEM.md §4.2, §4.3, §5.2, §5.9.
 *
 * Not a component — a constant, so the popover, the dropdown, the select, the tooltip, the
 * hover-card and the dialog cannot drift apart. Six hand-copied class lists is precisely how nine
 * competing card treatments happened the first time.
 *
 * `POP_SURFACE`: a `bezel` at `--radius-xl` casting `--shadow-pop`. §4.2's elevation policy names
 * the complete list of things allowed to cast it — popover, dropdown, dialog, command palette,
 * drawer, toast, and a sticky `<thead>` that has actually detached. Content never floats, so
 * nothing else may import this.
 *
 * `POP_MOTION`: 220ms (`--dur-panel`), `--ease-snap`, opacity + a 2% scale + a 4px directional
 * slide. Under §5.1 nothing decorative moves more than 8px, and under §5.9 `motion-reduce` drops
 * the animation entirely rather than shortening it.
 */
export const POP_SURFACE = "bezel rounded-xl shadow-[var(--shadow-pop)]";

export const POP_MOTION = [
  "duration-[220ms] ease-snap",
  "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-98",
  "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-98",
  "data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1",
  "data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1",
  "motion-reduce:animate-none",
].join(" ");

/** The item row shared by DropdownMenu and Select. Radix marks the keyboard/pointer one
 *  `data-highlighted`, and highlight raises the GROUND — §5.3 bans a translate on hover. */
export const POP_ITEM = [
  "interactive relative flex h-8 cursor-default items-center gap-2 rounded-sm px-2 text-sm",
  "text-fg-secondary outline-none select-none",
  "data-highlighted:bg-hover data-highlighted:text-fg",
  "data-[state=checked]:text-fg",
  "data-disabled:pointer-events-none data-disabled:text-[var(--fg-disabled)]",
].join(" ");
