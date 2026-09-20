/**
 * The status line is chrome (DESIGN-SYSTEM.md §8.1) and it is an instrument component (§6.2), and
 * the spec lists it under both paths. It is implemented ONCE, in
 * `components/instrument/ReadoutRail.tsx`, next to the `Readout` rows it is made of; this file is
 * the chrome-side name for that one component, so a route cannot end up with two rails fighting
 * over the bottom 26px.
 *
 * Read the implementation — and change it — at `components/instrument/ReadoutRail.tsx`.
 */
export { ReadoutRail } from "../instrument/ReadoutRail";
