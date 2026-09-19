import type { ReactNode } from "react";

/**
 * Shared furniture for the generated share images.
 *
 * Satori renders these without the stylesheet, so the palette is restated as hex and every layout
 * is flexbox — any element with more than one child carries an explicit `display: "flex"`. The
 * header and footer are components rather than copied markup because they carry the two things a
 * share image is never allowed to lose: the EXAMPLE DATA mark and the provenance line.
 *
 * The two routes this was extracted from (`app/opengraph-image.tsx` and
 * `app/brands/[slug]/opengraph-image.tsx`) keep their own copies on purpose; they are the
 * reference rendering and are left untouched.
 */

// The tokens from app/styles/tokens.css, restated as literals. Satori resolves colours at render
// time and has no access to the stylesheet, so the palette cannot be referenced from there.
// Blue is the only colour: BLUE is the filled-control blue, used here as a fill behind white type.
export const GROUND = "#000000";
export const TEXT = "#f5f5f7";
export const MUTED = "#a1a1a6";
export const RULE = "#424245";
export const BLUE = "#0071e3";
/* Type on the filled blue. Pure white, matching [data-surface="mark"] in tokens.css:
   #f5f5f7 on this blue is 4.31:1 and misses the floor, white is 4.70:1. */
export const ON_BLUE = "#ffffff";

/** Non-negotiable on every image, including the fallbacks. */
export const PROVENANCE = "Example data, made up to show how this works";

/** "±2.7 points" — the uncertainty every published figure owes the reader, in the plain form. */
export function ci(interval: { lo: number; hi: number }, digits = 1): string {
  const half = ((interval.hi - interval.lo) / 2) * 100;
  return `±${half.toFixed(digits)} points`;
}

/**
 * Cut to a whole word. Satori will happily run a standfirst off the canvas, and a sentence that
 * leaves the frame reads as a broken image rather than as a long sentence.
 */
export function truncate(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const lastSpace = cut.lastIndexOf(" ");
  const kept = lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${kept.replace(/[\s.,;:—–-]+$/, "")}…`;
}

/** Black ground, light text, the same frame as the two reference images. */
export function OgFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: GROUND,
        color: TEXT,
        padding: "56px 64px",
        fontFamily: "sans-serif",
      }}
    >
      {children}
    </div>
  );
}

/**
 * Wordmark, the blue mark, and the EXAMPLE DATA stamp. `note` is appended to the stamp rather than
 * replacing it, so no caller can ship an image whose provenance was edited out of the header.
 */
export function OgHeader({ note }: { note: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.05em" }}>CHOSEN</span>
        <span style={{ width: 10, height: 10, background: BLUE, border: `1px solid ${TEXT}` }} />
      </div>
      <span style={{ fontSize: 19, color: MUTED, letterSpacing: "0.08em" }}>
        EXAMPLE DATA · {note.toUpperCase()}
      </span>
    </div>
  );
}

/** Hairline-separated strip of stat cells. The 1px gap over a rule colour is the hairline. */
export function OgStatRow({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", marginTop: 42, gap: 1, background: RULE }}>{children}</div>;
}

/**
 * One cell. `note` is where the interval goes: a share published in a share image without its
 * interval misrepresents the measurement exactly as it would on the page.
 *
 * `mark` fills the cell with blue and is the measured quantity — one cell per image, never two.
 */
export function OgStat({
  label,
  value,
  note,
  mark = false,
}: {
  label: string;
  value: string;
  note?: string;
  mark?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        padding: "18px 20px",
        background: mark ? BLUE : GROUND,
      }}
    >
      <span style={{ fontSize: 18, color: mark ? ON_BLUE : MUTED }}>{label}</span>
      <span style={{ fontSize: 40, fontWeight: 700, letterSpacing: "-0.04em", marginTop: 4 }}>
        {value}
      </span>
      {note ? (
        <span style={{ fontSize: 17, color: mark ? ON_BLUE : MUTED, marginTop: 6 }}>{note}</span>
      ) : null}
    </div>
  );
}

/** Bottom strip: whatever the image wants to say on the left, the provenance line on the right. */
export function OgFooter({ note }: { note: string }) {
  return (
    <div
      style={{
        display: "flex",
        marginTop: "auto",
        paddingTop: 20,
        borderTop: `1px solid ${RULE}`,
        justifyContent: "space-between",
        fontSize: 19,
        color: MUTED,
      }}
    >
      <span>{note}</span>
      <span>{PROVENANCE}</span>
    </div>
  );
}

/**
 * The image for a slug that does not resolve. An unknown slug is a 404 on the page, and a share
 * image that throws would take the whole route down with it, so this renders instead — still
 * stamped, because an unbranded fallback in circulation is worse than an ugly one.
 */
export function OgFallback() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        background: GROUND,
        color: TEXT,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 64, fontWeight: 800, letterSpacing: "-0.05em" }}>CHOSEN</span>
        <span style={{ width: 18, height: 18, background: BLUE, border: `1px solid ${TEXT}` }} />
      </div>
      <span style={{ fontSize: 22, color: MUTED, letterSpacing: "0.08em" }}>EXAMPLE DATA</span>
      <span style={{ fontSize: 20, color: MUTED }}>{PROVENANCE}</span>
    </div>
  );
}
