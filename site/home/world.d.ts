// Types for world.js: the shoe street, Eyeball's booth with the eye on it, and everyone on it.
import type { Voxels } from "./craft/voxel.js";
import type { Instance, Lamp, Scene } from "./craft/render.js";

export const C: Record<string, number> & { leaf: number[] };

export const STREET: {
  x0: number;
  x1: number;
  wall: number;
  walkZ: number;
  curbZ: number;
  roadZ: number;
  botZ: number;
  roadEnd: number;
};
export const VIEW: { turn: number; sun: number[] };
export const LAMP_HEAD: number[];

export type ShopId = "fennick" | "tarnside" | "lowtide" | "corriemoor";
export const SHOPS: Record<ShopId, { name: string; x0: number; W: number; door: number }>;
export const BOOTH: { W: number; D: number };
/** Where Eyeball's booth stands. */
export const BOOTH_AT: number[];
/** Where an agent stands at the booth's counter. */
export const COUNTER: number[];
/** The plain house behind the booth: where it stands and how big it is. */
export const HOUSE: { at: number[]; W: number; D: number; H: number };

export type Step = "stand" | "left" | "right";
export type Frames = Record<string, Voxels>;

export interface Street {
  turn: number;
  sun: number[];
  instances: Instance[];
  lamps: Lamp[];
  doorAt: number[];
  eyeAt: number[];
}

export function wordWidth(word: string): number;
/** Every lamp and lit window of the models standing in a scene (a model's own `lights`), where they stand. */
export function lightsOf(instances: { model: Voxels; at?: number[]; visible?: boolean }[]): Lamp[];
export function street(): Street;
export function ground(): Voxels;
export function fennick(): Voxels;
/** `look` gives a shop a front of its own; the default is the plain stone shop. */
export function smallShop(options: { color: number; deep: number; name: string; W?: number; D?: number; look?: "plain" | "tall" | "low" | "gable" }): Voxels;
export function house(): Voxels;
export function booth(): Voxels;
export function door(open?: boolean): Voxels;
/** The eye on the booth: `look` runs −1 (left) … 2 (right), or "down" at whoever is at the counter. */
export function eye(look?: number | "down", shut?: boolean): Voxels;
export function lampPost(): Voxels;
export function tree(seed?: number): Voxels;
export function bench(): Voxels;
/** `tone: "ink"`: an agent that has chosen the brand: it carries the brand's bag at its side. */
export type AgentTone = "grey" | "ink";
/** How an agent is built and coloured (0 fit: lake blue, plain; 1 price: brass, squat with a brim;
 * 2 reviews: heather, tall; looks.js), which shade of its colour it is, or other colours entirely
 * ([body, top, deep]: a store's own assistant). */
export interface AgentLook {
  tone?: AgentTone;
  make?: number;
  tint?: number;
  shell?: [number, number, number] | null;
  /** A head of another colour, [sides, top]. */
  head?: [number, number] | null;
}
/** How many shades each agent colour comes in. */
export const TINT_COUNT: number;
/** The build that goes with what an agent cares about most in the lab's run ("fit", "price", "reviews"). */
export function makeOf(priority: string): number;
export function agent(options?: AgentLook & { card?: boolean }, step?: Step): Voxels;
/** The offer card; `flat`: dropped, lying on the pavement. */
export function card(flat?: boolean): Voxels;
export function crawler(roll?: number): Voxels;
export function bots(hop?: number): Voxels;
/** stand/left/right with the note; cstand/cleft/cright with Fennick's card held up as well. */
export function agentFrames(options?: AgentLook): Frames;
/** Where the n-th agent in line stands (0 is at the booth's counter). */
export function spotInLine(n: number): number[];

export default function preview(): Scene & { background?: number };
