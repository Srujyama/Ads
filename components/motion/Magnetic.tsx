"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

/** How far the control is allowed to travel, in px, in either axis. */
const LIMIT = 8;

/**
 * A control that leans very slightly toward the pointer.
 *
 * Rationed to primary actions only. The effect works because it is rare: applied to every link it
 * stops reading as responsiveness and starts reading as a page that will not sit still. The travel
 * is deliberately small — enough to feel, not enough to make the target move away from the cursor.
 *
 * ### Why there is no spring library here any more (§10.3c)
 *
 * This was `motion.span` driven by two `useSpring`s. It is one element, two numbers and no layout
 * work, and it was costing **39.1 KB gz** of `motion/react` on `/about` and `/partners` — routes
 * whose whole client-JS ceiling is 18 KB gz. Measured on the built output, those two routes were
 * 95.8 KB and this import was 39.1 KB of it.
 *
 * The replacement writes the offset straight onto the element's own custom properties and lets the
 * compositor interpolate: a 120ms transform transition is the smoothing the spring was providing,
 * and on 8px of travel the two are indistinguishable. Nothing re-renders — the handler never
 * touches React state — so this is a `useRef` and two DOM writes.
 *
 * The element is identical in both motion preferences, and only the behaviour is conditional: the
 * handlers are always bound and ask `matchMedia` at the moment of the event. That is deliberate.
 * The previous version branched on `useReducedMotion()`, which has no media query to read on the
 * server, returns `null` there and `true` in a browser that asks for reduced motion — so the
 * server sent one element and the client rendered another, and React threw the tree away. Reading
 * the query inside the handler cannot mismatch, because handlers are not part of the HTML.
 */
export function Magnetic({
  children,
  strength = 0.22,
  className,
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  const lean = (event: PointerEvent<HTMLSpanElement>) => {
    // Pointer-only. A touch drag should scroll the page, not drag the button.
    if (event.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const clamp = (n: number) => Math.max(-LIMIT, Math.min(LIMIT, n));
    el.style.setProperty("--lean-x", `${clamp((event.clientX - (box.left + box.width / 2)) * strength)}px`);
    el.style.setProperty("--lean-y", `${clamp((event.clientY - (box.top + box.height / 2)) * strength)}px`);
  };

  const rest = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--lean-x", "0px");
    el.style.setProperty("--lean-y", "0px");
  };

  return (
    <span
      ref={ref}
      className={className}
      onPointerMove={lean}
      onPointerLeave={rest}
      style={{
        display: "inline-block",
        transform: "translate3d(var(--lean-x, 0px), var(--lean-y, 0px), 0)",
        /* The spring's job: the pointer moves in jumps, the control does not. */
        transition: "transform 120ms var(--ease-snap)",
      }}
    >
      {children}
    </span>
  );
}
