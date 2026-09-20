"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";

export type NavLink = { label: string; href: string; note?: string };
export type NavGroup = { title: string; links: NavLink[] };

/**
 * Navigation below 62rem — the trigger, and nothing else.
 *
 * It was a `<details>`/`<summary>` pair and a `.sheet`, which was the right call against the
 * `useState` + `useEffect` + `AnimatePresence` version before it and is still the wrong shape for
 * this: a disclosure is not a layer. It could not trap focus, so tabbing out of the open sheet
 * walked into the page underneath it; it locked scroll with `html:has(.mnav[open])`; and Escape
 * was three hand-written lines because `<details>` has no dismissal of its own. vaul is a Radix
 * dialog with a sheet's physics, so focus, Escape, the scroll lock, the drag-to-dismiss and
 * `aria-modal` all come from the primitive.
 *
 * ### Why the sheet is not in this file (§10.3c)
 *
 * `vaul` and the dialog stack under it are **24.2 KB gz**, measured on the built output, and this
 * component is in the masthead — so that was 24.2 KB on all 30 routes, 24 of which have an 18 KB
 * ceiling for *everything*. It was the single largest item on the site's client-JS bill and it is
 * for a sheet that, above 62rem, is never opened at all.
 *
 * So the sheet is `MobileNavSheet`, behind `next/dynamic`. What stays here is the button, the open
 * state and the pathname watch: about 600 bytes. The import is armed by `onPointerDown` and
 * `onFocus` rather than by the click, so the fetch starts on contact and the module is generally
 * resolved before the finger lifts; `open` is already `true` when it arrives, so the sheet mounts
 * open and the interaction reads as instant. `ssr: false` because nothing renders until it does.
 *
 * It closes on navigation by watching the pathname rather than by a click handler on each link,
 * because a link is not the only thing that can change the route. That comparison happens during
 * render, not in an effect: `useEffect(() => setOpen(false), [pathname])` paints the drawer once
 * at the new route before closing it, and React's `react-hooks/set-state-in-effect` rule rejects
 * it. Adjusting state during render is the documented replacement — React discards this render
 * and re-runs the component immediately, so the open drawer never reaches the screen.
 */
const MobileNavSheet = dynamic(
  () => import("./MobileNavSheet").then((m) => m.MobileNavSheet),
  { ssr: false },
);

export function MobileNav({ groups, className }: { groups: NavGroup[]; className?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  /*
   * THE TRIGGER, HANDED TO THE SHEET SO CLOSING CAN GIVE FOCUS BACK.
   *
   * Radix's modal dialog does not restore focus the way its own docs read: `DialogContentModal`
   * cancels `FocusScope`'s restore and calls `context.triggerRef.current?.focus()` instead
   * (`@radix-ui/react-dialog/dist/index.mjs:154-157`). `triggerRef` is only ever set by a
   * `Dialog.Trigger`, and this sheet deliberately has none — the button is out here, static, so
   * the 24 KB sheet is not on all 30 routes. So `triggerRef.current` was `null`, nothing was
   * focused on close, and Escape dropped focus onto `<body>`: measured, not assumed.
   *
   * The ref costs nothing and says exactly what the primitive could not infer.
   */
  const triggerRef = useRef<HTMLButtonElement>(null);

  if (pathname !== openedAt) {
    setOpenedAt(pathname);
    setOpen(false);
  }

  return (
    <>
      <IconButton
        ref={triggerRef}
        size="sm"
        variant="ghost"
        label="Menu"
        className={className}
        aria-haspopup="dialog"
        aria-expanded={open}
        /* Contact, not click: the sheet's chunk starts downloading a whole interaction early. */
        onPointerDown={() => setArmed(true)}
        onFocus={() => setArmed(true)}
        onClick={() => {
          setArmed(true);
          setOpen(true);
        }}
      >
        <Menu aria-hidden size={16} strokeWidth={1.5} />
      </IconButton>

      {armed ? (
        <MobileNavSheet
          groups={groups}
          open={open}
          onOpenChange={setOpen}
          pathname={pathname}
          triggerRef={triggerRef}
        />
      ) : null}
    </>
  );
}
