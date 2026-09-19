/**
 * What is left of the motion kit.
 *
 * It used to export nine things and wrap roughly 550 elements. The entrance animation, the scroll
 * progress line, the parallax and the counting figures are gone — not tuned, deleted. An identical
 * fade-in on every section is the most reliable signal that a page was generated rather than
 * designed, and a number that counts up is the same move applied to data.
 *
 * These three earn their place because none of them is an entrance: `TextReveal` is now purely a
 * headline with author-declared line breaks, and the other two are responses to a pointer.
 */
export { TextReveal, type Line } from "./TextReveal";
export { Magnetic } from "./Magnetic";
export { HoverLift } from "./HoverLift";
