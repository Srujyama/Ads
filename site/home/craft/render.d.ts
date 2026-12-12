// Types for render.js (a copy of claude-tools/craft/kit/render.js).
import type { Voxels } from "./voxel.js";

export type Vec3 = [number, number, number];

export interface Camera {
  w: number;
  h: number;
  unit: number;
  turn?: number;
  kind: "pixel" | "free";
  /** Where the look point lands on screen, in art pixels. */
  ox: number;
  oy: number;
}

/** One thing in a scene: a model, where it stands, and the name a click reports. */
export interface Instance {
  model: Voxels;
  at: number[];
  id?: string | null;
  /** Quarter turns about the pivot, 0–3. */
  turn?: number;
  pivot?: number[];
  scale?: number;
  visible?: boolean;
}

export interface Light {
  sun: number[];
  sunColor: number[];
  sunPower: number;
  skyColor: number[];
  skyPower: number;
  glow: number;
  night?: number;
}

export interface Lamp {
  at: number[];
  color: number[];
  radius: number;
  power?: number;
}

export interface Target {
  w: number;
  h: number;
  ids: (string | null)[];
}

export interface Scene {
  instances: Instance[];
  light?: Light;
  lamps?: Lamp[];
  shadows?: boolean;
}

export function pixelCamera(options: { width: number; height: number; unit?: number; rise?: number; turn?: number; center?: number[] }): Camera;
export function freeCamera(options: { width: number; height: number; yaw?: number; pitch?: number; zoom?: number; center?: number[] }): Camera;
export function lookAt(cam: Camera, center: number[]): Camera;
/** Where a world point lands on screen: [x, y, depth]. */
export function project(cam: Camera, p: number[]): Vec3;
export function unproject(cam: Camera, sx: number, sy: number, depth: number): Vec3;
export function createTarget(width: number, height: number): Target;
export function clearTarget(t: Target): Target;
export function copyTarget(dst: Target, src: Target): Target;
export function draw(target: Target, cam: Camera, inst: Instance, sun?: number[], depthOnly?: unknown): void;
export function sceneBounds(instances: Instance[]): { min: Vec3; max: Vec3 };
export function shadowMap(instances: Instance[], sun: number[], options?: { texels?: number; max?: number }): unknown;
export const SUN_FOR_TURN: number[][];
export function sunFor(turn?: number): number[];
export const DAYLIGHT: Light;
export const MOONLIGHT: Light;
export function mixLight(a: Light, b: Light, t: number): Light;
export function shade(target: Target, cam: Camera, light?: Light, shadow?: unknown, lamps?: Lamp[]): void;
/** The soft shadow under something that moves; `long` stretches it `len` voxels along `dir` ([x, z]), away from a low sun. */
export function groundShadow(target: Target, cam: Camera, at: number[], radius?: number, strength?: number, long?: { dir: number[]; len: number } | null): void;
/** Draw a whole scene in one go and return the lit target; hand it to post(). */
export function renderScene(scene: Scene, cam: Camera, target?: Target): Target;
/** Which object is under a pixel (or null). */
export function pick(target: Target, px: number, py: number): string | null;
