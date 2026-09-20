"use client";

import NextLink from "next/link";
import { Search } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/Drawer";
import { cn } from "@/lib/cn";
import { openCommandPalette } from "./CommandPalette";
import type { NavGroup } from "./MobileNav";

/**
 * The open state of the phone navigation — everything that costs bytes.
 *
 * This is the half of `MobileNav` that imports `vaul`, and it is in a file of its own because
 * `vaul` plus the Radix dialog stack underneath it is **24.2 KB gz**, measured on the built
 * output, and it was on all 30 routes including the 24 whose entire client-JS ceiling is 18 KB
 * (§10.3c). A sheet that opens on tap has no business being downloaded before the tap.
 *
 * `MobileNav` loads this with `next/dynamic` on the first pointer that touches the trigger, which
 * is a whole interaction ahead of the click, so in practice the chunk is already there when the
 * finger lifts. The trigger itself — the only part that has to exist before anyone touches it —
 * stays static in `MobileNav`.
 *
 * It has no `DrawerTrigger`: the trigger lives in the other file and has already been clicked by
 * the time this module exists. Focus still returns to it on close, because the dialog primitive
 * restores focus to whatever was focused when it opened, and that is the button.
 *
 * §14: one word per label wherever the destination has a one-word name. A phone menu is a list of
 * places, not an argument for going to them.
 */
export function MobileNavSheet({
  groups,
  open,
  onOpenChange,
  pathname,
}: {
  groups: NavGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[82svh]">
        <DrawerTitle className="sr-only">Site navigation</DrawerTitle>

        {/* There is no ⌘ on a phone, and ⌘K is the navigation — so the palette gets a row of its
            own here. The drawer closes first: two layers over each other is a stack, not a menu. */}
        <button
          type="button"
          onClick={() => {
            onOpenChange(false);
            /* One frame after the drawer starts closing, so focus lands in the palette rather than
               being pulled back by the dialog it replaced. */
            requestAnimationFrame(() => openCommandPalette());
          }}
          className={cn(
            "interactive mb-3 flex h-10 w-full items-center gap-2.5 rounded-md border border-rule",
            "bg-card/60 px-3 text-sm text-fg-faint hover:border-rule-strong hover:text-fg-secondary",
          )}
        >
          <Search size={14} strokeWidth={1.5} aria-hidden />
          Search the index
        </button>

        <nav aria-label="Site" className="flex flex-col gap-5 pb-2">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="readout px-1 pb-1.5 text-rd-xs text-fg-faint">{group.title}</p>
              {/* `[display:grid]`: see the note in SiteFooter — legacy `.grid` is unlayered. */}
              <ul className="[display:grid] grid-cols-2 gap-x-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <NextLink
                      href={link.href}
                      aria-current={pathname === link.href ? "page" : undefined}
                      className={cn(
                        "interactive flex h-10 items-center justify-between gap-3 rounded-sm px-1",
                        "border-b border-rule-faint text-sm text-fg-secondary",
                        "aria-[current=page]:text-fg active:bg-hover",
                      )}
                    >
                      <span className="truncate">{link.label}</span>
                      {link.note ? (
                        <span className="num shrink-0 text-xs tabular-nums text-fg-faint">
                          {link.note}
                        </span>
                      ) : null}
                    </NextLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </DrawerContent>
    </Drawer>
  );
}
