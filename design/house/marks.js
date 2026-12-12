// Marks: one small drawn figure per record, whose shape shows its state.
//
// A mark is a grid of characters, written so you can see it in the source:
//
//   const BOX = [
//     ".kkkkk.",
//     "kkkkkkk",
//     "kwwkwwk",
//     "kkkkkkk",
//     ".kkkkk.",
//   ];
//
// "." is empty. Every other character is one square, and its letter is its CSS class:
//   k ink (the mark's own colour)   w white   a the accent   f the flag colour   p pale
// Draw each product's own marks: a coin, an eye, a parcel, a lander. Give every state a
// different SHAPE (solid, outline, turned away, carrying something), not only a colour, and
// keep them small: 7 to 11 squares a side reads well at --u: 2px to 4px.
//
// Everything here returns a string of SVG or HTML, so it works in the browser, in a build
// step and on a server. No dependencies.

const EMPTY = new Set([".", " "]);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function check(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new Error("a mark needs rows");
  const w = rows[0].length;
  for (const row of rows) if (row.length !== w) throw new Error(`every row of a mark is the same length (${w}); got "${row}"`);
  return w;
}

/**
 * One mark as an SVG string.
 *   title   what it is, for screen readers ("Apollo 11, landed"). Without one it is hidden from them.
 *   cls     extra classes: "is-pale", "is-flag", or your own
 *   u       the size of one square in px. Leave it out to size with CSS: .cr-mark { --u: 3px }
 */
export function mark(rows, { title, cls = "", u } = {}) {
  const w = check(rows);
  const h = rows.length;
  let rects = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < w; ) {
      const c = row[x];
      if (EMPTY.has(c)) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < w && row[end] === c) end++; // one rect per run of the same letter
      rects += `<rect class="${esc(c)}" x="${x}" y="${y}" width="${end - x}" height="1"/>`;
      x = end;
    }
  });
  const size = u ? `width="${w * u}" height="${h * u}"` : `style="width:calc(var(--u)*${w});height:calc(var(--u)*${h})"`;
  const a11y = title ? `role="img" aria-label="${esc(title)}"` : `aria-hidden="true"`;
  return `<svg class="cr-mark${cls ? " " + esc(cls) : ""}" viewBox="0 0 ${w} ${h}" ${size} ${a11y} focusable="false">${rects}</svg>`;
}

/** The same figure as an outline: its inside squares emptied. The usual "not yet" or "lost" state. */
export function outline(rows, letter = "k") {
  check(rows);
  const at = (x, y) => (rows[y] && rows[y][x]) || ".";
  return rows.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== letter) return c === "w" ? "." : c;
        const inside = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].every((n) => !EMPTY.has(n));
        return inside ? "." : c;
      })
      .join(""),
  );
}

/** The same figure facing the other way. */
export const flip = (rows) => rows.map((row) => [...row].reverse().join(""));

/** Swap letters: recolour(rows, { k: "p" }) draws the ink squares pale. */
export const recolour = (rows, map) => rows.map((row) => [...row].map((c) => map[c] ?? c).join(""));

/**
 * A countable row of marks in groups, each with its count and a few words under it.
 *   groups: [{ marks: [svg, …], say: "chose you on your facts alone", wash: false }]
 * The count is the number of marks in the group, so the words can never disagree with the
 * picture. `wash: true` puts the accent behind that group: use it for the one group the
 * accent is about.
 */
export function tally(groups, { label } = {}) {
  const body = groups
    .filter((g) => g.marks.length)
    .map(
      (g) =>
        `<div class="cr-tally-group"><div class="cr-marks${g.wash ? " cr-wash" : ""}">${g.marks.join("")}</div>` +
        `<p><b class="cr-num">${g.marks.length}</b> ${esc(g.say)}</p></div>`,
    )
    .join("");
  return `<div class="cr-tally"${label ? ` role="group" aria-label="${esc(label)}"` : ""}>${body}</div>`;
}

/** A tick and a cross on the same grid, for a claim that checks out and one that does not. */
export const TICK = [".......", "......k", ".....kk", "k...kk.", "kk.kk..", ".kkk...", "..k...."];
export const CROSS = [".......", "k....k.", ".k..k..", "..kk...", "..kk...", ".k..k..", "k....k."];
