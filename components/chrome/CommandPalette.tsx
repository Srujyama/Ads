"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Kbd } from "@/components/ui/Kbd";

/**
 * ⌘K is the navigation. DESIGN-SYSTEM.md §8.1.
 *
 * On an instrument you address a target; you do not browse to it. Everything the corpus contains
 * is indexed here — brands, assistants, scenario clusters, head-to-head pairs, report editions,
 * articles and the fixed pages — which is what lets the masthead be 52px with five one-word links
 * instead of two mega-menus deep enough to reach 30 routes.
 *
 * This replaces `components/BrandSearch.tsx`: 254 lines of hand-rolled combobox that announced
 * `role="combobox"` and `aria-expanded="true"` and then handled neither ArrowDown nor Escape, with
 * its submit button sitting between the field and the first suggestion in the tab order. cmdk owns
 * the listbox contract now, and it searches the whole index rather than six brand names.
 *
 * The items arrive as props from a Server Component, so the corpus stays on the server and what
 * ships is a flat array of `{label, href}` — no `lib/metrics` in the client bundle.
 *
 * ### What is in this file, and what is not (§10.3c)
 *
 * This file is the button, the ⌘K listener and the `chosen:command` event: everything that must
 * exist before anyone asks for the palette. `cmdk` and the Radix dialog — about 11 KB gz of the
 * masthead's bill on all 30 routes, against an 18 KB ceiling on 24 of them — are in
 * `CommandPaletteDialog`, behind `next/dynamic`.
 *
 * The shortcut still works on the first press. `arm()` starts the import; `open` is set in the
 * same handler, so the dialog mounts open the moment the module resolves. Hovering or focusing
 * the button arms it too, so a click almost never waits. `ssr: false`, because a layer that is
 * closed on arrival has nothing to server-render.
 */
export type PaletteItem = {
  /** Stable across renders, and unique: cmdk keys its rows on it. */
  id: string;
  label: string;
  href: string;
  group: string;
  /** The figure this destination is about, if it has one. §14.3: a number is not text. */
  figure?: string;
  /** Extra search terms that are not in the label — a slug, an id, a verb. */
  keywords?: string[];
};

/** Any component may ask for the palette without the header having to hand it a callback. */
export const COMMAND_EVENT = "chosen:command";

export function openCommandPalette() {
  window.dispatchEvent(new Event(COMMAND_EVENT));
}

const CommandPaletteDialog = dynamic(
  () => import("./CommandPaletteDialog").then((m) => m.CommandPaletteDialog),
  { ssr: false },
);

export function CommandPalette({ items }: { items: PaletteItem[] }) {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setArmed(true);
      setOpen((was) => !was);
    };
    const onAsk = () => {
      setArmed(true);
      setOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener(COMMAND_EVENT, onAsk);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(COMMAND_EVENT, onAsk);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        /* Contact arms the import; the click opens what has by then already arrived. */
        onPointerEnter={() => setArmed(true)}
        onFocus={() => setArmed(true)}
        onClick={() => {
          setArmed(true);
          setOpen(true);
        }}
        aria-keyshortcuts="Meta+K Control+K"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "interactive group inline-flex h-8 items-center gap-2 rounded-md border border-rule",
          "bg-card/60 px-2.5 text-sm text-fg-faint",
          "hover:border-rule-strong hover:text-fg-secondary",
          "sm:pr-1.5",
        )}
      >
        <Search size={13} strokeWidth={1.5} aria-hidden />
        <span className="hidden pr-8 sm:inline">Search the index</span>
        <span className="sr-only sm:hidden">Search the index</span>
        <Kbd aria-hidden className="hidden sm:inline-flex">
          ⌘K
        </Kbd>
      </button>

      {armed ? (
        <CommandPaletteDialog items={items} open={open} onOpenChange={setOpen} />
      ) : null}
    </>
  );
}
