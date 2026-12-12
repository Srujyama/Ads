// Types for stage.js (a copy of claude-tools/craft/kit/stage.js): one canvas,
// a still world drawn once, and whatever moves drawn over it each frame.
import type { Voxels } from "./voxel.js";
import type { Camera, Instance, Lamp, Light } from "./render.js";
import type { Background, PostOptions } from "./post.js";

/** Something that moves. `frames` holds one model per pose; `frame` names the pose showing. */
export interface Actor {
  model?: Voxels;
  frames?: Record<string, Voxels>;
  frame?: string;
  at: number[];
  turn?: number;
  id?: string | null;
  pivot?: number[];
  visible?: boolean;
  /** false for things that throw no shadow on the ground. */
  shadow?: boolean;
  shadowRadius?: number;
  /** How tall it is, in voxels: how long its shadow runs under a low sun (14 unless given). */
  shadowHeight?: number;
  /** Called every frame; return false when nothing moved. */
  update?: (dt: number, time: number, actor: Actor) => boolean | void;
}

export interface Inset {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
}

export interface StageOptions {
  scene?: { instances: Instance[]; lamps?: Lamp[]; turn?: number; sun?: number[] };
  center?: number[];
  turn?: number;
  sun?: number[];
  day?: Partial<Light>;
  moon?: Partial<Light>;
  /** Pixels per voxel half-width: 2 is a wide shot, 3 or 4 a close one. */
  unit?: number;
  units?: number[];
  /** Roughly how many art pixels across. */
  artWidth?: number;
  background?: Background;
  nightBackground?: Background;
  night?: number;
  /** One fixed light for the whole stage (a dusk, say), in place of easing between day and moon. */
  light?: Partial<Light>;
  /** More for the pixel pass: the moon ("auto": the quietest patch of sky), grade, spill. */
  post?: Omit<PostOptions, "moon" | "out"> & { moon?: number[] | "auto" | null };
  levels?: number;
  ring?: number;
  /** CSS pixels covered by a headline or a panel; the scene centres in what is left. */
  inset?: Inset;
  bounds?: { min: [number, number]; max: [number, number] };
  pan?: boolean;
  zoom?: boolean;
  twinkle?: boolean;
  onPick?: (id: string | null, info: { clientX: number; clientY: number }) => void;
  onHover?: (id: string | null) => void;
  pickable?: (id: string | null) => boolean;
}

export interface AnchorOptions {
  dx?: number;
  dy?: number;
  alignX?: string;
  alignY?: string;
}

export interface Stage {
  canvas: HTMLCanvasElement;
  readonly camera: Camera;
  readonly night: number;
  readonly unit: number;
  readonly center: number[];
  readonly actors: Actor[];
  /** Ease to day (0) or night (1). */
  setNight(n: number): void;
  lookAt(point: number[], options?: { jump?: boolean; unit?: number }): void;
  zoom(direction: number): void;
  setInset(next: Inset): void;
  add<T extends Actor>(actor: T): T;
  remove(actor: Actor): void;
  /** Pin a DOM element to a world point. Returns the function that lets it go. */
  anchor(el: HTMLElement, point: number[] | (() => number[] | null), options?: AnchorOptions): () => void;
  screenOf(point: number[]): [number, number];
  refresh(options?: { shadows?: boolean }): void;
  setHover(id: string | null): void;
  on(name: "frame", fn: (stage: Stage) => void): () => void;
  /** Stop drawing and let go of the canvas. */
  destroy(): void;
  renderNow(): void;
}

export function createStage(canvas: HTMLCanvasElement, options?: StageOptions): Stage;
export function walk(points: number[][], options?: { speed?: number; ground?: ((x: number, z: number) => number) | null; loop?: "pingpong" | "loop" | "once"; pause?: number; done?: ((actor: Actor) => void) | null; stride?: number }): NonNullable<Actor["update"]>;
export function bob(options?: { height?: number; period?: number; phase?: number }): NonNullable<Actor["update"]>;
export { sceneBounds } from "./render.js";
