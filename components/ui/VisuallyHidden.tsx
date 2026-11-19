import * as VisuallyHiddenPrimitive from "@radix-ui/react-visually-hidden";

/**
 * VisuallyHidden — docs/DESIGN-SYSTEM.md §6.1. Text for assistive technology only: the equivalent table
 * behind a chart (§7.2), a dialog title a design does not draw, the word a mono glyph stands in for
 * (`▲` needs "up"). It is not `display: none` — a screen reader must still read it.
 *
 * A Server Component; the Radix part is a styled `<span>` with no client directive.
 */
export function VisuallyHidden(
  props: React.ComponentPropsWithRef<typeof VisuallyHiddenPrimitive.Root>,
) {
  return <VisuallyHiddenPrimitive.Root {...props} />;
}
