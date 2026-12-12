// Types for post.js (a copy of claude-tools/craft/kit/post.js).
import type { Target } from "./render.js";

/** One colour, a gradient (from `from` to `to` of the picture's height), or nothing. */
export type Background = number | { top: number; bottom: number; from?: number; to?: number } | null;

export interface PostOptions {
  /** Colour steps per channel: 15 is smooth, 6 is crunchy. */
  levels?: number;
  dither?: number;
  rim?: number;
  rimDepth?: number;
  saturate?: number;
  /** 0 (day) … 1 (night). */
  night?: number;
  /** 0xRRGGBB, a gradient, or null for a transparent picture. */
  background?: Background;
  stars?: boolean;
  /** Where the moon stands, in fractions of the picture, or null for none. */
  moon?: number[] | null;
  /** How much of the moonlight grade (default: night). */
  grade?: number;
  /** How much light lit windows and lamps throw round them (default: night). */
  spill?: number;
  hover?: string | null;
  ring?: number;
  hoverAmount?: number;
  offset?: number[];
  time?: number;
  out?: Uint8ClampedArray;
}

/** Turn a lit target into pixel art: RGBA bytes, target.w by target.h. */
export function post(target: Target, options?: PostOptions): Uint8ClampedArray<ArrayBuffer>;
export function bayer(x: number, y: number): number;
export function upscale(data: Uint8ClampedArray, w: number, h: number, n: number): { data: Uint8ClampedArray; w: number; h: number };
export function toPalette(data: Uint8ClampedArray, w: number, h: number, palette: number[], options?: { dither?: number; offset?: number[] }): Uint8ClampedArray;
