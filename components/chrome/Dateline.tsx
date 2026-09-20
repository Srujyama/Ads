/**
 * The dateline is chrome (DESIGN-SYSTEM.md §8.1) and it is an instrument component (§6.2), and the
 * spec lists it under both paths. It is implemented ONCE, in `components/instrument/Dateline.tsx`,
 * next to the `ExampleDataStamp` and `Readout` it is built from; this file is the chrome-side name
 * for that one component, so `components/chrome/` and `components/instrument/` can never drift into
 * two datelines that disagree about the edition.
 *
 * Read the implementation — and change it — at `components/instrument/Dateline.tsx`.
 */
export { Dateline } from "../instrument/Dateline";
