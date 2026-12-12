// Types for voxel.js, the copy of claude-tools/craft/kit/voxel.js that the
// street is modelled with. The JavaScript is kept as it is in the kit so the
// two can be compared line by line.

/** 0xRRGGBB, with flag bits above the colour. */
export type Color = number;
/** A colour, or a function that picks one for each voxel (null leaves a hole). */
export type Paint = Color | ((x: number, y: number, z: number, top?: boolean) => Color | null);

export const SOFT: number;
export const GLOW: number;
export const LAMP: number;
export const NOCAST: number;
export const FACE_KINDS: unknown;

export function soft(c: Color): Color;
export function glow(c: Color): Color;
export function lamp(c: Color): Color;
export function nocast(c: Color): Color;
export function fade(c: Color, level: number): Color;
export function hash3(x: number, y: number, z: number): number;
export function mix(a: Color, b: Color, t: number): Color;
export function shade(c: Color, amount: number): Color;
export function ramp(colors: Color[], t: number): Color;
export function hex(c: Color | string): Color;

export class Voxels {
  constructor(options?: { jitter?: number; seed?: number });
  set(x: number, y: number, z: number, color: Color | null): this;
  get(x: number, y: number, z: number): Color | undefined;
  has(x: number, y: number, z: number): boolean;
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, paint: Paint): this;
  shell(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, paint: Paint, options?: { thick?: number; open?: string }): this;
  carve(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): this;
  blob(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, paint: Paint, options?: { fill?: number; seed?: number }): this;
  limb(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number, paint: Paint): this;
  tube(cx: number, y0: number, cz: number, r: number, height: number, paint: Paint, options?: { inner?: number; axis?: "x" | "y" | "z" }): this;
  sprite(rows: string[], palette: Record<string, Color>, x: number, y: number, z: number, options?: { axis?: "x" | "z"; depth?: number }): this;
  decal(rows: string[], palette: Record<string, Color>, x: number, y: number, z: number, options?: { thick?: number }): this;
  terrain(x0: number, z0: number, x1: number, z1: number, height: (x: number, z: number) => number, paint: Paint, options?: { floor?: number }): this;
  stamp(other: Voxels, dx?: number, dy?: number, dz?: number, options?: { turn?: number }): this;
  each(fn: (x: number, y: number, z: number, color: Color) => void): void;
  recolor(fn: (color: Color, x: number, y: number, z: number) => Color | null): this;
  clone(): Voxels;
  bounds(): { min: [number, number, number]; max: [number, number, number] };
  faces(): unknown;
}

export function model(build: (v: Voxels) => void, options?: { jitter?: number; seed?: number }): Voxels;
