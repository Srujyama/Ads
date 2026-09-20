/**
 * THE PAGE SHEET, AND THE MEASUREMENT GUTTER IT HAS TO LEAVE ROOM FOR.
 *
 * `<Figure>` (§7.3) prints its number in a rail at
 * `inset-inline-start: calc(-1 * (var(--gutter) + 0.25rem))` — 48px OUTSIDE the figure's own left
 * edge — from `--rail-min` (1200px) up. With a flat `px-5` container at 1440 there are 20px there,
 * so `Fig. 1` rendered half off the left of the window and only its digit survived. Screenshotted,
 * not reasoned about: `node tools/audit.mjs --only /brands/asics --shot /brands/asics`.
 *
 * So above `--rail-min` the sheet's left padding becomes the gutter column at 64px, which puts the
 * rail's 44px of type between 16px and 60px from the page edge. Below `--rail-min` the rail is
 * `display: none` and the number renders inline in the caption, so the wide padding would be dead
 * space — hence the breakpoint rather than a constant.
 *
 * `RIGHT_CELL` is the same problem one level in. In §8.4's two-column figure grid the right-hand
 * figure's rail lands 48px to the LEFT of that column, i.e. on top of its neighbour, unless the
 * cell carries its own gutter. It does not apply to a panel nested INSIDE a `<Figure>` — a panel
 * is not a figure and prints no number.
 *
 * ### Why it lives under `app/platforms/`
 *
 * It is route-shell layout shared by `app/brands`, `app/platforms`, `app/intents` and
 * `app/compare`, and T18's scope is those four directories. It belongs beside `PageShell` in
 * `components/chrome/`, and should move there when that scope opens.
 */
export const SHEET =
  "mx-auto w-full max-w-(--container-wide) pt-10 pr-5 pb-20 pl-5 min-[75rem]:pl-16";

/** A right-hand figure cell needs its own gutter — its rail cannot borrow the sheet's. */
export const RIGHT_CELL = "lg:pl-8 min-[75rem]:pl-16";
