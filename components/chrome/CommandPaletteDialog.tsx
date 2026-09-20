"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Kbd } from "@/components/ui/Kbd";
import { POP_FIGURE, POP_ITEM, POP_PAD, POP_SURFACE } from "@/components/ui/surfaces";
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
      /* PUSH FIRST, THEN CLOSE. Closing first unmounts this component and hands focus back to the
         trigger in the same commit, and the queued router.push was being dropped on the way out —
         `tools/ux.mjs` caught it as "Enter on a match did not navigate (still /)" at both 1440 and
         390. Navigating first means the transition is already owned by the router before the
         dialog tears down. */
      router.push(href);
      onOpenChange(false);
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
            "duration-[120ms] ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none!",
          )}
        />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            /* Not centred: a palette belongs where the eye already is, and a list that grows
               downward from a fixed top does not move the row under the cursor as it filters. */
            "fixed top-[12vh] left-1/2 z-(--z-palette) w-[min(36rem,calc(100vw-1.5rem))]",
            "-translate-x-1/2 overflow-hidden",
            /* The overlay language, POLISH §P3 — the same 8px panel, `--rule` hairline and
               `--shadow-pop` as a 176px dropdown, at 576px. `POP_SURFACE` last so its `rounded-lg`
               is what survives `tailwind-merge`; it carries no `position`, so the `fixed` above
               stands. The entrance is the language's: 120ms, opacity and a 4px rise, `--ease-out`.
               The old `zoom-in-98` was an 11px width materialising on a box this size. */
            POP_SURFACE,
            "duration-[120ms] ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "data-[state=open]:slide-in-from-bottom-1",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
            /* `!`: the `data-[state=open]` selector outspecifies a bare media query. */
            "motion-reduce:animate-none!",
          )}
        >
          <DialogPrimitive.Title className="sr-only">Search the index</DialogPrimitive.Title>
          <Command
            label="Search the index"
            loop
            className="flex flex-col"
            /* The default filter scores the label and the keywords and sorts by the score, which
               is what puts "hoka" above "hoka vs nike" without a hand-written ranking. */
          >
            {/* h-13 around an h-9 field, and the 4px is not decoration: the site's focus ring is
                `outline-offset: 2px` on a 2px outline, and with the field filling the row the
                ring was clipped by the surface's own top edge.
                The rule under the field is the language's section rule — `--rule-faint`, and
                full-bleed because the row's own `px-3` does not reach it. */}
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

            <Command.List
              className={cn("max-h-[min(22rem,52svh)] overflow-y-auto overscroll-contain", POP_PAD)}
            >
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
                  /* `POP_LABEL` spelled out per-token, NOT interpolated: Tailwind v4 extracts
                     candidates from raw source text, so a class name assembled at runtime is a
                     class name that never gets generated. These five must stay in sync with
                     `POP_LABEL` by hand — it is the one place in the language that cannot import
                     its own constant. */
                  className={cn(
                    "[&_[cmdk-group-heading]]:readout [&_[cmdk-group-heading]]:px-2.5",
                    "[&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1",
                    "[&_[cmdk-group-heading]]:text-rd-sm [&_[cmdk-group-heading]]:text-fg-faint",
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
                        className={cn(POP_ITEM, "justify-between")}
                      >
                        <span className="truncate font-normal">{item.label}</span>
                        {item.figure ? (
                          <span className={POP_FIGURE}>{item.figure}</span>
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
