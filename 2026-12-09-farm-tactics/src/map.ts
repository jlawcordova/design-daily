/**
 * The board is plain data: an 8×8 grid of tile kinds plus a list of fenced
 * edges. Everything visual is built from this, and path-finding reads it too,
 * which is exactly how a tactics game keeps "what you see" and "where you can
 * move" in sync.
 */

export const SIZE = 8;

export type TileKind = "grass" | "dirt" | "soil" | "water" | "tree" | "hay";

const LEGEND: Record<string, TileKind> = {
  g: "grass",
  d: "dirt",
  s: "soil", // tilled soil with carrots
  w: "water",
  t: "tree",
  h: "hay",
};

// Row = z (0 is the far edge), column = x (0 is the far-left edge).
const LAYOUT = [
  "tgggdggg",
  "gsssdggg",
  "gsssdgww",
  "gsssdgww",
  "ggggdggg",
  "dddddggh",
  "gggggggg",
  "tgghgggg",
];

export const tiles: TileKind[][] = LAYOUT.map((row) => [...row].map((c) => LEGEND[c]!));

export const kindAt = (x: number, z: number): TileKind | undefined => tiles[z]?.[x];

/** World-space centre of a tile. The board is centred on the origin. */
export const tileCenter = (x: number, z: number) => ({
  x: x - SIZE / 2 + 0.5,
  z: z - SIZE / 2 + 0.5,
});

// ------------------------------------------------------------------ fences
// A fence sits on the edge between two tiles. Store edges as a sorted key so
// (a→b) and (b→a) are the same fence.
export type Edge = [x1: number, z1: number, x2: number, z2: number];

const edgeKey = (x1: number, z1: number, x2: number, z2: number) =>
  x1 < x2 || (x1 === x2 && z1 < z2) ? `${x1},${z1}|${x2},${z2}` : `${x2},${z2}|${x1},${z1}`;

export const fences: Edge[] = [];

// Pen around the carrot patch (x 1..3, z 1..3), with a gate on the path side.
for (let i = 1; i <= 3; i++) {
  fences.push([i, 0, i, 1]); // north
  fences.push([0, i, 1, i]); // west
  if (i !== 2) fences.push([i, 3, i, 4]); // south, gap = gate
  fences.push([3, i, 4, i]); // east
}
// A short run along the pond.
fences.push([5, 2, 6, 2], [5, 3, 6, 3], [6, 4, 6, 3], [7, 4, 7, 3]);

const fenceSet = new Set(fences.map((e) => edgeKey(...e)));
export const fenced = (x1: number, z1: number, x2: number, z2: number) =>
  fenceSet.has(edgeKey(x1, z1, x2, z2));

// ------------------------------------------------------------------ movement
const WALKABLE: TileKind[] = ["grass", "dirt", "soil"];
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export type Cell = { x: number; z: number };
export const cellKey = (c: Cell) => `${c.x},${c.z}`;

/**
 * Breadth-first flood fill: every tile reachable in `range` steps, with the
 * path to get there. Fences block the edge they sit on; `occupied` cells
 * (other chickens) block the tile itself.
 */
export function reachable(from: Cell, range: number, occupied: Set<string>) {
  const paths = new Map<string, Cell[]>([[cellKey(from), [from]]]);
  let frontier: Cell[] = [from];
  for (let step = 0; step < range; step++) {
    const next: Cell[] = [];
    for (const c of frontier) {
      for (const [dx, dz] of DIRS) {
        const n = { x: c.x + dx, z: c.z + dz };
        const k = cellKey(n);
        const kind = kindAt(n.x, n.z);
        if (!kind || !WALKABLE.includes(kind)) continue;
        if (paths.has(k) || occupied.has(k)) continue;
        if (fenced(c.x, c.z, n.x, n.z)) continue;
        paths.set(k, [...paths.get(cellKey(c))!, n]);
        next.push(n);
      }
    }
    frontier = next;
  }
  paths.delete(cellKey(from));
  return paths;
}
