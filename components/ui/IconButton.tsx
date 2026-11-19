import { Button, type ButtonProps } from "./Button";
import { cn } from "@/lib/cn";

/**
 * IconButton — docs/DESIGN-SYSTEM.md §6.1. A square Button whose `label` is mandatory, because an
 * icon-only control with no accessible name is the single most common failure `tools/ux.mjs`
 * reports. The label becomes `aria-label`; there is no way to render this without one.
 *
 * Widths track Button's heights exactly (28 / 32 / 40), so a row of icon buttons sits on the same
 * baseline grid as a row of text buttons.
 */
const WIDTH = { sm: "w-7", md: "w-8", lg: "w-10" } as const;

export interface IconButtonProps extends Omit<ButtonProps, "aria-label"> {
  /** Required. Becomes `aria-label` — the control's only accessible name. */
  label: string;
}

export function IconButton({ label, size = "md", className, ...props }: IconButtonProps) {
  return (
    <Button
      aria-label={label}
      size={size}
      className={cn("px-0", WIDTH[size ?? "md"], className)}
      {...props}
    />
  );
}
