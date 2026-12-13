// What a book is made of, independent of what it's about. garden.ts and
// robot.ts each export one BookContent; book.ts turns any of them into
// boards, page paintings and pop-up rigs.

import type { Painter } from "./art.ts";
import type { Rings } from "./card.ts";
import type { ParallelFold, VFold } from "./folds.ts";

export const PAGE_W = 1.05; // spine → fore-edge
export const PAGE_H = 1.5; // along the spine

export type Bed = ParallelFold & { z0: number; z1: number };

export type Mount =
  | { kind: "vfold"; v: VFold; z: number; onBed?: boolean }
  | { kind: "bedTop" }
  | { kind: "bedWall"; side: 1 | -1 };

export type PieceDef = {
  name: string;
  rings: Rings;
  art: (p: Painter) => void;
  back?: string; // plain colour on the back; omit to show the art on both sides
  hero?: boolean; // the V-fold the pipeline graph reports on
  mount: Mount;
};

export type SpreadDef = {
  title: string;
  bed?: Bed;
  pieces: PieceDef[];
  page: (p: Painter) => void; // draws both pages, x ∈ [-W, W], v = -z
};

export type BookContent = {
  id: string;
  title: string;
  spreads: SpreadDef[];
  /** Outside of a cover board, drawn in u ∈ [0, w] (spine at 0), v = -z. */
  cover: (p: Painter, w: number, h: number, front: boolean) => void;
  cloth: string; // colour of the cover board's cloth edges
  board?: { core: string; skin: string }; // page board edge
  grain?: { tone: number; relief: number }; // preferred paper settings
};
