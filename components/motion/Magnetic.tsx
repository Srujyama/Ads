"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import type { ReactNode } from "react";

/**
 * A control that leans very slightly toward the pointer.
 *
 * Rationed to primary actions only. The effect works because it is rare: applied to every link it
 * stops reading as responsiveness and starts reading as a page that will not sit still. The travel
 * is deliberately small — enough to feel, not enough to make the target move away from the cursor.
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
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 260, damping: 22, mass: 0.6 });
  const springY = useSpring(y, { stiffness: 260, damping: 22, mass: 0.6 });

  /*
   * The element is the same in both branches, and only the behaviour is conditional.
   *
   * Returning a plain `<span>` for reduced motion looked tidier and was a hydration bug:
   * `useReducedMotion()` has no media query to read on the server, so it returns `null` there and
   * `true` in a browser that asks for reduced motion. The server therefore sent a `motion.span`
   * and the client rendered a `span`, React discarded the tree and rebuilt it, and the dev overlay
   * reported an error that no route audit could catch — it only happens under a setting the
   * headless browser does not have on.
   *
   * With the springs resting at 0 the transform is inert, so the reduced branch differs only by
   * not binding the pointer handlers, and handlers are not part of the HTML.
   */
  return (
    <motion.span
      className={className}
      style={{ x: springX, y: springY, display: "inline-block" }}
      onPointerMove={
        reduced
          ? undefined
          : (event) => {
              // Pointer-only. A touch drag should scroll the page, not drag the button.
              if (event.pointerType !== "mouse") return;
              const box = event.currentTarget.getBoundingClientRect();
              x.set((event.clientX - (box.left + box.width / 2)) * strength);
              y.set((event.clientY - (box.top + box.height / 2)) * strength);
            }
      }
      onPointerLeave={
        reduced
          ? undefined
          : () => {
              x.set(0);
              y.set(0);
            }
      }
    >
      {children}
    </motion.span>
  );
}
