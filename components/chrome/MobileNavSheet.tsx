"use client";

import { useRef, type RefObject } from "react";
import NextLink from "next/link";
import { Search } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/Drawer";
import { cn } from "@/lib/cn";
import { POP_FIGURE } from "@/components/ui/surfaces";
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
 * the time this module exists, so it is handed over as `triggerRef` and this file gives focus back
 * to it by hand — see `onCloseAutoFocus` below and the note in `MobileNav`.
 *
 * ## `autoFocus`, and why the sheet had no focus trap at all
 *
 * The open sheet was not keyboard-reachable: Tab from the trigger walked into the page *behind*
 * the scrim, and a screen-reader user was never taken into the menu they had just opened.
 *
 * It was not the lazy mount. **vaul 1.1.2 defaults `autoFocus` to `false`**, and its `Content`
 * turns that into `onOpenAutoFocus: (e) => { if (!autoFocus) e.preventDefault(); }` on the Radix
 * `Dialog.Content` underneath (`node_modules/vaul/dist/index.mjs:1476-1481`). Radix's `FocusScope`
 * is mounted and `trapped`, but a trap only holds what is inside it — with the mount autofocus
 * cancelled, focus never crossed into the scope, so there was nothing to hold and the tab order
 * simply continued down the document.
 *
 * `autoFocus` on the root is the whole fix, and it is one word rather than a hand-rolled trap
 * because everything else already works once focus is inside: `FocusScope loop` cycles Tab and
 * Shift+Tab within the sheet, `DismissableLayer` takes Escape, and `onUnmountAutoFocus` returns
 * focus to the element that was focused when the scope mounted — the menu button in the masthead.
 * Verified by keyboard walk at 390px, not by reading the source.
 *
 * §14: one word per label wherever the destination has a one-word name. A phone menu is a list of
 * places, not an argument for going to them.
 */
export function MobileNavSheet({
  groups,
  open,
  onOpenChange,
  pathname,
  triggerRef,
}: {
  groups: NavGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  /** The masthead button that opened this. Focus goes back to it on close. */
  triggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  /*
   * Set when this sheet closes in order to open the command palette, which is the one close that
   * must NOT reclaim focus. vaul holds the content mounted for its exit animation, so the restore
   * below fires roughly half a second AFTER the palette has taken focus — long enough to look
   * like the palette had opened and then thrown you back to the masthead.
   */
  const handedOff = useRef(false);

  return (
    <Drawer open={open} onOpenChange={onOpenChange} autoFocus>
      <DrawerContent
        className="max-h-[82svh]"
        onCloseAutoFocus={(event) => {
          /* Always preventDefault: Radix's own handler focuses a `Dialog.Trigger` that does not
             exist here, and its fallback is nothing at all. */
          event.preventDefault();
          if (handedOff.current) {
            handedOff.current = false;
            return;
          }
          triggerRef?.current?.focus();
        }}
      >
        <DrawerTitle className="sr-only">Site navigation</DrawerTitle>

        {/* There is no ⌘ on a phone, and ⌘K is the navigation — so the palette gets a row of its
            own here. The drawer closes first: two layers over each other is a stack, not a menu. */}
        <button
          type="button"
          onClick={() => {
            handedOff.current = true;
            onOpenChange(false);
            /* One frame after the drawer starts closing, so focus lands in the palette rather than
               being pulled back by the dialog it replaced. */
            requestAnimationFrame(() => openCommandPalette());
          }}
          className={cn(
            "interactive mb-3 flex h-10 w-full items-center gap-2.5 rounded-sm border border-rule",
            "bg-card/60 px-2.5 text-sm text-fg-faint hover:border-rule-strong hover:text-fg-secondary",
          )}
        >
          <Search size={14} strokeWidth={1.5} aria-hidden />
          Search the index
        </button>

        <nav aria-label="Site" className="flex flex-col gap-5 pb-2">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="readout px-2.5 pb-1.5 text-rd-sm text-fg-faint">{group.title}</p>
              {/* `[display:grid]`: see the note in SiteFooter — legacy `.grid` is unlayered. */}
              <ul className="[display:grid] grid-cols-2 gap-x-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <NextLink
                      href={link.href}
                      aria-current={pathname === link.href ? "page" : undefined}
                      /* 40px rather than the language's 32px: this is the one overlay you work
                         with a thumb, and §6.5's touch floor is 40. Everything else — the 10px
                         inset, the 4px tint, the `--rule-faint` division, the caption-weight
                         figure — is the same row the dropdown draws. */
                      className={cn(
                        "interactive flex h-10 items-center justify-between gap-4 rounded-sm px-2.5",
                        "border-b border-rule-faint text-sm text-fg-secondary",
                        "aria-[current=page]:text-fg active:bg-hover",
                      )}
                    >
                      <span className="truncate">{link.label}</span>
                      {link.note ? (
                        <span className={POP_FIGURE}>{link.note}</span>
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
