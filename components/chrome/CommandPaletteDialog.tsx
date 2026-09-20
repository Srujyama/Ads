"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Kbd } from "@/components/ui/Kbd";
import type { PaletteItem } from "./CommandPalette";

/** The order groups appear in. Anything not named here is appended, alphabetically stable. */
const GROUPS = ["Brands", "Assistants", "Scenarios", "Compare", "Editions", "Research", "Pages"];

/**
 * The open command palette — `cmdk`, the Radix dialog, and the whole index.
 *
 * Split out of `CommandPalette` for the client-JS budget (§10.3c): `cmdk` plus the dialog
 * primitive is roughly 11 KB gz sitting in the masthead of every route, and the palette is a
 * layer that does not exist until ⌘K or a click. The trigger, the shortcut listener and the
 * `chosen:command` event stay in `CommandPalette`; everything that draws the layer is here and
 * arrives with `next/dynamic` on the first keypress or the first pointer over the button.
 *
 * `search` is owned here rather than lifted, because the field cannot be typed into before this
 * module exists. It is cleared on close by unmount — a query is a question about where to go, and
 * it is answered the moment you arrive, so reopening the palette never shows the last search.
 */
export function CommandPaletteDialog({
  items,
  open,
  onOpenChange,
}: {
  items: PaletteItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();

  const go = useCallback(
    (href: string) => {
      onOpenChange(false);
      router.push(href);
    },
    [onOpenChange, router],
  );

  const groups = GROUPS.filter((group) => items.some((item) => item.group === group)).concat(
    [...new Set(items.map((item) => item.group))].filter((group) => !GROUPS.includes(group)),
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-(--z-overlay) bg-[var(--surface-scrim)]",
            "duration-[180ms] ease-snap data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none",
          )}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            /* Not centred: a palette belongs where the eye already is, and a list that grows
               downward from a fixed top does not move the row under the cursor as it filters. */
            "bezel fixed top-[12vh] left-1/2 z-(--z-palette) w-[min(36rem,calc(100vw-1.5rem))]",
            "-translate-x-1/2 overflow-hidden rounded-xl shadow-[var(--shadow-pop)]",
            "duration-[180ms] ease-snap data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "data-[state=open]:zoom-in-98 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
            "motion-reduce:animate-none",
          )}
        >
          <DialogPrimitive.Title className="sr-only">Search the index</DialogPrimitive.Title>
          {/* z-[3] clears bezel's rim (z 2) and its interior wash (z 1). */}
          <Command
            label="Search the index"
            loop
            className="relative z-[3] flex flex-col"
            /* The default filter scores the label and the keywords and sorts by the score, which
               is what puts "hoka" above "hoka vs nike" without a hand-written ranking. */
          >
            {/* h-13 around an h-9 field, and the 4px is not decoration: the site's focus ring is
                `outline-offset: 2px` on a 2px outline, and with the field filling the row the
                ring was clipped by the surface's own top edge. */}
            <div className="flex h-13 items-center gap-2.5 border-b border-rule-faint px-3">
              <Search size={14} strokeWidth={1.5} aria-hidden className="shrink-0 text-graphic" />
              <Command.Input
                placeholder="Brand, assistant, scenario, edition"
                className="h-9 w-full rounded-sm bg-transparent text-sm text-fg outline-none placeholder:text-fg-faint"
              />
              <Kbd aria-hidden className="hidden shrink-0 sm:inline-flex">
                ESC
              </Kbd>
            </div>

            <Command.List className="max-h-[min(22rem,52svh)] overflow-y-auto overscroll-contain p-1.5">
              <Command.Empty className="px-2 py-6 text-center text-sm text-fg-faint">
                Nothing by that name.
              </Command.Empty>

              {groups.map((group) => (
                <Command.Group
                  key={group}
                  heading={group}
                  /* The readout voice is the HEADING's, not the group's. `readout` on the group
                     set `font-family: var(--font-mono)` and `text-transform: uppercase` on
                     everything inside it, and every brand, assistant and scenario in the palette
                     came out as machine type — "BEGINNER'S FIRST SHOE". A row is a name. */
                  className={cn(
                    "[&_[cmdk-group-heading]]:readout [&_[cmdk-group-heading]]:px-2",
                    "[&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1",
                    "[&_[cmdk-group-heading]]:text-rd-xs [&_[cmdk-group-heading]]:text-fg-faint",
                  )}
                >
                  {items
                    .filter((item) => item.group === group)
                    .map((item) => (
                      <Command.Item
                        key={item.id}
                        value={`${item.label} ${item.group}`}
                        keywords={item.keywords}
                        onSelect={() => go(item.href)}
                        className={cn(
                          "flex h-8 cursor-default items-center justify-between gap-4 rounded-sm px-2",
                          "text-sm text-fg-secondary select-none",
                          "data-[selected=true]:bg-hover data-[selected=true]:text-fg",
                        )}
                      >
                        <span className="truncate font-normal">{item.label}</span>
                        {item.figure ? (
                          <span className="num shrink-0 text-xs tabular-nums text-fg-faint">
                            {item.figure}
                          </span>
                        ) : null}
                      </Command.Item>
                    ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
