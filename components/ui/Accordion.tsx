"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Accordion — docs/DESIGN-SYSTEM.md §6.1, §6.5. `editorial/Disclosure.tsx` becomes this, same API, so
 * the nine call sites do not change shape.
 *
 * Hairline rules and whitespace only: a disclosure lives on the prose routes, where §4.3 forbids a
 * bezel outright. The chevron rotates 180° in `--dur-panel` (220ms) and the panel height animates
 * from Radix's own `--radix-accordion-content-height`, which is the only height animation in the
 * system.
 */
export const Accordion = AccordionPrimitive.Root;

export function AccordionItem({
  className,
  ...props
}: React.ComponentPropsWithRef<typeof AccordionPrimitive.Item>) {
  return <AccordionPrimitive.Item className={cn("border-b border-rule-faint", className)} {...props} />;
}

export function AccordionTrigger({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        className={cn(
          "interactive group flex flex-1 items-center justify-between gap-4 rounded-sm py-3 text-left",
          "text-md font-medium text-fg hover:text-fg-caption",
          className,
        )}
        {...props}
      >
        {children}
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-graphic transition-transform duration-[220ms] ease-snap group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

export function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down"
      {...props}
    >
      <div className={cn("pb-3 text-md text-fg-secondary", className)}>{children}</div>
    </AccordionPrimitive.Content>
  );
}
