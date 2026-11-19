import type { ComponentPropsWithRef } from "react";
import { Badge, type BadgeTone } from "./Badge";
import { cn } from "@/lib/cn";

/**
 * Chip — docs/DESIGN-SYSTEM.md §6.1. A coded vocabulary item: a reason code, a breached constraint, a
 * platform, a measurement basis. It replaces `data/ReasonCodeTag.tsx` and `data/PlatformChip.tsx`
 * (§6.5), whose only real content was one class name each.
 *
 * The `code` is the published machine string and is set in `ident` — mono with a slashed zero,
 * which §3.4 scopes to identifiers and forbids on measured figures. The human label, if there is
 * one, follows it in the tone's own ink.
 *
 * A platform chip carries NO platform hue. §2.6 rule 6: platform hues never touch a surface, and
 * a chip is a surface. The hue belongs to `<PlatformDot>` and to series marks.
 */
const TONE: Record<ChipKind, BadgeTone> = {
  reason: "outline",
  constraint: "neutral",
  platform: "outline",
  basis: "accent",
};

export type ChipKind = "reason" | "constraint" | "platform" | "basis";

export interface ChipProps extends Omit<ComponentPropsWithRef<"span">, "children"> {
  kind: ChipKind;
  /** The published code: `PRICE_FIT`, `chatgpt`, `measured`. Rendered in `ident`. */
  code: string;
  /** The human label, when the surface has room for one. */
  children?: React.ReactNode;
  size?: "sm" | "md";
}

export function Chip({ kind, code, children, className, size = "sm", ...props }: ChipProps) {
  return (
    <Badge
      tone={TONE[kind]}
      size={size}
      data-chip={kind}
      className={cn("gap-1.5", className)}
      {...props}
    >
      <span className="ident text-fg-faint">{code}</span>
      {children ? <span>{children}</span> : null}
    </Badge>
  );
}
