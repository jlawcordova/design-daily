import * as THREE from "three";
import { box, toon, tagOutline, gradientMap } from "../board";

/**
 * The jeepney, built big: its cabin is a 4×8 tile grid you can walk around
 * in, with the roof cut away so you can see everyone inside (the same trick
 * isometric games use for building interiors).
 *
 * Cabin grid, seen from above (front of the jeep is +z, at the bottom):
 *
 *     z=-3,-2  . .        road behind the jeep (boarding / leaving)
 *     z=-1     . .        rear step
 *     z=0..6  S . . S     S = bench seat, . = aisle
 *     z=7     . . . K     standing room; K = handover spot by the driver
 *     z=8           D     driver (cab)
 *            x=0 1 2 3
 */

export type Cell = { x: number; z: number };
export const cellKey = (c: Cell) => `${c.x},${c.z}`;

export const FLOOR = 0.8; // cabin floor height above the road
export const ROWS = 8; // z = 0..7
export const HANDOVER: Cell = { x: 3, z: 7 };
export const DRIVER: Cell = { x: 3, z: 8 };

export const isSeat = (c: Cell) => (c.x === 0 || c.x === 3) && c.z >= 0 && c.z <= 6;

/** Tiles a person can stand on. Road tiles only for passengers. */
export function isWalkable(c: Cell, allowRoad: boolean) {
  if (c.z === 7) return c.x >= 0 && c.x <= 3;
  if (c.x !== 1 && c.x !== 2) return false;
  if (c.z >= -1 && c.z <= 6) return true;
  return allowRoad && c.z >= -3 && c.z <= -2;
}

/** The aisle tile you stand on to reach a seat. */
export const aisleFor = (seat: Cell): Cell => ({ x: seat.x === 0 ? 1 : 2, z: seat.z });

/** World position (jeep-local) of a tile's centre, at standing height. */
export function cellPos(c: Cell) {
  const y = c.z <= -2 ? 0 : c.z === -1 ? 0.45 : FLOOR;
  return new THREE.Vector3(c.x - 1.5, y, c.z - 3.5);
}

