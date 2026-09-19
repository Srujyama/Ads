"use client";

import { motion, useScroll, useSpring } from "motion/react";

/** A hairline that reports how far through the document you are. One pixel, no chrome. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 30, restDelta: 0.001 });
  return <motion.div className="scroll-progress" style={{ scaleX }} aria-hidden="true" />;
}
