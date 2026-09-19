"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type NavLink = { label: string; href: string; note?: string };
export type NavGroup = { title: string; links: NavLink[] };

/**
 * Navigation for narrow screens.
 *
 * Below 62rem the desktop nav is hidden, and until now nothing replaced it — on a phone the only
 * reachable links were the wordmark and one call to action. Everything else on the site was
 * unreachable, which is not a styling problem, it is a broken site.
 *
 * Opens as a full sheet rather than a dropdown, because the link list is long enough that a
 * dropdown would scroll inside a scrolling page.
 */
export function MobileNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();

  /*
   * Openness is derived from the route rather than synchronised to it.
   *
   * Opening records the path it was opened on, so the moment a link changes the route the sheet is
   * closed by definition — no effect, no cascading render, and no chance of it being left covering
   * the page it just navigated to.
   */
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt !== null && openedAt === pathname;
  const setOpen = (next: boolean) => setOpenedAt(next ? pathname : null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      // The state setter is stable; `setOpen` is a fresh closure each render.
      if (event.key === "Escape") setOpenedAt(null);
    };
    document.addEventListener("keydown", onKey);
    // The page behind must not scroll while a full-screen sheet is over it.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="navburger"
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen(!open)}
      >
        <span className="navburger__box" aria-hidden="true">
          <span data-open={open || undefined} />
          <span data-open={open || undefined} />
        </span>
        {open ? "Close" : "Menu"}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            className="sheet"
            initial={reduced ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          >
            <nav className="sheet__inner" aria-label="Site">
              {groups.map((group, groupIndex) => (
                <div className="sheet__group" key={group.title}>
                  <p className="sheet__title">{group.title}</p>
                  <ul>
                    {group.links.map((link, linkIndex) => (
                      <motion.li
                        key={link.href}
                        initial={reduced ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 300,
                          damping: 30,
                          delay: reduced ? 0 : 0.04 + groupIndex * 0.05 + linkIndex * 0.03,
                        }}
                      >
                        <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined}>
                          <span>{link.label}</span>
                          {link.note && <em>{link.note}</em>}
                        </Link>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