/** Where a seated person's feet origin goes, and which way they face. */
export function seatPose(seat: Cell) {
  const p = cellPos(seat);
  p.x += seat.x === 0 ? -0.12 : 0.12; // scoot back toward the wall
  p.y = FLOOR + 0.36 - 0.44; // bench top minus hip height
  return { pos: p, facing: seat.x === 0 ? Math.PI / 2 : -Math.PI / 2 };
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Breadth-first search for the shortest tile path (excluding `from`). */
export function findPath(from: Cell, to: Cell, allowRoad: boolean): Cell[] | null {
  const prev = new Map<string, Cell | null>([[cellKey(from), null]]);
  const queue: Cell[] = [from];
  while (queue.length) {
    const c = queue.shift()!;
    if (c.x === to.x && c.z === to.z) {
      const path: Cell[] = [];
      for (let n: Cell | null = c; n && cellKey(n) !== cellKey(from); n = prev.get(cellKey(n))!) path.unshift(n);
      return path;
    }
    for (const [dx, dz] of DIRS) {
      const n = { x: c.x + dx, z: c.z + dz };
      if (prev.has(cellKey(n)) || !isWalkable(n, allowRoad)) continue;
      prev.set(cellKey(n), c);
      queue.push(n);
    }
  }
  return null;
}

// ------------------------------------------------------------------ model

const ID_JEEP = 120;

export function createJeep() {
  const jeep = new THREE.Group(); // stays put
  const body = new THREE.Group(); // bounces; people ride in here
  jeep.add(body);
  const clickable: THREE.Mesh[] = [];
  const cushions = new Map<string, THREE.Mesh>();

  const shell = new THREE.Group();
  body.add(shell);

  // Chassis + floor.
  shell.add(box(4.2, 0.35, 9.6, "#2e3038", 0, 0.52, 0.7));
  // Floor planks: one box per walkable tile so they double as click targets.
  for (let z = -1; z < ROWS; z++) {
    for (let x = 0; x < 4; x++) {
      const c = { x, z };
      if (!isWalkable(c, false) && !isSeat(c)) continue;
      const p = cellPos(c);
      const plank = box(0.98, 0.1, 0.98, (x + z) % 2 ? "#8a5636" : "#7a4a30", p.x, p.y - 0.05, p.z);
      plank.userData.cell = c;
      clickable.push(plank);
      shell.add(plank);
    }
  }
  // Cab floor.
  shell.add(box(4, 0.1, 1.4, "#454852", 0, FLOOR - 0.05, 4.7));

  // Bench seats: one cushion per tile, like the padded vinyl sections.
  for (let z = 0; z <= 6; z++) {
    for (const x of [0, 3]) {
      const p = cellPos({ x, z });
      const base = z % 2 ? "#b02a30" : "#6e1820";
      const cushion = box(0.78, 0.3, 0.96, base, p.x + (x === 0 ? -0.1 : 0.1), FLOOR + 0.15, p.z);
      // Own material per cushion so a seat can be tinted with a group's colour.
      cushion.material = new THREE.MeshToonMaterial({ color: base, gradientMap });
      cushion.userData.cell = { x, z };
      cushion.userData.base = base;
      clickable.push(cushion);
      cushions.set(cellKey({ x, z }), cushion);
      shell.add(cushion);
    }
  }

  // Side walls (low, so seated passengers' heads show) with the livery.
  const wallTop = FLOOR + 0.5;
  for (const side of [-1, 1]) {
    const x = side * 2.1;
    shell.add(box(0.16, wallTop - 0.35, 9.4, "#ecebe4", x, (wallTop + 0.35) / 2, 0.6));
    shell.add(box(0.2, 0.05, 9.4, "#c4c2cc", x, wallTop + 0.02, 0.6)); // chrome cap
    // Stripes: red, yellow, blue, the classic hand-painted bands.
    shell.add(box(0.18, 0.12, 9.2, "#e04a44", x + side * 0.01, 0.62, 0.6));
    shell.add(box(0.18, 0.05, 9.2, "#f8e070", x + side * 0.01, 0.73, 0.6));
    shell.add(box(0.18, 0.1, 9.2, "#2a5f9e", x + side * 0.01, 1.08, 0.6));
    // Short window posts: a hint of the missing roof.
    for (const z of [-4, -1, 2, 5.3]) shell.add(box(0.1, 0.5, 0.1, "#c4c2cc", x, wallTop + 0.25, z));
  }
  // Rear wall either side of the doorway, with tail lights and a grab pole.
  for (const side of [-1, 1]) {
    shell.add(box(1.1, wallTop - 0.35, 0.16, "#ecebe4", side * 1.55, (wallTop + 0.35) / 2, -4.1));
    shell.add(box(0.3, 0.14, 0.06, "#e04a44", side * 1.6, 0.6, -4.2));
    shell.add(box(0.07, 0.9, 0.07, "#c4c2cc", side * 1.0, wallTop, -4.1));
  }

  // Cab: dashboard, steering wheel, signboard over the windshield.
  shell.add(box(4, 0.45, 0.3, "#2a5f9e", 0, FLOOR + 0.22, 5.3));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 4, 8), toon("#14141c"));
  wheel.position.set(1.5, FLOOR + 0.6, 5.0);
  wheel.rotation.x = -0.6;
  shell.add(wheel);
  for (const side of [-1, 1]) shell.add(box(0.1, 1.2, 0.1, "#c4c2cc", side * 2.05, FLOOR + 0.6, 5.45));
  shell.add(box(4.2, 0.08, 0.12, "#c4c2cc", 0, FLOOR + 1.2, 5.45));
  shell.add(box(3.2, 0.3, 0.1, "#f8e070", 0, FLOOR + 1.4, 5.45)); // route signboard
  shell.add(box(2.4, 0.1, 0.11, "#b02a30", 0, FLOOR + 1.4, 5.46));
  for (const side of [-1, 1]) shell.add(box(0.1, 0.22, 0.14, "#c4c2cc", side * 2.35, FLOOR + 0.7, 5.3)); // mirrors

  // Hood, fenders, grille, lights, bumper.
  shell.add(box(3, 0.55, 2.1, "#c4c2cc", 0, 0.78, 6.5));
  shell.add(box(0.5, 0.04, 2.1, "#e04a44", 0, 1.07, 6.5)); // hood stripe
  for (const side of [-1, 1]) shell.add(box(0.6, 0.4, 1.6, "#b02a30", side * 1.75, 0.85, 6.3));
  shell.add(box(2.2, 0.45, 0.1, "#8e8ea0", 0, 0.72, 7.56));
  for (const side of [-1, 1]) shell.add(box(0.36, 0.22, 0.1, "#f8e070", side * 1.2, 0.78, 7.58));
  shell.add(box(3.6, 0.14, 0.2, "#ecebe4", 0, 0.42, 7.7));
  // The hood ornament: a little chrome horse.
  const horse = new THREE.Group();
  horse.add(box(0.1, 0.12, 0.28, "#ecebe4", 0, 0, 0));
  horse.add(box(0.08, 0.16, 0.08, "#ecebe4", 0, 0.1, 0.12));
  horse.add(box(0.08, 0.07, 0.14, "#ecebe4", 0, 0.17, 0.18));
  horse.add(box(0.03, 0.12, 0.03, "#ecebe4", 0, -0.1, 0.1));
  horse.add(box(0.03, 0.12, 0.03, "#ecebe4", 0, -0.1, -0.1));
  horse.position.set(0, 1.2, 7.1);
  shell.add(horse);

  tagOutline(shell, ID_JEEP);

  // Wheels live on the static jeep group (they don't bounce).
  const wheels: THREE.Group[] = [];
  for (const z of [-2.6, 6.1]) {
    for (const side of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(side * 1.95, 0.4, z);
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.32, 8), toon("#232634"));
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = true;
      w.add(tyre);
      // Off-centre hub bolt so you can see it turn.
      w.add(box(0.34, 0.12, 0.12, "#c4c2cc", 0, 0.18, 0));
      w.add(box(0.34, 0.12, 0.12, "#c4c2cc", 0, 0, 0));
      tagOutline(w, 121);
      wheels.push(w);
      jeep.add(w);
    }
  }

  /** Tint a seat with a group colour, or pass null to restore it. */
  function tintSeat(seat: Cell, color: string | null) {
    const m = cushions.get(cellKey(seat));
    if (m) (m.material as THREE.MeshToonMaterial).color.set(color ?? m.userData.base);
  }

  return { jeep, body, wheels, clickable, tintSeat };
}
